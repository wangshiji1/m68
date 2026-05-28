import { randomUUID } from 'crypto';
import type {
  ExtractedClause,
  ComparisonResult,
  ComparisonDiff,
  ContractTemplate,
  ClauseCategory,
  DiffType,
  RiskLevel,
} from '../../shared/types';

interface ClauseKey {
  category: ClauseCategory;
  fieldName: string;
}

function normalizeValue(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[，,。；;：:""''()（）【】\[\]]/g, '')
    .replace(/的|之|和|与|及|或/g, '');
}

function calculateSimilarity(a: string, b: string): number {
  const normA = normalizeValue(a);
  const normB = normalizeValue(b);

  if (normA === normB) return 1.0;
  if (normA.includes(normB) || normB.includes(normA)) return 0.8;

  const wordsA = new Set(normA.split(/\s+/));
  const wordsB = new Set(normB.split(/\s+/));
  let common = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) common++;
  }
  const total = Math.max(wordsA.size, wordsB.size, 1);
  return common / total;
}

function getDiffSeverity(diffType: DiffType, category: ClauseCategory): RiskLevel {
  if (diffType === 'missing') {
    if (['party_a', 'party_b', 'amount', 'duration', 'liability'].includes(category)) {
      return 'high';
    }
    if (['confidentiality', 'force_majeure', 'dispute', 'warranty', 'ip'].includes(category)) {
      return 'medium';
    }
    return 'low';
  }
  if (diffType === 'different') {
    if (['amount', 'duration', 'liability'].includes(category)) {
      return 'medium';
    }
    return 'low';
  }
  if (diffType === 'added') {
    if (['liability', 'ip'].includes(category)) {
      return 'medium';
    }
    return 'low';
  }
  return 'low';
}

function getDiffDescription(
  diffType: DiffType,
  fieldName: string,
  templateValue?: string,
  contractValue?: string
): string {
  switch (diffType) {
    case 'missing':
      return `合同中缺少标准范本规定的「${fieldName}」条款`;
    case 'added':
      return `合同中新增了范本未包含的「${fieldName}」条款`;
    case 'modified':
      return `「${fieldName}」条款的表述与范本存在差异`;
    case 'different':
      return `「${fieldName}」的内容与范本不一致：范本为"${templateValue}"，合同为"${contractValue}"`;
    case 'consistent':
      return `「${fieldName}」的内容与范本一致`;
    default:
      return `「${fieldName}」条款存在差异`;
  }
}

function getKey(clause: ExtractedClause): string {
  return `${clause.category}:${clause.fieldName}`;
}

export function compareContractWithTemplate(
  contractId: string,
  contractClauses: ExtractedClause[],
  template: ContractTemplate
): ComparisonResult {
  const templateClauses = template.clauses || [];
  const diffs: ComparisonDiff[] = [];

  const templateMap = new Map<string, ExtractedClause>();
  const contractMap = new Map<string, ExtractedClause[]>();

  for (const tc of templateClauses) {
    const key = getKey(tc);
    const existing = templateMap.get(key);
    if (!existing || tc.confidence > existing.confidence) {
      templateMap.set(key, tc);
    }
  }

  for (const cc of contractClauses) {
    const key = getKey(cc);
    if (!contractMap.has(key)) {
      contractMap.set(key, []);
    }
    contractMap.get(key)!.push(cc);
  }

  const allKeys = new Set<string>([...templateMap.keys(), ...contractMap.keys()]);

  let matchedClauses = 0;
  let missingClauses = 0;
  let additionalClauses = 0;
  let differentClauses = 0;

  for (const key of allKeys) {
    const [category, fieldName] = key.split(':') as [ClauseCategory, string];
    const templateClause = templateMap.get(key);
    const contractClausesList = contractMap.get(key) || [];
    const contractClause = contractClausesList[0];

    if (templateClause && !contractClause) {
      missingClauses++;
      const severity = getDiffSeverity('missing', category);
      diffs.push({
        id: randomUUID(),
        clauseCategory: category,
        fieldName,
        diffType: 'missing',
        templateValue: templateClause.value,
        description: getDiffDescription('missing', fieldName, templateClause.value),
        severity,
      });
    } else if (!templateClause && contractClause) {
      additionalClauses++;
      const severity = getDiffSeverity('added', category);
      diffs.push({
        id: randomUUID(),
        clauseCategory: category,
        fieldName,
        diffType: 'added',
        contractValue: contractClause.value,
        description: getDiffDescription('added', fieldName, undefined, contractClause.value),
        severity,
      });
    } else if (templateClause && contractClause) {
      const similarity = calculateSimilarity(templateClause.value, contractClause.value);

      if (similarity >= 0.95) {
        matchedClauses++;
        diffs.push({
          id: randomUUID(),
          clauseCategory: category,
          fieldName,
          diffType: 'consistent',
          templateValue: templateClause.value,
          contractValue: contractClause.value,
          description: getDiffDescription(
            'consistent',
            fieldName,
            templateClause.value,
            contractClause.value
          ),
          severity: 'none',
        });
      } else {
        differentClauses++;
        const severity = getDiffSeverity('different', category);
        diffs.push({
          id: randomUUID(),
          clauseCategory: category,
          fieldName,
          diffType: 'different',
          templateValue: templateClause.value,
          contractValue: contractClause.value,
          description: getDiffDescription(
            'different',
            fieldName,
            templateClause.value,
            contractClause.value
          ),
          severity,
        });
      }
    }
  }

  const requiredCategories = template.requiredClauseCategories || [];
  for (const reqCat of requiredCategories) {
    const hasRequired = [...contractMap.keys()].some(
      k => k.startsWith(reqCat + ':')
    );
    if (!hasRequired && [...templateMap.keys()].some(k => k.startsWith(reqCat + ':'))) {
      const alreadyReported = diffs.some(
        d => d.clauseCategory === reqCat && d.diffType === 'missing'
      );
      if (!alreadyReported) {
        missingClauses++;
        diffs.push({
          id: randomUUID(),
          clauseCategory: reqCat,
          fieldName: (reqCat === 'party_a' ? '甲方信息' : reqCat === 'party_b' ? '乙方信息' : reqCat === 'amount' ? '合同金额' : reqCat === 'duration' ? '合同期限' : reqCat === 'liability' ? '违约责任' : reqCat) + '（必选）',
          diffType: 'missing',
          description: `合同缺少范本要求的必选类别「${reqCat === 'party_a' ? '甲方信息' : reqCat === 'party_b' ? '乙方信息' : reqCat === 'amount' ? '合同金额' : reqCat === 'duration' ? '合同期限' : reqCat === 'liability' ? '违约责任' : reqCat}」条款`,
          severity: 'high',
        });
      }
    }
  }

  const total = diffs.length;
  const consistencyScore = total > 0
    ? Math.round(matchedClauses / (matchedClauses + differentClauses + missingClauses) * 100) / 100
    : 1.0;

  const overallAssessment = generateOverallAssessment(
    matchedClauses,
    missingClauses,
    additionalClauses,
    differentClauses,
    consistencyScore,
    diffs
  );

  return {
    templateId: template.id,
    templateName: template.name,
    contractId,
    matchedClauses,
    missingClauses,
    additionalClauses,
    differentClauses,
    consistencyScore,
    diffs,
    overallAssessment,
  };
}

function generateOverallAssessment(
  matchedClauses: number,
  missingClauses: number,
  additionalClauses: number,
  differentClauses: number,
  consistencyScore: number,
  diffs: ComparisonDiff[]
): string {
  const highDiffs = diffs.filter(d => d.severity === 'high').length;
  const mediumDiffs = diffs.filter(d => d.severity === 'medium').length;

  const scorePct = Math.round(consistencyScore * 100);

  if (highDiffs > 3 || scorePct < 60) {
    return `本合同与标准范本一致性为${scorePct}%，存在${highDiffs}处高风险差异和${mediumDiffs}处中风险差异。核心条款缺失较多，建议对照范本逐条核对并补充完善。`;
  } else if (highDiffs > 0 || scorePct < 80) {
    return `本合同与标准范本一致性为${scorePct}%，存在${highDiffs}处高风险差异和${mediumDiffs}处中风险差异。建议重点关注高风险差异，与对方协商调整。`;
  } else if (differentClauses > 0 || additionalClauses > 0) {
    return `本合同与标准范本一致性为${scorePct}%，整体符合范本规范。存在${differentClauses}处内容差异和${additionalClauses}处新增条款，建议核实差异条款的必要性。`;
  } else {
    return `本合同与标准范本一致性为${scorePct}%，核心条款完全一致，符合范本规范要求。`;
  }
}

export function compareContractWithTemplateById(
  contractId: string,
  templateId: string,
  contractClauses: ExtractedClause[],
  templates: Map<string, ContractTemplate>
): ComparisonResult | null {
  const template = templates.get(templateId);
  if (!template) return null;
  return compareContractWithTemplate(contractId, contractClauses, template);
}
