import { db } from './init';
import { v4 as uuidv4 } from 'uuid';
import type {
  Contract,
  ExtractedClause,
  RiskItem,
  AuditReport,
  ContractStatus,
  RiskLevel,
  ContractTemplate,
  ComparisonResult,
  TemplateType,
} from '../../shared/types';

export const contractDao = {
  create: (data: Omit<Contract, 'id' | 'uploadTime' | 'status' | 'riskLevel'> & { rawContent?: string }): Contract => {
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO contracts (id, file_name, file_type, file_size, raw_content)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(id, data.fileName, data.fileType, data.fileSize, data.rawContent || null);
    return contractDao.getById(id)!;
  },

  getById: (id: string): Contract | null => {
    const row = db.prepare('SELECT * FROM contracts WHERE id = ?').get(id) as any;
    if (!row) return null;
    return {
      id: row.id,
      fileName: row.file_name,
      fileType: row.file_type,
      fileSize: row.file_size,
      uploadTime: row.upload_time,
      status: row.status as ContractStatus,
      riskLevel: (row.risk_level as RiskLevel) || 'none',
      reviewerNotes: row.reviewer_notes,
    };
  },

  updateStatus: (id: string, status: ContractStatus, riskLevel?: RiskLevel): void => {
    const stmt = db.prepare('UPDATE contracts SET status = ?, risk_level = COALESCE(?, risk_level) WHERE id = ?');
    stmt.run(status, riskLevel || null, id);
  },

  updateNotes: (id: string, notes: string): void => {
    db.prepare('UPDATE contracts SET reviewer_notes = ? WHERE id = ?').run(notes, id);
  },

  updateRawContent: (id: string, content: string): void => {
    db.prepare('UPDATE contracts SET raw_content = ? WHERE id = ?').run(content, id);
  },

  getRawContent: (id: string): string | null => {
    const row = db.prepare('SELECT raw_content FROM contracts WHERE id = ?').get(id) as any;
    return row?.raw_content || null;
  },

  list: (page: number = 1, pageSize: number = 10, status?: string, keyword?: string): { list: Contract[], total: number } => {
    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (status) {
      whereClause += ' AND status = ?';
      params.push(status);
    }
    if (keyword) {
      whereClause += ' AND file_name LIKE ?';
      params.push(`%${keyword}%`);
    }

    const countStmt = db.prepare(`SELECT COUNT(*) as count FROM contracts ${whereClause}`);
    const { count } = countStmt.get(...params) as { count: number };

    const offset = (page - 1) * pageSize;
    const listStmt = db.prepare(`
      SELECT * FROM contracts ${whereClause}
      ORDER BY upload_time DESC
      LIMIT ? OFFSET ?
    `);
    const rows = listStmt.all(...params, pageSize, offset) as any[];

    return {
      list: rows.map(row => ({
        id: row.id,
        fileName: row.file_name,
        fileType: row.file_type,
        fileSize: row.file_size,
        uploadTime: row.upload_time,
        status: row.status as ContractStatus,
        riskLevel: (row.risk_level as RiskLevel) || 'none',
        reviewerNotes: row.reviewer_notes,
      })),
      total: count,
    };
  },

  delete: (id: string): void => {
    db.prepare('DELETE FROM contracts WHERE id = ?').run(id);
  },

  getStatistics: () => {
    const today = new Date().toISOString().split('T')[0];
    const todayCount = (db.prepare(`
      SELECT COUNT(*) as count FROM contracts 
      WHERE DATE(upload_time) = ?
    `).get(today) as { count: number }).count;

    const pendingCount = (db.prepare(`
      SELECT COUNT(*) as count FROM contracts 
      WHERE status IN ('pending', 'parsing', 'analyzing')
    `).get() as { count: number }).count;

    const riskCount = (db.prepare(`
      SELECT COUNT(*) as count FROM contracts 
      WHERE risk_level = 'high' AND status = 'completed'
    `).get() as { count: number }).count;

    const avgDuration = 3.2;

    return { todayCount, pendingCount, riskCount, avgDuration };
  },
};

export const clauseDao = {
  bulkInsert: (clauses: Omit<ExtractedClause, 'id'>[]): void => {
    const stmt = db.prepare(`
      INSERT INTO extracted_clauses (id, contract_id, category, field_name, value, confidence, page_number, text_start, text_end)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const tx = db.transaction((items: typeof clauses) => {
      for (const clause of items) {
        stmt.run(
          uuidv4(),
          clause.contractId,
          clause.category,
          clause.fieldName,
          clause.value,
          clause.confidence,
          clause.pageNumber || null,
          clause.textStart || null,
          clause.textEnd || null
        );
      }
    });
    tx(clauses);
  },

  getByContractId: (contractId: string): ExtractedClause[] => {
    const rows = db.prepare('SELECT * FROM extracted_clauses WHERE contract_id = ? ORDER BY category, field_name')
      .all(contractId) as any[];
    return rows.map(row => ({
      id: row.id,
      contractId: row.contract_id,
      category: row.category,
      fieldName: row.field_name,
      value: row.value,
      confidence: row.confidence,
      pageNumber: row.page_number,
      textStart: row.text_start,
      textEnd: row.text_end,
    }));
  },
};

export const riskDao = {
  bulkInsert: (risks: Omit<RiskItem, 'id'>[]): void => {
    const stmt = db.prepare(`
      INSERT INTO risk_items (id, contract_id, risk_type, severity, title, description, suggestion, related_clause, page_number)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const tx = db.transaction((items: typeof risks) => {
      for (const risk of items) {
        stmt.run(
          uuidv4(),
          risk.contractId,
          risk.riskType,
          risk.severity,
          risk.title,
          risk.description,
          risk.suggestion,
          risk.relatedClause || null,
          risk.pageNumber || null
        );
      }
    });
    tx(risks);
  },

  getByContractId: (contractId: string): RiskItem[] => {
    const rows = db.prepare('SELECT * FROM risk_items WHERE contract_id = ? ORDER BY severity DESC')
      .all(contractId) as any[];
    return rows.map(row => ({
      id: row.id,
      contractId: row.contract_id,
      riskType: row.risk_type,
      severity: row.severity,
      title: row.title,
      description: row.description,
      suggestion: row.suggestion,
      relatedClause: row.related_clause,
      pageNumber: row.page_number,
    }));
  },
};

export const reportDao = {
  create: (data: Omit<AuditReport, 'id' | 'generatedTime' | 'extractedClauses' | 'risks'>): AuditReport => {
    const id = uuidv4();
    db.prepare(`
      INSERT INTO audit_reports (id, contract_id, summary, overall_assessment)
      VALUES (?, ?, ?, ?)
    `).run(id, data.contractId, data.summary, data.overallAssessment);
    return reportDao.getByContractId(data.contractId)!;
  },

  getByContractId: (contractId: string): AuditReport | null => {
    const reportRow = db.prepare('SELECT * FROM audit_reports WHERE contract_id = ? ORDER BY generated_time DESC LIMIT 1')
      .get(contractId) as any;
    if (!reportRow) return null;

    const clauses = clauseDao.getByContractId(contractId);
    const risks = riskDao.getByContractId(contractId);
    const contract = contractDao.getById(contractId);

    return {
      id: reportRow.id,
      contractId: reportRow.contract_id,
      generatedTime: reportRow.generated_time,
      summary: reportRow.summary,
      overallAssessment: reportRow.overall_assessment,
      extractedClauses: clauses,
      risks: risks,
      reviewerNotes: contract?.reviewerNotes,
    };
  },
};

function parseJsonOrNull<T>(value: string | null): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export const templateDao = {
  create: (data: Omit<ContractTemplate, 'id' | 'createdAt' | 'updatedAt'>): ContractTemplate => {
    const id = uuidv4();
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO contract_templates (id, name, template_type, description, content, clauses, required_categories, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      id,
      data.name,
      data.templateType,
      data.description || null,
      data.content || null,
      JSON.stringify(data.clauses || []),
      JSON.stringify(data.requiredClauseCategories || []),
      now,
      now
    );
    return templateDao.getById(id)!;
  },

  update: (id: string, data: Partial<Omit<ContractTemplate, 'id' | 'createdAt' | 'updatedAt'>>): void => {
    const fields: string[] = [];
    const params: any[] = [];

    if (data.name !== undefined) { fields.push('name = ?'); params.push(data.name); }
    if (data.templateType !== undefined) { fields.push('template_type = ?'); params.push(data.templateType); }
    if (data.description !== undefined) { fields.push('description = ?'); params.push(data.description); }
    if (data.content !== undefined) { fields.push('content = ?'); params.push(data.content); }
    if (data.clauses !== undefined) { fields.push('clauses = ?'); params.push(JSON.stringify(data.clauses)); }
    if (data.requiredClauseCategories !== undefined) {
      fields.push('required_categories = ?');
      params.push(JSON.stringify(data.requiredClauseCategories));
    }

    fields.push('updated_at = ?');
    params.push(new Date().toISOString());

    params.push(id);
    db.prepare(`UPDATE contract_templates SET ${fields.join(', ')} WHERE id = ?`).run(...params);
  },

  getById: (id: string): ContractTemplate | null => {
    const row = db.prepare('SELECT * FROM contract_templates WHERE id = ?').get(id) as any;
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      templateType: row.template_type as TemplateType,
      description: row.description || '',
      content: row.content || '',
      clauses: parseJsonOrNull(row.clauses) || [],
      requiredClauseCategories: parseJsonOrNull(row.required_categories) || [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  },

  list: (templateType?: TemplateType, keyword?: string): ContractTemplate[] => {
    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (templateType) {
      whereClause += ' AND template_type = ?';
      params.push(templateType);
    }
    if (keyword) {
      whereClause += ' AND name LIKE ?';
      params.push(`%${keyword}%`);
    }

    const rows = db.prepare(`
      SELECT * FROM contract_templates ${whereClause}
      ORDER BY updated_at DESC
    `).all(...params) as any[];

    return rows.map(row => ({
      id: row.id,
      name: row.name,
      templateType: row.template_type as TemplateType,
      description: row.description || '',
      content: row.content || '',
      clauses: parseJsonOrNull(row.clauses) || [],
      requiredClauseCategories: parseJsonOrNull(row.required_categories) || [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  },

  delete: (id: string): void => {
    db.prepare('DELETE FROM contract_templates WHERE id = ?').run(id);
  },
};

export const comparisonDao = {
  save: (data: ComparisonResult): ComparisonResult => {
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO comparison_results (
        id, contract_id, template_id, template_name,
        matched_clauses, missing_clauses, additional_clauses,
        different_clauses, consistency_score, overall_assessment, diffs
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      id,
      data.contractId,
      data.templateId,
      data.templateName,
      data.matchedClauses,
      data.missingClauses,
      data.additionalClauses,
      data.differentClauses,
      data.consistencyScore,
      data.overallAssessment,
      JSON.stringify(data.diffs)
    );
    return comparisonDao.getById(id)!;
  },

  getById: (id: string): ComparisonResult | null => {
    const row = db.prepare('SELECT * FROM comparison_results WHERE id = ?').get(id) as any;
    if (!row) return null;
    return {
      templateId: row.template_id,
      templateName: row.template_name,
      contractId: row.contract_id,
      matchedClauses: row.matched_clauses,
      missingClauses: row.missing_clauses,
      additionalClauses: row.additional_clauses,
      differentClauses: row.different_clauses,
      consistencyScore: row.consistency_score,
      overallAssessment: row.overall_assessment,
      diffs: parseJsonOrNull(row.diffs) || [],
    };
  },

  getByContractId: (contractId: string): ComparisonResult[] => {
    const rows = db.prepare(`
      SELECT * FROM comparison_results
      WHERE contract_id = ?
      ORDER BY created_at DESC
    `).all(contractId) as any[];

    return rows.map(row => ({
      templateId: row.template_id,
      templateName: row.template_name,
      contractId: row.contract_id,
      matchedClauses: row.matched_clauses,
      missingClauses: row.missing_clauses,
      additionalClauses: row.additional_clauses,
      differentClauses: row.different_clauses,
      consistencyScore: row.consistency_score,
      overallAssessment: row.overall_assessment,
      diffs: parseJsonOrNull(row.diffs) || [],
    }));
  },

  delete: (id: string): void => {
    db.prepare('DELETE FROM comparison_results WHERE id = ?').run(id);
  },
};
