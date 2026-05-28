import { Router, Request, Response } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import jsPDF from 'jspdf';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle } from 'docx';

import { contractDao, clauseDao, riskDao, reportDao, templateDao, comparisonDao } from '../db/dao';
import { parseFile, getFileType, detectSections } from '../services/fileParser';
import { extractClauses, identifyRisks, generateSummary, generateOverallAssessment, determineRiskLevel } from '../services/contractAnalyzer';
import { compareContractWithTemplate } from '../services/contractComparer';
import { validateFormats } from '../services/formatValidator';
import { generateStandardPdfReport } from '../services/pdfExporter';
import type { Contract, ExtractedClause, RiskItem, AuditReport, ClauseCategory, FormatValidationResult, ComparisonResult } from '../../shared/types';
import { ClauseCategoryLabels, ALL_CLAUSE_CATEGORIES } from '../../shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

const uploadDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const fileType = getFileType(file.originalname);
    if (fileType) {
      cb(null, true);
    } else {
      cb(new Error('不支持的文件格式，仅支持 PDF 和 Word 文档'));
    }
  },
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
});

router.post('/upload', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '请选择要上传的文件' });
    }

    const fileType = getFileType(req.file.originalname);
    if (!fileType) {
      return res.status(400).json({ error: '不支持的文件格式' });
    }

    const contract = contractDao.create({
      fileName: req.file.originalname,
      fileType,
      fileSize: req.file.size,
    });

    contractDao.updateStatus(contract.id, 'parsing');

    setImmediate(async () => {
      try {
        const parsed = await parseFile(req.file!.path, fileType);

        contractDao.updateRawContent(contract.id, parsed.normalizedContent);
        contractDao.updateStatus(contract.id, 'analyzing');

        await new Promise(resolve => setTimeout(resolve, 1500 + Math.random() * 2000));

        const clauses = extractClauses(parsed.normalizedContent, contract.id, parsed.sections);
        const risks = identifyRisks(parsed.normalizedContent, clauses, contract.id, parsed.sections);

        clauseDao.bulkInsert(clauses);
        riskDao.bulkInsert(risks);

        const summary = generateSummary(clauses, risks);
        const overallAssessment = generateOverallAssessment(risks);
        const riskLevel = determineRiskLevel(risks);

        reportDao.create({
          contractId: contract.id,
          summary,
          overallAssessment,
        });

        contractDao.updateStatus(contract.id, 'completed', riskLevel);

        fs.unlink(req.file!.path, () => { });
      } catch (error) {
        console.error('Contract processing error:', error);
        contractDao.updateStatus(contract.id, 'failed');
      }
    });

    res.json({
      contractId: contract.id,
      status: contract.status,
    });
  } catch (error: any) {
    console.error('Upload error:', error);
    res.status(500).json({ error: error.message || '文件上传失败' });
  }
});

router.get('/', (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const status = req.query.status as string | undefined;
    const keyword = req.query.keyword as string | undefined;

    const result = contractDao.list(page, pageSize, status, keyword);

    res.json({
      list: result.list,
      total: result.total,
      page,
      pageSize,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', (req: Request, res: Response) => {
  try {
    const contract = contractDao.getById(req.params.id);
    if (!contract) {
      return res.status(404).json({ error: '合同不存在' });
    }
    res.json(contract);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/content', (req: Request, res: Response) => {
  try {
    const content = contractDao.getRawContent(req.params.id);
    if (content === null) {
      return res.status(404).json({ error: '合同不存在' });
    }
    const sections = detectSections(content);
    res.json({
      content,
      normalizedContent: content,
      pages: Math.max(1, Math.ceil(content.length / 3000)),
      sections,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/audit', (req: Request, res: Response) => {
  try {
    const report = reportDao.getByContractId(req.params.id);
    if (!report) {
      return res.status(404).json({ error: '审核报告不存在' });
    }
    res.json(report);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/:id/notes', (req: Request, res: Response) => {
  try {
    const { notes } = req.body;
    if (notes === undefined) {
      return res.status(400).json({ error: '缺少备注内容' });
    }
    contractDao.updateNotes(req.params.id, notes);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/export', async (req: Request, res: Response) => {
  try {
    const format = req.query.format as string || 'pdf';
    const report = reportDao.getByContractId(req.params.id);
    const contract = contractDao.getById(req.params.id);

    if (!report || !contract) {
      return res.status(404).json({ error: '数据不存在' });
    }

    if (format === 'docx') {
      const doc = await generateWordReport(report, contract);
      const buffer = await Packer.toBuffer(doc);

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="审核报告_${contract.fileName.replace(/\.[^/.]+$/, '')}.docx"`);
      res.send(buffer);
    } else {
      const pdfBuffer = generatePdfReport(report, contract);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="审核报告_${contract.fileName.replace(/\.[^/.]+$/, '')}.pdf"`);
      res.send(pdfBuffer);
    }
  } catch (error: any) {
    console.error('Export error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', (req: Request, res: Response) => {
  try {
    contractDao.delete(req.params.id);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

function generatePdfReport(report: AuditReport, contract: Contract): Buffer {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  let y = 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('合同智能审核报告', pageWidth / 2, y, { align: 'center' });
  y += 15;

  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`合同名称：${contract.fileName}`, margin, y);
  y += 8;
  doc.text(`审核时间：${report.generatedTime}`, margin, y);
  y += 8;
  doc.text(`风险等级：${report.risks.some(r => r.severity === 'high') ? '高风险' : report.risks.some(r => r.severity === 'medium') ? '中风险' : report.risks.length > 0 ? '低风险' : '无风险'}`, margin, y);
  y += 15;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('一、审核摘要', margin, y);
  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const summaryLines = doc.splitTextToSize(report.summary, pageWidth - margin * 2);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 7 + 10;

  if (y > 250) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('二、核心条款抽取', margin, y);
  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);

  const categories = ALL_CLAUSE_CATEGORIES;
  const categoryNames: Record<string, string> = ClauseCategoryLabels as Record<string, string>;

  for (const cat of categories) {
    const clauses = report.extractedClauses.filter(c => c.category === cat);
    if (clauses.length > 0) {
      if (y > 260) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      doc.text(categoryNames[cat] + '：', margin, y);
      y += 7;
      doc.setFont('helvetica', 'normal');
      for (const clause of clauses) {
        const line = `  ${clause.fieldName}：${clause.value}`;
        const lines = doc.splitTextToSize(line, pageWidth - margin * 2);
        doc.text(lines, margin + 5, y);
        y += lines.length * 6;
      }
      y += 3;
    }
  }

  if (y > 240) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('三、风险识别结果', margin, y);
  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);

  if (report.risks.length === 0) {
    doc.text('未发现明显风险问题。', margin, y);
  } else {
    for (let i = 0; i < report.risks.length; i++) {
      const risk = report.risks[i];
      if (y > 250) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'bold');
      const severityText = risk.severity === 'high' ? '【高风险】' : risk.severity === 'medium' ? '【中风险】' : '【低风险】';
      doc.text(`${i + 1}. ${severityText} ${risk.title}`, margin, y);
      y += 7;
      doc.setFont('helvetica', 'normal');
      const descLines = doc.splitTextToSize(`风险描述：${risk.description}`, pageWidth - margin * 2);
      doc.text(descLines, margin + 5, y);
      y += descLines.length * 6;
      const sugLines = doc.splitTextToSize(`修改建议：${risk.suggestion}`, pageWidth - margin * 2);
      doc.text(sugLines, margin + 5, y);
      y += sugLines.length * 6 + 5;
    }
  }

  if (y > 240) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('四、总体评价', margin, y);
  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const assessmentLines = doc.splitTextToSize(report.overallAssessment, pageWidth - margin * 2);
  doc.text(assessmentLines, margin, y);

  if (report.reviewerNotes) {
    y += assessmentLines.length * 7 + 10;
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('五、审核员备注', margin, y);
    y += 10;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    const notesLines = doc.splitTextToSize(report.reviewerNotes, pageWidth - margin * 2);
    doc.text(notesLines, margin, y);
  }

  return Buffer.from(doc.output('arraybuffer'));
}

async function generateWordReport(report: AuditReport, contract: Contract): Promise<Document> {
  const children: any[] = [];

  children.push(
    new Paragraph({
      text: '合同智能审核报告',
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    })
  );

  children.push(
    new Paragraph({
      children: [
        new TextRun({ text: '合同名称：', bold: true }),
        new TextRun(contract.fileName),
      ],
      spacing: { after: 100 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: '审核时间：', bold: true }),
        new TextRun(report.generatedTime),
      ],
      spacing: { after: 100 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: '风险等级：', bold: true }),
        new TextRun(
          report.risks.some(r => r.severity === 'high')
            ? '高风险'
            : report.risks.some(r => r.severity === 'medium')
            ? '中风险'
            : report.risks.length > 0
            ? '低风险'
            : '无风险'
        ),
      ],
      spacing: { after: 300 },
    })
  );

  children.push(
    new Paragraph({
      text: '一、审核摘要',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 200 },
    }),
    new Paragraph({
      text: report.summary,
      spacing: { after: 200 },
    })
  );

  children.push(
    new Paragraph({
      text: '二、核心条款抽取',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 200 },
    })
  );

  const categories = ALL_CLAUSE_CATEGORIES;
  const categoryNames: Record<string, string> = ClauseCategoryLabels as Record<string, string>;

  for (const cat of categories) {
    const clauses = report.extractedClauses.filter(c => c.category === cat);
    if (clauses.length > 0) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: categoryNames[cat], bold: true })],
          spacing: { before: 150, after: 100 },
        })
      );
      for (const clause of clauses) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${clause.fieldName}：`, bold: true }),
              new TextRun(clause.value),
            ],
            indent: { left: 400 },
            spacing: { after: 50 },
          })
        );
      }
    }
  }

  children.push(
    new Paragraph({
      text: '三、风险识别结果',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 200 },
    })
  );

  if (report.risks.length === 0) {
    children.push(
      new Paragraph({
        text: '未发现明显风险问题。',
        spacing: { after: 200 },
      })
    );
  } else {
    for (let i = 0; i < report.risks.length; i++) {
      const risk = report.risks[i];
      const severityText = risk.severity === 'high' ? '【高风险】' : risk.severity === 'medium' ? '【中风险】' : '【低风险】';
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${i + 1}. ${severityText} ${risk.title}`, bold: true }),
          ],
          spacing: { before: 150, after: 100 },
        }),
        new Paragraph({
          children: [
            new TextRun({ text: '风险描述：', bold: true }),
            new TextRun(risk.description),
          ],
          indent: { left: 400 },
          spacing: { after: 50 },
        }),
        new Paragraph({
          children: [
            new TextRun({ text: '修改建议：', bold: true }),
            new TextRun(risk.suggestion),
          ],
          indent: { left: 400 },
          spacing: { after: 100 },
        })
      );
    }
  }

  children.push(
    new Paragraph({
      text: '四、总体评价',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 200 },
    }),
    new Paragraph({
      text: report.overallAssessment,
      spacing: { after: 200 },
    })
  );

  if (report.reviewerNotes) {
    children.push(
      new Paragraph({
        text: '五、审核员备注',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 200 },
      }),
      new Paragraph({
        text: report.reviewerNotes,
        spacing: { after: 200 },
      })
    );
  }

  return new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });
}

router.post('/:id/compare', async (req: Request, res: Response) => {
  try {
    const { templateId } = req.body;
    if (!templateId) {
      return res.status(400).json({ error: '请指定要比对的范本ID' });
    }

    const template = templateDao.getById(templateId);
    if (!template) {
      return res.status(404).json({ error: '范本不存在' });
    }

    const contract = contractDao.getById(req.params.id);
    if (!contract) {
      return res.status(404).json({ error: '合同不存在' });
    }

    const clauses = clauseDao.getByContractId(req.params.id);
    if (clauses.length === 0) {
      return res.status(400).json({ error: '合同尚未完成条款抽取，请先完成审核' });
    }

    const comparisonResult = compareContractWithTemplate(req.params.id, clauses, template);
    comparisonDao.save(comparisonResult);

    res.json(comparisonResult);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/comparisons', (req: Request, res: Response) => {
  try {
    const comparisons = comparisonDao.getByContractId(req.params.id);
    res.json(comparisons);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/:id/validate', (req: Request, res: Response) => {
  try {
    const contract = contractDao.getById(req.params.id);
    if (!contract) {
      return res.status(404).json({ error: '合同不存在' });
    }

    const clauses = clauseDao.getByContractId(req.params.id);
    if (clauses.length === 0) {
      return res.status(400).json({ error: '合同尚未完成条款抽取，请先完成审核' });
    }

    const validationResult = validateFormats(req.params.id, clauses);
    res.json(validationResult);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/export/standard-pdf', async (req: Request, res: Response) => {
  try {
    const contract = contractDao.getById(req.params.id);
    if (!contract) {
      return res.status(404).json({ error: '合同不存在' });
    }

    const report = reportDao.getByContractId(req.params.id);
    if (!report) {
      return res.status(404).json({ error: '审核报告尚未生成' });
    }

    const clauses = clauseDao.getByContractId(req.params.id);
    const risks = riskDao.getByContractId(req.params.id);

    let validationResult: FormatValidationResult | undefined;
    try {
      validationResult = validateFormats(req.params.id, clauses);
    } catch (e) {
      validationResult = undefined;
    }

    let comparisonResult: ComparisonResult | undefined;
    try {
      const comparisons = comparisonDao.getByContractId(req.params.id);
      if (comparisons.length > 0) {
        comparisonResult = comparisons[0];
      }
    } catch (e) {
      comparisonResult = undefined;
    }

    const fullReport = {
      ...report,
      extractedClauses: clauses,
      risks,
    };

    const pdfDoc = generateStandardPdfReport(fullReport, contract.fileName, contract.riskLevel, {
      validationResult: validationResult?.total && validationResult.total > 0 ? validationResult : undefined,
      comparisonResult,
      watermarkText: '合同审核报告',
    });

    const pdfBuffer = Buffer.from(pdfDoc.output('arraybuffer'));
    const fileName = `合同审核报告_${contract.fileName.replace(/\.[^/.]+$/, '')}_${new Date().toISOString().slice(0, 10)}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');

    res.send(pdfBuffer);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
