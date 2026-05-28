import jsPDF from 'jspdf';
import type { AuditReport, RiskLevel, FormatValidationResult, ComparisonResult } from '../../shared/types';

const FONT_SIZES = {
  title: 18,
  subtitle: 14,
  heading: 12,
  subheading: 11,
  body: 10.5,
  small: 9,
  footnote: 8,
};

type RgbColor = [number, number, number];

const COLORS: Record<string, RgbColor> = {
  primary: [15, 42, 78],
  secondary: [30, 64, 175],
  accent: [59, 130, 246],
  text: [17, 24, 39],
  muted: [107, 114, 128],
  border: [229, 231, 235],
  success: [16, 185, 129],
  warning: [245, 158, 11],
  danger: [239, 68, 68],
  info: [59, 130, 246],
  background: [249, 250, 251],
};

const PAGE_MARGIN = 20;
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const CONTENT_WIDTH = PAGE_WIDTH - 2 * PAGE_MARGIN;
const CONTENT_HEIGHT = PAGE_HEIGHT - 2 * PAGE_MARGIN - 30;

function getRiskLevelColor(level: RiskLevel): [number, number, number] {
  switch (level) {
    case 'high': return COLORS.danger;
    case 'medium': return COLORS.warning;
    case 'low': return COLORS.info;
    case 'none': return COLORS.success;
  }
}

function getRiskLevelLabel(level: RiskLevel): string {
  switch (level) {
    case 'high': return '高风险';
    case 'medium': return '中风险';
    case 'low': return '低风险';
    case 'none': return '无风险';
  }
}

function getValidationSeverityColor(severity: string): [number, number, number] {
  switch (severity) {
    case 'error': return COLORS.danger;
    case 'warning': return COLORS.warning;
    case 'info': return COLORS.info;
    default: return COLORS.text;
  }
}

function getValidationSeverityLabel(severity: string): string {
  switch (severity) {
    case 'error': return '格式错误';
    case 'warning': return '格式警告';
    case 'info': return '格式提示';
    default: return '';
  }
}

function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    party_a: '甲方信息',
    party_b: '乙方信息',
    amount: '合同金额',
    duration: '合同期限',
    liability: '违约责任',
    confidentiality: '保密条款',
    force_majeure: '不可抗力',
    dispute: '争议解决',
    warranty: '保证担保',
    ip: '知识产权',
    other: '其他条款',
  };
  return labels[category] || category;
}

function splitText(text: string, fontSize: number, maxWidth: number, doc: jsPDF): string[] {
  if (!text) return [''];
  const lines: string[] = [];
  const words = text.split(/\s+/);
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine + (currentLine ? ' ' : '') + word;
    const textWidth = doc.getTextWidth(testLine) * (fontSize / doc.getFontSize());
    if (textWidth <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;

      if (doc.getTextWidth(word) * (fontSize / doc.getFontSize()) > maxWidth) {
        let chunk = '';
        for (const char of word) {
          const testChunk = chunk + char;
          if (doc.getTextWidth(testChunk) * (fontSize / doc.getFontSize()) <= maxWidth) {
            chunk = testChunk;
          } else {
            lines.push(chunk);
            chunk = char;
          }
        }
        currentLine = chunk;
      }
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

function checkPageBreak(doc: jsPDF, y: number, neededHeight: number): { y: number; newPage: boolean } {
  if (y + neededHeight > PAGE_HEIGHT - PAGE_MARGIN - 20) {
    doc.addPage();
    drawPageHeader(doc);
    drawPageFooter(doc);
    return { y: PAGE_MARGIN + 20, newPage: true };
  }
  return { y, newPage: false };
}

function drawPageHeader(doc: jsPDF) {
  doc.setFillColor(...COLORS.primary);
  doc.rect(0, 0, PAGE_WIDTH, 18, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(FONT_SIZES.subheading);
  doc.setFont('helvetica', 'bold');
  doc.text('合同智能审核报告', PAGE_MARGIN, 12.5);

  doc.setFontSize(FONT_SIZES.small);
  doc.setFont('helvetica', 'normal');
  doc.text('Enterprise Contract Audit Report', PAGE_WIDTH - PAGE_MARGIN, 12.5, { align: 'right' });

  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.5);
  doc.line(PAGE_MARGIN, 22, PAGE_WIDTH - PAGE_MARGIN, 22);
}

function drawPageFooter(doc: jsPDF) {
  const pageCount = (doc as any).internal.getNumberOfPages();
  const currentPage = (doc as any).internal.getCurrentPageInfo().pageNumber;

  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.5);
  doc.line(PAGE_MARGIN, PAGE_HEIGHT - 22, PAGE_WIDTH - PAGE_MARGIN, PAGE_HEIGHT - 22);

  doc.setFontSize(FONT_SIZES.footnote);
  doc.setTextColor(...COLORS.muted);
  doc.setFont('helvetica', 'normal');
  doc.text('企业合同智能审核系统 | 本报告由系统自动生成，仅供内部审核参考', PAGE_MARGIN, PAGE_HEIGHT - 13);

  doc.setFontSize(FONT_SIZES.small);
  doc.setTextColor(...COLORS.text);
  doc.text(`第 ${currentPage} 页 / 共 ${pageCount} 页`, PAGE_WIDTH - PAGE_MARGIN, PAGE_HEIGHT - 13, { align: 'right' });
}

function drawWatermark(doc: jsPDF, text: string) {
  doc.saveGraphicsState();
  doc.setGState(new (doc as any).GState({ opacity: 0.08 }));
  doc.setFontSize(70);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 0, 0);
  doc.text(text, PAGE_WIDTH / 2, PAGE_HEIGHT / 2, { align: 'center', angle: -30 });
  doc.restoreGraphicsState();
}

function drawHeaderSection(doc: jsPDF, report: AuditReport, contractFileName: string, riskLevel: RiskLevel, y: number): number {
  doc.setFillColor(...COLORS.primary);
  doc.rect(PAGE_MARGIN, y, CONTENT_WIDTH, 60, 'F');

  doc.setTextColor(255, 255, 255);

  doc.setFontSize(FONT_SIZES.title);
  doc.setFont('helvetica', 'bold');
  doc.text('合同审核报告', PAGE_MARGIN + 15, y + 25);

  doc.setFontSize(FONT_SIZES.small);
  doc.setFont('helvetica', 'normal');
  doc.text('Contract Intelligent Audit Report', PAGE_MARGIN + 15, y + 33);

  const riskColor = getRiskLevelColor(riskLevel);
  doc.setFillColor(...riskColor);
  doc.roundedRect(PAGE_WIDTH - PAGE_MARGIN - 60, y + 15, 55, 22, 4, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(FONT_SIZES.subheading);
  doc.setFont('helvetica', 'bold');
  doc.text(getRiskLevelLabel(riskLevel), PAGE_WIDTH - PAGE_MARGIN - 32.5, y + 29, { align: 'center' });

  doc.setFillColor(255, 255, 255);
  doc.rect(PAGE_MARGIN + 15, y + 44, CONTENT_WIDTH - 30, 0.5, 'F');

  doc.setFontSize(FONT_SIZES.small);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.text(`合同名称：${contractFileName}`, PAGE_MARGIN + 15, y + 53);
  doc.text(`生成时间：${new Date(report.generatedTime).toLocaleString('zh-CN')}`, PAGE_MARGIN + 15, y + 58);

  return y + 60 + 10;
}

function drawStatCards(doc: jsPDF, report: AuditReport, y: number, validationResult?: FormatValidationResult, comparisonResult?: ComparisonResult): number {
  const cardWidth = (CONTENT_WIDTH - 30) / 4;
  const cardHeight = 28;
  const gap = 10;

  const stats = [
    { label: '风险总数', value: String(report.risks.length), color: COLORS.danger },
    { label: '高风险', value: String(report.risks.filter(r => r.severity === 'high').length), color: COLORS.danger },
    { label: '中风险', value: String(report.risks.filter(r => r.severity === 'medium').length), color: COLORS.warning },
    { label: '抽取条款', value: String(report.extractedClauses.length), color: COLORS.primary },
  ];

  for (let i = 0; i < stats.length; i++) {
    const stat = stats[i];
    const x = PAGE_MARGIN + i * (cardWidth + gap);

    doc.setFillColor(...stat.color, 0.1);
    doc.roundedRect(x, y, cardWidth, cardHeight, 4, 4, 'F');

    doc.setDrawColor(...stat.color);
    doc.setLineWidth(1);
    doc.roundedRect(x, y, cardWidth, cardHeight, 4, 4, 'S');

    doc.setFontSize(FONT_SIZES.small);
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'normal');
    doc.text(stat.label, x + cardWidth / 2, y + 10, { align: 'center' });

    doc.setFontSize(FONT_SIZES.title);
    doc.setTextColor(...stat.color);
    doc.setFont('helvetica', 'bold');
    doc.text(stat.value, x + cardWidth / 2, y + 22, { align: 'center' });
  }

  y += cardHeight + 8;

  if (validationResult && validationResult.total > 0) {
    doc.setFillColor(...COLORS.background);
    doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 26, 4, 4, 'F');

    doc.setFontSize(FONT_SIZES.subheading);
    doc.setTextColor(...COLORS.primary);
    doc.setFont('helvetica', 'bold');
    doc.text('📋 格式校验', PAGE_MARGIN + 8, y + 16);

    const formatStats = [
      { label: '错误', value: String(validationResult.errors), color: COLORS.danger },
      { label: '警告', value: String(validationResult.warnings), color: COLORS.warning },
      { label: '提示', value: String(validationResult.infos), color: COLORS.info },
    ];

    let fx = PAGE_MARGIN + 50;
    for (const fs of formatStats) {
      doc.setFontSize(FONT_SIZES.small);
      doc.setTextColor(...COLORS.muted);
      doc.setFont('helvetica', 'normal');
      doc.text(`${fs.label}：`, fx, y + 16);
      fx += doc.getTextWidth(`${fs.label}：`) * FONT_SIZES.small / doc.getFontSize();

      doc.setFontSize(FONT_SIZES.subheading);
      doc.setTextColor(...fs.color);
      doc.setFont('helvetica', 'bold');
      doc.text(fs.value, fx, y + 16);
      fx += doc.getTextWidth(fs.value) * FONT_SIZES.subheading / doc.getFontSize() + 15;
    }

    y += 26 + 8;
  }

  if (comparisonResult) {
    doc.setFillColor(...COLORS.background);
    doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 34, 4, 4, 'F');

    doc.setFontSize(FONT_SIZES.subheading);
    doc.setTextColor(...COLORS.primary);
    doc.setFont('helvetica', 'bold');
    doc.text(`📊 范本比对 (${comparisonResult.templateName})`, PAGE_MARGIN + 8, y + 11);

    const score = Math.round(comparisonResult.consistencyScore * 100);
    const scoreColor = score >= 80 ? COLORS.success : score >= 60 ? COLORS.warning : COLORS.danger;
    doc.setFontSize(FONT_SIZES.title);
    doc.setTextColor(...scoreColor);
    doc.setFont('helvetica', 'bold');
    doc.text(`${score}%`, PAGE_WIDTH - PAGE_MARGIN - 30, y + 22, { align: 'right' });

    doc.setFontSize(FONT_SIZES.small);
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'normal');
    doc.text('一致性评分', PAGE_WIDTH - PAGE_MARGIN - 30, y + 30, { align: 'right' });

    let cx = PAGE_MARGIN + 50;
    const compStats = [
      { label: '一致', value: comparisonResult.matchedClauses, color: COLORS.success },
      { label: '差异', value: comparisonResult.differentClauses, color: COLORS.warning },
      { label: '缺失', value: comparisonResult.missingClauses, color: COLORS.danger },
      { label: '新增', value: comparisonResult.additionalClauses, color: COLORS.info },
    ];

    for (const cs of compStats) {
      doc.setFontSize(FONT_SIZES.small);
      doc.setTextColor(...COLORS.muted);
      doc.setFont('helvetica', 'normal');
      doc.text(`${cs.label}：`, cx, y + 22);
      const labelW = doc.getTextWidth(`${cs.label}：`) * FONT_SIZES.small / doc.getFontSize();

      doc.setFontSize(FONT_SIZES.body);
      doc.setTextColor(...cs.color);
      doc.setFont('helvetica', 'bold');
      doc.text(String(cs.value), cx + labelW, y + 22);
      cx += labelW + doc.getTextWidth(String(cs.value)) * FONT_SIZES.body / doc.getFontSize() + 20;
    }

    y += 34 + 8;
  }

  return y;
}

function drawSectionHeader(doc: jsPDF, title: string, subtitle: string, y: number): number {
  const result = checkPageBreak(doc, y, 15);
  y = result.y;

  doc.setFontSize(FONT_SIZES.heading);
  doc.setTextColor(...COLORS.primary);
  doc.setFont('helvetica', 'bold');
  doc.text(title, PAGE_MARGIN, y);

  doc.setFontSize(FONT_SIZES.small);
  doc.setTextColor(...COLORS.muted);
  doc.setFont('helvetica', 'normal');
  doc.text(subtitle, PAGE_WIDTH - PAGE_MARGIN, y, { align: 'right' });

  y += 3;
  doc.setDrawColor(...COLORS.secondary);
  doc.setLineWidth(1.5);
  doc.line(PAGE_MARGIN, y, PAGE_MARGIN + 25, y);

  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.5);
  doc.line(PAGE_MARGIN + 25, y, PAGE_WIDTH - PAGE_MARGIN, y);

  return y + 8;
}

function drawSummarySection(doc: jsPDF, report: AuditReport, y: number): number {
  y = drawSectionHeader(doc, '审核摘要', 'Audit Summary', y);

  doc.setFillColor(...COLORS.background);
  doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 36, 4, 4, 'F');

  doc.setFontSize(FONT_SIZES.body);
  doc.setTextColor(...COLORS.text);
  doc.setFont('helvetica', 'normal');
  const summaryLines = splitText(report.summary, FONT_SIZES.body, CONTENT_WIDTH - 16, doc);
  for (let i = 0; i < Math.min(summaryLines.length, 2); i++) {
    doc.text(summaryLines[i], PAGE_MARGIN + 8, y + 12 + i * 10);
  }

  y += 36 + 4;

  doc.setFillColor(...COLORS.success, 0.1);
  doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 24, 4, 4, 'F');

  doc.setFontSize(FONT_SIZES.subheading);
  doc.setTextColor(...COLORS.primary);
  doc.setFont('helvetica', 'bold');
  doc.text('综合评价', PAGE_MARGIN + 8, y + 10);

  doc.setFontSize(FONT_SIZES.body);
  doc.setTextColor(...COLORS.text);
  doc.setFont('helvetica', 'normal');
  const assessmentLines = splitText(report.overallAssessment, FONT_SIZES.body, CONTENT_WIDTH - 70, doc);
  for (let i = 0; i < assessmentLines.length; i++) {
    doc.text(assessmentLines[i], PAGE_MARGIN + 50, y + 10 + i * 10);
  }

  return y + 24 + 10;
}

function drawClausesSection(doc: jsPDF, clauses: any[], y: number): number {
  y = drawSectionHeader(doc, '条款抽取结果', 'Extracted Clauses', y);

  const categories = [...new Set(clauses.map(c => c.category))];

  for (const category of categories) {
    const catClauses = clauses.filter(c => c.category === category);
    const result = checkPageBreak(doc, y, 12 + catClauses.length * 18);
    if (result.newPage) y = result.y;

    doc.setFillColor(...COLORS.accent, 0.1);
    doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 10, 2, 2, 'F');

    doc.setFontSize(FONT_SIZES.subheading);
    doc.setTextColor(...COLORS.primary);
    doc.setFont('helvetica', 'bold');
    doc.text(`▸ ${getCategoryLabel(category)} (${catClauses.length}项)`, PAGE_MARGIN + 6, y + 7);

    y += 12;

    for (const clause of catClauses) {
      const pbResult = checkPageBreak(doc, y, 18);
      if (pbResult.newPage) y = pbResult.y;

      doc.setFontSize(FONT_SIZES.small);
      doc.setTextColor(...COLORS.muted);
      doc.setFont('helvetica', 'normal');
      doc.text(clause.fieldName, PAGE_MARGIN + 10, y + 4);

      const valueLines = splitText(clause.value, FONT_SIZES.body, CONTENT_WIDTH - 80, doc);
      doc.setFontSize(FONT_SIZES.body);
      doc.setTextColor(...COLORS.text);
      doc.setFont('helvetica', 'normal');
      for (let i = 0; i < valueLines.length; i++) {
        doc.text(valueLines[i], PAGE_MARGIN + 70, y + 4 + i * 10);
      }

      const confColor = clause.confidence >= 0.9 ? COLORS.success : clause.confidence >= 0.7 ? COLORS.warning : COLORS.danger;
      doc.setFontSize(FONT_SIZES.small);
      doc.setTextColor(...confColor);
      doc.setFont('helvetica', 'bold');
      doc.text(`${Math.round(clause.confidence * 100)}%`, PAGE_WIDTH - PAGE_MARGIN - 10, y + 4, { align: 'right' });

      if (clause.sectionTitle) {
        doc.setFontSize(FONT_SIZES.footnote);
        doc.setTextColor(...COLORS.muted);
        doc.setFont('helvetica', 'italic');
        doc.text(`[${clause.sectionTitle}]`, PAGE_MARGIN + 70, y + 4 + valueLines.length * 10);
      }

      y += Math.max(18, valueLines.length * 10 + 6);
    }

    y += 4;
  }

  return y + 4;
}

function drawRisksSection(doc: jsPDF, risks: any[], y: number): number {
  y = drawSectionHeader(doc, '风险识别结果', 'Risk Identification', y);

  if (risks.length === 0) {
    doc.setFillColor(...COLORS.success, 0.1);
    doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 28, 4, 4, 'F');
    doc.setFontSize(FONT_SIZES.body);
    doc.setTextColor(...COLORS.success);
    doc.setFont('helvetica', 'bold');
    doc.text('✓ 未发现合同风险', PAGE_MARGIN + 10, y + 17);
    return y + 28 + 10;
  }

  const sortedRisks = [...risks].sort((a, b) => {
    const order = { high: 0, medium: 1, low: 2, none: 3 };
    return order[a.severity] - order[b.severity];
  });

  for (let i = 0; i < sortedRisks.length; i++) {
    const risk = sortedRisks[i];
    const riskColor = getRiskLevelColor(risk.severity);

    const descLines = splitText(risk.description, FONT_SIZES.body, CONTENT_WIDTH - 35, doc);
    const suggLines = splitText(risk.suggestion, FONT_SIZES.body, CONTENT_WIDTH - 35, doc);
    const blockHeight = 32 + descLines.length * 5 + suggLines.length * 5;

    const pbResult = checkPageBreak(doc, y, blockHeight);
    if (pbResult.newPage) y = pbResult.y;

    doc.setFillColor(...riskColor, 0.06);
    doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, blockHeight - 8, 4, 4, 'F');

    doc.setDrawColor(...riskColor);
    doc.setLineWidth(2);
    doc.line(PAGE_MARGIN, y, PAGE_MARGIN, y + blockHeight - 8);

    doc.setFontSize(FONT_SIZES.subheading);
    doc.setTextColor(...riskColor);
    doc.setFont('helvetica', 'bold');
    doc.text(`${i + 1}. ${risk.title}`, PAGE_MARGIN + 12, y + 10);

    const badgeX = PAGE_WIDTH - PAGE_MARGIN - 8;
    doc.setFillColor(...riskColor);
    doc.roundedRect(badgeX - 50, y + 3, 50, 14, 3, 3, 'F');
    doc.setFontSize(FONT_SIZES.small);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.text(getRiskLevelLabel(risk.severity), badgeX - 25, y + 12.5, { align: 'center' });

    doc.setFontSize(FONT_SIZES.body);
    doc.setTextColor(...COLORS.text);
    doc.setFont('helvetica', 'normal');
    let ry = y + 22;
    for (const line of descLines) {
      doc.text(`    ${line}`, PAGE_MARGIN + 12, ry);
      ry += 5;
    }

    ry += 2;
    doc.setFontSize(FONT_SIZES.small);
    doc.setTextColor(...COLORS.secondary);
    doc.setFont('helvetica', 'bold');
    doc.text('    💡 建议', PAGE_MARGIN + 12, ry);
    ry += 5;

    doc.setFontSize(FONT_SIZES.small);
    doc.setTextColor(...COLORS.text);
    doc.setFont('helvetica', 'normal');
    for (const line of suggLines) {
      doc.text(`       ${line}`, PAGE_MARGIN + 12, ry);
      ry += 5;
    }

    y += blockHeight;
  }

  return y + 4;
}

function drawValidationSection(doc: jsPDF, validationResult: FormatValidationResult | undefined, y: number): number {
  if (!validationResult || validationResult.items.length === 0) return y;

  y = drawSectionHeader(doc, '格式规范校验', 'Format Validation', y);

  const sortedItems = [...validationResult.items].sort((a, b) => {
    const order = { error: 0, warning: 1, info: 2 };
    return order[a.severity] - order[b.severity];
  });

  for (let i = 0; i < sortedItems.length; i++) {
    const item = sortedItems[i];
    const color = getValidationSeverityColor(item.severity);

    const messageLines = splitText(item.message, FONT_SIZES.body, CONTENT_WIDTH - 35, doc);
    const blockHeight = 28 + messageLines.length * 5;

    const pbResult = checkPageBreak(doc, y, blockHeight);
    if (pbResult.newPage) y = pbResult.y;

    doc.setFillColor(...color, 0.06);
    doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, blockHeight - 8, 4, 4, 'F');

    doc.setFontSize(FONT_SIZES.subheading);
    doc.setTextColor(...color);
    doc.setFont('helvetica', 'bold');
    doc.text(`${i + 1}. ${item.fieldName}: ${getValidationSeverityLabel(item.severity)}`, PAGE_MARGIN + 12, y + 10);

    doc.setFontSize(FONT_SIZES.small);
    doc.setTextColor(...COLORS.muted);
    doc.setFont('helvetica', 'normal');
    doc.text(`期望格式：${item.expectedFormat}`, PAGE_MARGIN + 12, y + 18);
    doc.text(`实际内容：${item.actualFormat}`, PAGE_MARGIN + 12, y + 24);

    y += 28;
    doc.setFontSize(FONT_SIZES.body);
    doc.setTextColor(...COLORS.text);
    doc.setFont('helvetica', 'normal');
    for (const line of messageLines) {
      doc.text(`    ${line}`, PAGE_MARGIN + 12, y);
      y += 5;
    }

    if (item.suggestion) {
      const suggLines = splitText(item.suggestion, FONT_SIZES.small, CONTENT_WIDTH - 35, doc);
      y += 2;
      doc.setFontSize(FONT_SIZES.small);
      doc.setTextColor(...COLORS.secondary);
      doc.setFont('helvetica', 'bold');
      doc.text('    💡 建议', PAGE_MARGIN + 12, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLORS.text);
      for (const line of suggLines) {
        doc.text(`       ${line}`, PAGE_MARGIN + 12, y);
        y += 5;
      }
    }

    y += 4;
  }

  return y + 6;
}

function drawComparisonSection(doc: jsPDF, comparisonResult: ComparisonResult | undefined, y: number): number {
  if (!comparisonResult || comparisonResult.diffs.length === 0) return y;

  y = drawSectionHeader(doc, '标准范本比对', 'Template Comparison', y);

  const score = Math.round(comparisonResult.consistencyScore * 100);
  const scoreColor = score >= 80 ? COLORS.success : score >= 60 ? COLORS.warning : COLORS.danger;

  doc.setFillColor(...scoreColor, 0.08);
  doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 40, 4, 4, 'F');

  doc.setFontSize(FONT_SIZES.heading);
  doc.setTextColor(...scoreColor);
  doc.setFont('helvetica', 'bold');
  doc.text(`${score}%`, PAGE_MARGIN + 20, y + 26);

  doc.setFontSize(FONT_SIZES.small);
  doc.setTextColor(...COLORS.muted);
  doc.setFont('helvetica', 'normal');
  doc.text('一致性评分', PAGE_MARGIN + 20, y + 34);

  doc.setFontSize(FONT_SIZES.subheading);
  doc.setTextColor(...COLORS.primary);
  doc.setFont('helvetica', 'bold');
  doc.text(`与范本「${comparisonResult.templateName}」比对结果`, PAGE_MARGIN + 70, y + 14);

  doc.setFontSize(FONT_SIZES.body);
  doc.setTextColor(...COLORS.text);
  doc.setFont('helvetica', 'normal');
  const assessmentLines = splitText(comparisonResult.overallAssessment, FONT_SIZES.body, CONTENT_WIDTH - 80, doc);
  for (let i = 0; i < assessmentLines.length; i++) {
    doc.text(assessmentLines[i], PAGE_MARGIN + 70, y + 24 + i * 10);
  }

  y += 46;

  const diffsToShow = comparisonResult.diffs.filter(d => d.diffType !== 'consistent');
  for (let i = 0; i < diffsToShow.length; i++) {
    const diff = diffsToShow[i];
    const color = getRiskLevelColor(diff.severity);

    const descLines = splitText(diff.description, FONT_SIZES.body, CONTENT_WIDTH - 35, doc);
    const blockHeight = 28 + descLines.length * 5;

    const pbResult = checkPageBreak(doc, y, blockHeight);
    if (pbResult.newPage) y = pbResult.y;

    doc.setFillColor(...color, 0.06);
    doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, blockHeight - 8, 4, 4, 'F');

    doc.setDrawColor(...color);
    doc.setLineWidth(2);
    doc.line(PAGE_MARGIN, y, PAGE_MARGIN, y + blockHeight - 8);

    doc.setFontSize(FONT_SIZES.subheading);
    doc.setTextColor(...color);
    doc.setFont('helvetica', 'bold');

    const typeLabels: Record<string, string> = {
      missing: '✗ 缺失',
      added: '✚ 新增',
      modified: '✎ 修改',
      different: '≠ 差异',
      consistent: '✓ 一致',
    };
    doc.text(`${i + 1}. ${getCategoryLabel(diff.clauseCategory)} - ${diff.fieldName} [${typeLabels[diff.diffType] || diff.diffType}]`, PAGE_MARGIN + 12, y + 10);

    doc.setFontSize(FONT_SIZES.body);
    doc.setTextColor(...COLORS.text);
    doc.setFont('helvetica', 'normal');
    let ry = y + 20;
    for (const line of descLines) {
      doc.text(`    ${line}`, PAGE_MARGIN + 12, ry);
      ry += 5;
    }

    if (diff.templateValue) {
      doc.setFontSize(FONT_SIZES.small);
      doc.setTextColor(...COLORS.muted);
      doc.setFont('helvetica', 'italic');
      const tvLines = splitText(`范本：${diff.templateValue}`, FONT_SIZES.small, CONTENT_WIDTH - 24, doc);
      for (const line of tvLines) {
        doc.text(`    ${line}`, PAGE_MARGIN + 12, ry);
        ry += 4;
      }
    }
    if (diff.contractValue) {
      doc.setFontSize(FONT_SIZES.small);
      doc.setTextColor(...COLORS.secondary);
      doc.setFont('helvetica', 'italic');
      const cvLines = splitText(`合同：${diff.contractValue}`, FONT_SIZES.small, CONTENT_WIDTH - 24, doc);
      for (const line of cvLines) {
        doc.text(`    ${line}`, PAGE_MARGIN + 12, ry);
        ry += 4;
      }
    }

    y += blockHeight;
  }

  return y + 6;
}

function drawNotesSection(doc: jsPDF, notes: string | undefined, y: number): number {
  if (!notes) return y;

  y = drawSectionHeader(doc, '审核员备注', 'Reviewer Notes', y);

  doc.setFillColor(...COLORS.background);
  doc.roundedRect(PAGE_MARGIN, y, CONTENT_WIDTH, 30, 4, 4, 'F');

  doc.setFontSize(FONT_SIZES.body);
  doc.setTextColor(...COLORS.text);
  doc.setFont('helvetica', 'normal');
  const notesLines = splitText(notes, FONT_SIZES.body, CONTENT_WIDTH - 16, doc);
  for (let i = 0; i < notesLines.length; i++) {
    doc.text(notesLines[i], PAGE_MARGIN + 8, y + 12 + i * 10);
  }

  return y + 38;
}

function drawSignatureSection(doc: jsPDF, y: number): number {
  const pbResult = checkPageBreak(doc, y, 60);
  if (pbResult.newPage) y = pbResult.y;

  y = drawSectionHeader(doc, '审核人员确认', 'Auditor Confirmation', y);

  doc.setFontSize(FONT_SIZES.small);
  doc.setTextColor(...COLORS.muted);
  doc.setFont('helvetica', 'normal');

  const signY = y + 40;
  doc.line(PAGE_MARGIN + 20, signY, PAGE_MARGIN + 70, signY);
  doc.text('审核员签字', PAGE_MARGIN + 45, signY + 8, { align: 'center' });

  doc.line(PAGE_WIDTH - PAGE_MARGIN - 70, signY, PAGE_WIDTH - PAGE_MARGIN - 20, signY);
  doc.text('审核日期', PAGE_WIDTH - PAGE_MARGIN - 45, signY + 8, { align: 'center' });

  y += 55;

  doc.setDrawColor(...COLORS.border);
  doc.setLineWidth(0.5);
  doc.line(PAGE_MARGIN, y, PAGE_WIDTH - PAGE_MARGIN, y);

  y += 8;
  doc.setFontSize(FONT_SIZES.footnote);
  doc.setTextColor(...COLORS.muted);
  doc.setFont('helvetica', 'italic');
  doc.text('* 本报告由企业合同智能审核系统自动生成，审核结果仅供参考，最终法律意见请咨询专业法务人员。', PAGE_MARGIN, y);

  return y + 15;
}

export function generateStandardPdfReport(
  report: AuditReport,
  contractFileName: string,
  riskLevel: RiskLevel,
  options?: {
    validationResult?: FormatValidationResult;
    comparisonResult?: ComparisonResult;
    watermarkText?: string;
  }
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  (doc as any).setFont('helvetica');

  drawPageHeader(doc);
  drawPageFooter(doc);
  drawWatermark(doc, options?.watermarkText || '合同审核报告');

  let y = PAGE_MARGIN + 10;

  y = drawHeaderSection(doc, report, contractFileName, riskLevel, y);

  y = drawStatCards(doc, report, y, options?.validationResult, options?.comparisonResult);

  y = drawSummarySection(doc, report, y);

  y = drawClausesSection(doc, report.extractedClauses, y);

  y = drawRisksSection(doc, report.risks, y);

  y = drawValidationSection(doc, options?.validationResult, y);

  y = drawComparisonSection(doc, options?.comparisonResult, y);

  y = drawNotesSection(doc, report.reviewerNotes, y);

  drawSignatureSection(doc, y);

  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    drawPageFooter(doc);
  }

  return doc;
}
