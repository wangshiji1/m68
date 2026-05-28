import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { templateDao, clauseDao } from '../db/dao';
import { parseFile, getFileType } from '../services/fileParser';
import { extractClauses } from '../services/contractAnalyzer';
import type { ContractTemplate, TemplateType, ClauseCategory } from '../../shared/types';

const router = Router();

const uploadDir = path.join(process.cwd(), 'uploads', 'templates');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    const allowedTypes = /pdf|docx?/i;
    if (allowedTypes.test(path.extname(file.originalname).slice(1))) {
      cb(null, true);
    } else {
      cb(new Error('仅支持 PDF、Word 格式文件'));
    }
  },
  limits: { fileSize: 50 * 1024 * 1024 },
});

router.post('/upload', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '未找到上传文件' });
    }

    const fileType = getFileType(req.file.originalname);
    if (!fileType) {
      return res.status(400).json({ error: '不支持的文件格式' });
    }

    const name = req.body.name || path.basename(req.file.originalname, path.extname(req.file.originalname));
    const templateType = (req.body.templateType as TemplateType) || 'other';
    const description = req.body.description || '';
    const defaultCategories: ClauseCategory[] = ['party_a', 'party_b', 'amount', 'duration', 'liability'];
    const requiredClauseCategories = req.body.requiredClauseCategories
      ? (JSON.parse(req.body.requiredClauseCategories) as ClauseCategory[])
      : defaultCategories;

    const parsed = await parseFile(req.file.path, fileType);
    const tempContractId = 'template-' + Date.now();
    const clauses = extractClauses(parsed.normalizedContent, tempContractId, parsed.sections);
    clauses.forEach(c => delete (c as any).id);

    const template = templateDao.create({
      name,
      templateType,
      description,
      content: parsed.normalizedContent,
      clauses,
      requiredClauseCategories,
    });

    res.json(template);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', (req: Request, res: Response) => {
  try {
    const data = req.body as Omit<ContractTemplate, 'id' | 'createdAt' | 'updatedAt'>;
    const template = templateDao.create(data);
    res.json(template);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/', (req: Request, res: Response) => {
  try {
    const { templateType, keyword } = req.query;
    const templates = templateDao.list(
      templateType as TemplateType | undefined,
      keyword as string | undefined
    );
    res.json(templates);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', (req: Request, res: Response) => {
  try {
    const template = templateDao.getById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: '范本不存在' });
    }
    res.json(template);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', (req: Request, res: Response) => {
  try {
    const template = templateDao.getById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: '范本不存在' });
    }
    templateDao.update(req.params.id, req.body);
    res.json(templateDao.getById(req.params.id));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', (req: Request, res: Response) => {
  try {
    const template = templateDao.getById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: '范本不存在' });
    }
    templateDao.delete(req.params.id);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/:id/analyze', async (req: Request, res: Response) => {
  try {
    const template = templateDao.getById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: '范本不存在' });
    }

    const sections = require('../services/fileParser').detectSections(template.content);
    const clauses = extractClauses(template.content, template.id, sections);
    clauses.forEach(c => delete (c as any).id);

    templateDao.update(req.params.id, { clauses });
    res.json(templateDao.getById(req.params.id));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
