export type ContractStatus = 'pending' | 'parsing' | 'analyzing' | 'completed' | 'failed';
export type RiskLevel = 'high' | 'medium' | 'low' | 'none';
export type FileType = 'pdf' | 'docx';
export type ClauseCategory = 'party_a' | 'party_b' | 'amount' | 'duration' | 'liability' | 'confidentiality' | 'force_majeure' | 'dispute' | 'warranty' | 'ip' | 'other';
export type RiskType = 'missing' | 'unequal' | 'vague' | 'illegal' | 'other';
export type TemplateType = 'sales' | 'purchase' | 'service' | 'lease' | 'cooperation' | 'nda' | 'other';
export type DiffType = 'missing' | 'added' | 'modified' | 'different' | 'consistent';
export type ValidationSeverity = 'error' | 'warning' | 'info';

export interface Contract {
  id: string;
  fileName: string;
  fileType: FileType;
  fileSize: number;
  uploadTime: string;
  status: ContractStatus;
  riskLevel: RiskLevel;
  reviewerNotes?: string;
}

export interface ContractSection {
  index: number;
  title: string;
  content: string;
  startIndex: number;
  endIndex: number;
}

export interface ExtractedClause {
  id: string;
  contractId: string;
  category: ClauseCategory;
  fieldName: string;
  value: string;
  confidence: number;
  pageNumber?: number;
  sectionTitle?: string;
  textStart?: number;
  textEnd?: number;
}

export interface RiskItem {
  id: string;
  contractId: string;
  riskType: RiskType;
  severity: RiskLevel;
  title: string;
  description: string;
  suggestion: string;
  relatedClause?: string;
  pageNumber?: number;
}

export interface AuditReport {
  id: string;
  contractId: string;
  generatedTime: string;
  summary: string;
  overallAssessment: string;
  extractedClauses: ExtractedClause[];
  risks: RiskItem[];
  reviewerNotes?: string;
}

export interface ContractContent {
  content: string;
  normalizedContent: string;
  pages: number;
  sections: ContractSection[];
}

export interface StatisticsSummary {
  todayCount: number;
  pendingCount: number;
  riskCount: number;
  avgDuration: number;
}

export interface PaginatedResponse<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const ClauseCategoryLabels: Record<ClauseCategory, string> = {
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

export const RiskTypeLabels: Record<RiskType, string> = {
  missing: '条款缺失',
  unequal: '权责不对等',
  vague: '表述模糊',
  illegal: '合规风险',
  other: '其他风险',
};

export const RiskLevelLabels: Record<RiskLevel, string> = {
  high: '高风险',
  medium: '中风险',
  low: '低风险',
  none: '无风险',
};

export const ContractStatusLabels: Record<ContractStatus, string> = {
  pending: '待处理',
  parsing: '解析中',
  analyzing: '分析中',
  completed: '已完成',
  failed: '处理失败',
};

export const ALL_CLAUSE_CATEGORIES: ClauseCategory[] = [
  'party_a', 'party_b', 'amount', 'duration', 'liability',
  'confidentiality', 'force_majeure', 'dispute', 'warranty', 'ip', 'other',
];

export interface ContractTemplate {
  id: string;
  name: string;
  templateType: TemplateType;
  description: string;
  content: string;
  clauses: ExtractedClause[];
  requiredClauseCategories: ClauseCategory[];
  createdAt: string;
  updatedAt: string;
}

export interface ComparisonDiff {
  id: string;
  clauseCategory: ClauseCategory;
  fieldName: string;
  diffType: DiffType;
  templateValue?: string;
  contractValue?: string;
  description: string;
  severity: RiskLevel;
}

export interface ComparisonResult {
  templateId: string;
  templateName: string;
  contractId: string;
  matchedClauses: number;
  missingClauses: number;
  additionalClauses: number;
  differentClauses: number;
  consistencyScore: number;
  diffs: ComparisonDiff[];
  overallAssessment: string;
}

export interface FormatValidationItem {
  id: string;
  fieldName: string;
  fieldValue: string;
  expectedFormat: string;
  actualFormat: string;
  severity: ValidationSeverity;
  message: string;
  suggestion: string;
  category: 'amount' | 'date' | 'other';
  position?: {
    pageNumber?: number;
    sectionTitle?: string;
  };
}

export interface FormatValidationResult {
  total: number;
  errors: number;
  warnings: number;
  infos: number;
  items: FormatValidationItem[];
}

export const TemplateTypeLabels: Record<TemplateType, string> = {
  sales: '销售合同',
  purchase: '采购合同',
  service: '服务合同',
  lease: '租赁合同',
  cooperation: '合作协议',
  nda: '保密协议',
  other: '其他',
};

export const DiffTypeLabels: Record<DiffType, string> = {
  missing: '合同缺失',
  added: '合同新增',
  modified: '内容修改',
  different: '内容不一致',
  consistent: '完全一致',
};

export const ValidationSeverityLabels: Record<ValidationSeverity, string> = {
  error: '格式错误',
  warning: '格式警告',
  info: '格式提示',
};

export const ALL_TEMPLATE_TYPES: TemplateType[] = [
  'sales', 'purchase', 'service', 'lease', 'cooperation', 'nda', 'other',
];

