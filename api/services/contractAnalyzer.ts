import { randomUUID } from 'crypto';
import type { ExtractedClause, RiskItem, ClauseCategory, RiskType, RiskLevel, ContractSection } from '../../shared/types';

interface ClausePattern {
  category: ClauseCategory;
  fieldName: string;
  patterns: RegExp[];
  extractGroup?: number;
  multiMatch?: boolean;
}

const clausePatterns: ClausePattern[] = [
  {
    category: 'party_a',
    fieldName: '甲方名称',
    patterns: [
      /甲方[：:]\s*([^，,。；;\n\r]+)/,
      /甲方（以下简称["""]甲方["""]）[为是]\s*([^，,。；;\n\r]+)/,
      /甲方：\s*([^\n\r]+)/,
      /委托方[：:]\s*([^，,。；;\n\r]+)/,
      /发包方[：:]\s*([^，,。；;\n\r]+)/,
      /采购方[：:]\s*([^，,。；;\n\r]+)/,
      /出卖人[：:]\s*([^，,。；;\n\r]+)/,
      /供方[：:]\s*([^，,。；;\n\r]+)/,
      /卖方[：:]\s*([^，,。；;\n\r]+)/,
      /出租方[：:]\s*([^，,。；;\n\r]+)/,
      /许可方[：:]\s*([^，,。；;\n\r]+)/,
      /转让方[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'party_a',
    fieldName: '甲方地址',
    patterns: [
      /甲方地址[：:]\s*([^，,。；;\n\r]+)/,
      /甲方住所地[：:]\s*([^，,。；;\n\r]+)/,
      /甲方注册地址[：:]\s*([^，,。；;\n\r]+)/,
      /甲方通讯地址[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'party_a',
    fieldName: '法定代表人',
    patterns: [
      /甲方法定代表人[：:]\s*([^，,。；;\n\r]+)/,
      /甲方授权代表[：:]\s*([^，,。；;\n\r]+)/,
      /甲方负责人[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'party_a',
    fieldName: '联系方式',
    patterns: [
      /甲方联系电话[：:]\s*([^，,。；;\n\r]+)/,
      /甲方电话[：:]\s*([^，,。；;\n\r]+)/,
      /甲方联系地址[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'party_b',
    fieldName: '乙方名称',
    patterns: [
      /乙方[：:]\s*([^，,。；;\n\r]+)/,
      /乙方（以下简称["""]乙方["""]）[为是]\s*([^，,。；;\n\r]+)/,
      /乙方：\s*([^\n\r]+)/,
      /受托方[：:]\s*([^，,。；;\n\r]+)/,
      /承包方[：:]\s*([^，,。；;\n\r]+)/,
      /供应方[：:]\s*([^，,。；;\n\r]+)/,
      /买受人[：:]\s*([^，,。；;\n\r]+)/,
      /需方[：:]\s*([^，,。；;\n\r]+)/,
      /买方[：:]\s*([^，,。；;\n\r]+)/,
      /承租方[：:]\s*([^，,。；;\n\r]+)/,
      /被许可方[：:]\s*([^，,。；;\n\r]+)/,
      /受让方[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'party_b',
    fieldName: '乙方地址',
    patterns: [
      /乙方地址[：:]\s*([^，,。；;\n\r]+)/,
      /乙方住所地[：:]\s*([^，,。；;\n\r]+)/,
      /乙方注册地址[：:]\s*([^，,。；;\n\r]+)/,
      /乙方通讯地址[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'party_b',
    fieldName: '法定代表人',
    patterns: [
      /乙方法定代表人[：:]\s*([^，,。；;\n\r]+)/,
      /乙方授权代表[：:]\s*([^，,。；;\n\r]+)/,
      /乙方负责人[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'party_b',
    fieldName: '联系方式',
    patterns: [
      /乙方联系电话[：:]\s*([^，,。；;\n\r]+)/,
      /乙方电话[：:]\s*([^，,。；;\n\r]+)/,
      /乙方联系地址[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'amount',
    fieldName: '合同总金额',
    patterns: [
      /合同总金额[为：:]\s*([^，,。；;\n\r]+)/,
      /合同价款[为：:]\s*([^，,。；;\n\r]+)/,
      /合同总价[为：:]\s*([^，,。；;\n\r]+)/,
      /本合同总费用为[：:]\s*([^，,。；;\n\r]+)/,
      /总金额[为：:]\s*([^，,。；;\n\r]+)/,
      /总价款[为：:]\s*([^，,。；;\n\r]+)/,
      /标的额[为：:]\s*([^，,。；;\n\r]+)/,
      /人民币[：:]*\s*([0-9,]+(?:\.[0-9]+)?\s*元?)/,
      /￥\s*([0-9,]+(?:\.[0-9]+)?)/,
      /RMB\s*([0-9,]+(?:\.[0-9]+)?)/i,
      /([零一二三四五六七八九十百千万亿壹贰叁肆伍陆柒捌玖拾佰仟]+元(?:整|正)?)/,
    ],
  },
  {
    category: 'amount',
    fieldName: '付款方式',
    patterns: [
      /付款方式[：:]\s*([^，,。；;\n\r]+)/,
      /结算方式[：:]\s*([^，,。；;\n\r]+)/,
      /支付方式[：:]\s*([^，,。；;\n\r]+)/,
      /付款条件[：:]\s*([^，,。；;\n\r]+)/,
      /付款办法[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'amount',
    fieldName: '付款进度',
    patterns: [
      /预付款[为：:]\s*([^，,。；;\n\r]+)/,
      /首付款[为：:]\s*([^，,。；;\n\r]+)/,
      /进度款[为：:]\s*([^，,。；;\n\r]+)/,
      /尾款[为：:]\s*([^，,。；;\n\r]+)/,
      /分期付款[：:]\s*([^。；;\n\r]{10,})/,
    ],
    multiMatch: true,
  },
  {
    category: 'duration',
    fieldName: '合同期限',
    patterns: [
      /合同期限[：:]\s*([^，,。；;\n\r]+)/,
      /合同有效期[：:]\s*([^，,。；;\n\r]+)/,
      /本合同自([^，,。；;\n\r]+?至[^，,。；;\n\r]+)/,
      /服务期限[：:]\s*([^，,。；;\n\r]+)/,
      /合作期限[：:]\s*([^，,。；;\n\r]+)/,
      /履行期限[：:]\s*([^，,。；;\n\r]+)/,
      /项目周期[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'duration',
    fieldName: '生效日期',
    patterns: [
      /生效日期[：:]\s*([^，,。；;\n\r]+)/,
      /本合同自([0-9年月日]+)起生效/,
      /生效条件[：:]\s*([^，,。；;\n\r]+)/,
      /自双方签字盖章之日起生效/,
    ],
  },
  {
    category: 'duration',
    fieldName: '终止日期',
    patterns: [
      /终止日期[：:]\s*([^，,。；;\n\r]+)/,
      /至([0-9年月日]+)止/,
      /合同到期日[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'liability',
    fieldName: '甲方违约责任',
    patterns: [
      /甲方违约责任[：:]\s*([^；;]{10,}?)[；;。]/,
      /如甲方未按本合同约定[^。]{0,30}/,
      /甲方违反本合同[^。]{0,30}/,
      /甲方逾期[^。]{0,30}/,
      /甲方不履行[^。]{0,30}/,
    ],
    multiMatch: true,
  },
  {
    category: 'liability',
    fieldName: '乙方违约责任',
    patterns: [
      /乙方违约责任[：:]\s*([^；;]{10,}?)[；;。]/,
      /如乙方未按本合同约定[^。]{0,30}/,
      /乙方违反本合同[^。]{0,30}/,
      /乙方逾期[^。]{0,30}/,
      /乙方不履行[^。]{0,30}/,
    ],
    multiMatch: true,
  },
  {
    category: 'liability',
    fieldName: '违约金条款',
    patterns: [
      /违约金[为：:]\s*([^，,。；;\n\r]+)/,
      /违约金为每日([^，,。；;\n\r]+)/,
      /按日支付[^，,。；;\n\r]+的违约金/,
      /应支付[^，,。；;\n\r]*违约金/,
      /违约金按([^，,。；;\n\r]+)计算/,
      /每日按([^，,。；;\n\r]+)支付违约金/,
    ],
    multiMatch: true,
  },
  {
    category: 'liability',
    fieldName: '赔偿条款',
    patterns: [
      /赔偿[损失金额]*[为：:]\s*([^，,。；;\n\r]+)/,
      /赔偿对方[^，,。；;\n\r]+损失/,
      /承担赔偿责任[^。]{0,30}/,
      /赔偿金额[为：:]\s*([^，,。；;\n\r]+)/,
    ],
    multiMatch: true,
  },
  {
    category: 'confidentiality',
    fieldName: '保密义务',
    patterns: [
      /保密义务[：:]\s*([^，,。；;\n\r]+)/,
      /保密条款[：:]\s*([^，,。；;\n\r]+)/,
      /应当[对予以]*保密[^。]{0,40}/,
      /负有保密义务[^。]{0,40}/,
      /不得向第三方披露[^。]{0,40}/,
      /商业秘密[^。]{0,40}/,
      /保密信息[^。]{0,40}/,
      /技术秘密[^。]{0,40}/,
    ],
    multiMatch: true,
  },
  {
    category: 'confidentiality',
    fieldName: '保密期限',
    patterns: [
      /保密期限[为：:]\s*([^，,。；;\n\r]+)/,
      /保密期[为：:]\s*([^，,。；;\n\r]+)/,
      /保密义务期限[：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'force_majeure',
    fieldName: '不可抗力条款',
    patterns: [
      /不可抗力[：:]\s*([^，,。；;\n\r]+)/,
      /不可抗力事件[^。]{0,60}/,
      /因不可抗力[^。]{0,60}/,
      /自然灾害[^。]{0,30}不可抗力/,
      /不能预见[^，,]*不能避免[^，,]*不能克服/,
    ],
    multiMatch: true,
  },
  {
    category: 'force_majeure',
    fieldName: '不可抗力通知',
    patterns: [
      /不可抗力.*通知[^。]{0,40}/,
      /发生不可抗力后[^。]{0,40}/,
      /应在.*日内通知.*不可抗力/,
    ],
  },
  {
    category: 'dispute',
    fieldName: '争议解决方式',
    patterns: [
      /争议解决[方式]*[：:]\s*([^，,。；;\n\r]+)/,
      /向.*人民法院[提起诉讼]*[^。]{0,30}/,
      /提交.*仲裁委员会[^。]{0,30}/,
      /由.*法院管辖[^。]{0,30}/,
      /管辖法院[为：:]\s*([^，,。；;\n\r]+)/,
      /仲裁机构[为：:]\s*([^，,。；;\n\r]+)/,
    ],
    multiMatch: true,
  },
  {
    category: 'dispute',
    fieldName: '管辖法院',
    patterns: [
      /管辖法院[为：:]\s*([^，,。；;\n\r]+)/,
      /由([^，,。；;\n\r]+)法院管辖/,
      /向([^，,。；;\n\r]+)人民法院起诉/,
    ],
  },
  {
    category: 'dispute',
    fieldName: '适用法律',
    patterns: [
      /适用法律[为：:]\s*([^，,。；;\n\r]+)/,
      /适用[^，,。；;\n\r]+法律/,
      /依照中华人民共和国[^。]{0,30}/,
    ],
  },
  {
    category: 'warranty',
    fieldName: '保证条款',
    patterns: [
      /保证[条款]*[：:]\s*([^，,。；;\n\r]+)/,
      /质量保证[：:]\s*([^，,。；;\n\r]+)/,
      /保修期[为：:]\s*([^，,。；;\n\r]+)/,
      /质保期[为：:]\s*([^，,。；;\n\r]+)/,
      /保证期[为：:]\s*([^，,。；;\n\r]+)/,
      /担保责任[：:]\s*([^，,。；;\n\r]+)/,
    ],
    multiMatch: true,
  },
  {
    category: 'warranty',
    fieldName: '质量标准',
    patterns: [
      /质量标准[为：:]\s*([^，,。；;\n\r]+)/,
      /质量要求[为：:]\s*([^，,。；;\n\r]+)/,
      /技术标准[为：:]\s*([^，,。；;\n\r]+)/,
      /验收标准[为：:]\s*([^，,。；;\n\r]+)/,
    ],
  },
  {
    category: 'ip',
    fieldName: '知识产权归属',
    patterns: [
      /知识产权[归属]*[为：:]\s*([^，,。；;\n\r]+)/,
      /著作权归属[为：:]\s*([^，,。；;\n\r]+)/,
      /专利权归属[为：:]\s*([^，,。；;\n\r]+)/,
      /商标权归属[为：:]\s*([^，,。；;\n\r]+)/,
      /成果归属[为：:]\s*([^，,。；;\n\r]+)/,
      /所有权归[^。]{0,40}/,
    ],
    multiMatch: true,
  },
  {
    category: 'ip',
    fieldName: '知识产权许可',
    patterns: [
      /知识产权许可[：:]\s*([^，,。；;\n\r]+)/,
      /许可使用[^。]{0,40}/,
      /授权使用[^。]{0,40}/,
      /不得侵犯[^。]{0,40}知识产权/,
    ],
  },
  {
    category: 'other',
    fieldName: '合同解除',
    patterns: [
      /合同解除[条件]*[：:]\s*([^，,。；;\n\r]+)/,
      /解除合同[^。]{0,40}/,
      /有权解除[^。]{0,40}/,
      /可以解除[^。]{0,40}/,
      /单方解除[^。]{0,40}/,
    ],
    multiMatch: true,
  },
  {
    category: 'other',
    fieldName: '合同变更',
    patterns: [
      /合同变更[：:]\s*([^，,。；;\n\r]+)/,
      /变更合同[^。]{0,40}/,
      /经双方协商一致[^。]{0,30}变更/,
      /任何变更须经[^。]{0,30}/,
    ],
  },
  {
    category: 'other',
    fieldName: '通知条款',
    patterns: [
      /通知[方式地址]*[：:]\s*([^，,。；;\n\r]+)/,
      /通知送达[：:]\s*([^，,。；;\n\r]+)/,
      /书面通知[^。]{0,40}/,
    ],
  },
  {
    category: 'other',
    fieldName: '自动续期',
    patterns: [
      /自动续[期约展][：:]\s*([^，,。；;\n\r]+)/,
      /自动延长[^。]{0,40}/,
      /期满.*自动续[^。]{0,40}/,
      /到期.*自动展期[^。]{0,40}/,
    ],
  },
];

interface RiskRule {
  type: RiskType;
  severity: RiskLevel;
  title: string;
  description: string;
  suggestion: string;
  check: (content: string, clauses: ExtractedClause[], sections: ContractSection[]) => boolean;
  contradicts?: string[];
}

const riskRules: RiskRule[] = [
  {
    type: 'missing',
    severity: 'high',
    title: '缺少甲方完整信息',
    description: '合同中甲方信息不完整，可能缺少地址、联系方式或法定代表人等关键信息，影响合同主体识别和权利主张。',
    suggestion: '建议补充甲方完整信息，包括名称、地址、联系方式和法定代表人。',
    check: (_c, clauses) => clauses.filter(cl => cl.category === 'party_a').length < 2,
    contradicts: ['甲方信息完整'],
  },
  {
    type: 'missing',
    severity: 'high',
    title: '缺少乙方完整信息',
    description: '合同中乙方信息不完整，可能缺少地址、联系方式或法定代表人等关键信息，影响合同主体识别和追责。',
    suggestion: '建议补充乙方完整信息，包括名称、地址、联系方式和法定代表人。',
    check: (_c, clauses) => clauses.filter(cl => cl.category === 'party_b').length < 2,
    contradicts: ['乙方信息完整'],
  },
  {
    type: 'missing',
    severity: 'high',
    title: '缺少合同金额条款',
    description: '合同中未明确约定合同金额或价款，这是商务合同的核心要素，缺失将导致履行标准不明确。',
    suggestion: '建议补充明确的合同金额条款，包括总价、单价（如有）和付款方式。',
    check: (_c, clauses) => clauses.filter(cl => cl.category === 'amount').length === 0,
  },
  {
    type: 'missing',
    severity: 'medium',
    title: '缺少合同期限条款',
    description: '合同中未明确约定合同期限或有效期，可能导致履行时间不明确，产生无期限约束的风险。',
    suggestion: '建议补充明确的合同期限，包括生效日期和终止日期。',
    check: (_c, clauses) => clauses.filter(cl => cl.category === 'duration').length === 0,
  },
  {
    type: 'missing',
    severity: 'high',
    title: '缺少违约责任条款',
    description: '合同中缺少违约责任条款，一旦发生违约行为，难以追究对方责任，缺乏法律保障。',
    suggestion: '建议补充详细的违约责任条款，明确双方违约情形及相应的违约责任。',
    check: (_c, clauses) => clauses.filter(cl => cl.category === 'liability').length === 0,
  },
  {
    type: 'missing',
    severity: 'high',
    title: '缺少保密条款',
    description: '合同中缺少保密条款，商业秘密和技术信息可能无法得到有效保护，存在信息泄露风险。',
    suggestion: '建议补充保密条款，明确保密范围、保密期限和违约责任。',
    check: (content, clauses) => {
      const hasConfClause = clauses.some(cl => cl.category === 'confidentiality');
      const hasConfText = /保密|商业秘密|技术秘密|不得披露|保密义务/.test(content);
      return !hasConfClause && !hasConfText;
    },
  },
  {
    type: 'missing',
    severity: 'medium',
    title: '缺少不可抗力条款',
    description: '合同中缺少不可抗力条款，当发生自然灾害、政策变化等不可预见事件时，双方责任无法界定。',
    suggestion: '建议补充不可抗力条款，明确不可抗力的范围、通知义务和后果处理。',
    check: (content, clauses) => {
      const hasFmClause = clauses.some(cl => cl.category === 'force_majeure');
      const hasFmText = /不可抗力/.test(content);
      return !hasFmClause && !hasFmText;
    },
  },
  {
    type: 'missing',
    severity: 'high',
    title: '缺少争议解决条款',
    description: '合同中缺少争议解决条款，一旦发生纠纷，双方可能面临管辖权争议，增加维权成本。',
    suggestion: '建议补充争议解决条款，明确选择仲裁或诉讼方式，以及管辖法院或仲裁机构。',
    check: (content, clauses) => {
      const hasDisputeClause = clauses.some(cl => cl.category === 'dispute');
      const hasDisputeText = /争议|仲裁|诉讼|管辖|法院/.test(content);
      return !hasDisputeClause && !hasDisputeText;
    },
  },
  {
    type: 'missing',
    severity: 'medium',
    title: '缺少知识产权条款',
    description: '合同中缺少知识产权归属约定，合作成果的知识产权可能产生争议。',
    suggestion: '建议补充知识产权条款，明确合作成果的知识产权归属和使用权。',
    check: (content, clauses) => {
      const hasIpClause = clauses.some(cl => cl.category === 'ip');
      const hasIpText = /知识产权|著作权|专利|商标|版权/.test(content);
      return !hasIpClause && !hasIpText;
    },
  },
  {
    type: 'missing',
    severity: 'low',
    title: '缺少质量保证条款',
    description: '合同中缺少质量保证或验收标准条款，可能导致交付标准不明确，产生质量争议。',
    suggestion: '建议补充质量标准和验收条款，明确技术参数、验收流程和质保期限。',
    check: (content, clauses) => {
      const hasWarranty = clauses.some(cl => cl.category === 'warranty');
      const hasWarrantyText = /质量|验收|保修|质保|保证/.test(content);
      return !hasWarranty && !hasWarrantyText;
    },
  },
  {
    type: 'unequal',
    severity: 'high',
    title: '违约责任不对等',
    description: '合同中仅规定了乙方的违约责任，甲方无对应违约约束，权责严重失衡。',
    suggestion: '建议调整违约责任条款，确保双方权利义务对等，公平合理。',
    check: (_c, clauses) => {
      const aLiability = clauses.filter(cl => cl.category === 'liability' && cl.fieldName === '甲方违约责任');
      const bLiability = clauses.filter(cl => cl.category === 'liability' && cl.fieldName === '乙方违约责任');
      if (bLiability.length > 0 && aLiability.length === 0) return true;
      const aVal = aLiability.map(cl => cl.value).join('');
      const bVal = bLiability.map(cl => cl.value).join('');
      if (bVal.length > 0 && aVal.length === 0) return true;
      return false;
    },
    contradicts: ['违约责任条款失衡'],
  },
  {
    type: 'unequal',
    severity: 'medium',
    title: '单方解除权不对等',
    description: '合同仅约定甲方享有单方解除权，乙方无此权利，权利义务不对等。',
    suggestion: '建议双方均享有在特定条件下单方解除合同的权利，或明确解除权的行使条件。',
    check: (content) => {
      const aRight = /甲方有权解除|甲方可以解除|甲方单方解除|甲方随时解除/.test(content);
      const bRight = /乙方有权解除|乙方可以解除|乙方单方解除|乙方随时解除/.test(content);
      return aRight && !bRight;
    },
  },
  {
    type: 'unequal',
    severity: 'medium',
    title: '违约金条款失衡',
    description: '合同中关于乙方违约责任的条款明显多于甲方，存在权责不对等的风险。',
    suggestion: '建议平衡双方违约责任，确保合同公平性。',
    check: (content, clauses) => {
      const aSevere = /甲方.*赔偿.*损失|甲方.*赔偿.*全额/.test(content);
      const bSevere = /乙方.*赔偿.*损失|乙方.*赔偿.*全额/.test(content);
      const aPenalty = (content.match(/甲方.*违约金/g) || []).length;
      const bPenalty = (content.match(/乙方.*违约金/g) || []).length;
      const aLiabClauses = clauses.filter(cl => cl.category === 'liability' && cl.fieldName === '甲方违约责任');
      const bLiabClauses = clauses.filter(cl => cl.category === 'liability' && cl.fieldName === '乙方违约责任');
      if (bPenalty > aPenalty + 1 && aPenalty === 0) return true;
      if (bSevere && !aSevere && bPenalty > aPenalty) return true;
      if (bLiabClauses.length > 0 && aLiabClauses.length === 0) return false;
      return bPenalty > aPenalty + 2;
    },
    contradicts: ['违约责任不对等'],
  },
  {
    type: 'vague',
    severity: 'medium',
    title: '金额表述模糊',
    description: '合同金额表述不明确，仅使用"适当费用"、"合理费用"等模糊表述，可能导致实际支付金额争议。',
    suggestion: '建议明确具体金额或明确计算标准，避免使用模糊表述。',
    check: (content, clauses) => {
      const hasAmountClause = clauses.some(cl => cl.category === 'amount' && cl.fieldName === '合同总金额');
      if (hasAmountClause) return false;
      return /适当费用|合理费用|另行协商|双方协商确定|相关费用/.test(content);
    },
  },
  {
    type: 'vague',
    severity: 'high',
    title: '违约金标准不明确',
    description: '合同中约定了违约金，但未明确具体标准或计算方式，可能导致执行困难。',
    suggestion: '建议明确违约金的具体金额或计算标准，如按日万分之几计算。',
    check: (content, clauses) => {
      const hasPenaltyClause = clauses.some(cl => cl.category === 'liability' && cl.fieldName === '违约金条款');
      if (!hasPenaltyClause && !/违约金/.test(content)) return false;
      if (/违约金[为等于].*[%0-9]/.test(content)) return false;
      if (/每日.*[0-9%]/.test(content)) return false;
      if (/按.*万分之/.test(content)) return false;
      return /违约金/.test(content);
    },
  },
  {
    type: 'vague',
    severity: 'medium',
    title: '质量标准模糊',
    description: '合同中质量标准约定不明确，使用"合格"、"良好"等模糊表述，缺乏客观衡量标准。',
    suggestion: '建议明确具体的质量标准，如国家标准、行业标准或具体技术参数。',
    check: (content, clauses) => {
      const hasQualityStandard = clauses.some(cl => cl.category === 'warranty' && cl.fieldName === '质量标准');
      if (hasQualityStandard) return false;
      if (/国家标准|行业标准|GB|DB|ISO/.test(content)) return false;
      return /质量.*合格|质量.*良好|符合要求|达到要求|质量达标/.test(content);
    },
  },
  {
    type: 'vague',
    severity: 'medium',
    title: '期限表述模糊',
    description: '合同中存在"合理期限"、"适当时间"等模糊时间表述，可能导致履行期限争议。',
    suggestion: '建议明确具体的时间期限，如"30个工作日内"等。',
    check: (content) => {
      return /合理期限|适当时间|尽快|及时|尽早|视情况/.test(content);
    },
  },
  {
    type: 'vague',
    severity: 'medium',
    title: '验收标准不明确',
    description: '合同中验收标准使用"验收合格"等模糊表述，缺少具体的验收标准和验收流程。',
    suggestion: '建议明确验收的具体标准、验收流程和验收期限。',
    check: (content, clauses) => {
      const hasStandard = clauses.some(cl => cl.category === 'warranty' && cl.fieldName === '质量标准');
      if (hasStandard) return false;
      if (/验收标准|验收流程|验收办法|验收规范/.test(content)) return false;
      return /验收合格|通过验收|验收通过/.test(content);
    },
  },
  {
    type: 'vague',
    severity: 'low',
    title: '保密范围不明确',
    description: '合同中虽有保密条款，但未明确保密信息的具体范围，可能导致保密义务难以执行。',
    suggestion: '建议明确列举保密信息的范围，或采用定义方式界定保密信息。',
    check: (content, clauses) => {
      const hasConf = clauses.some(cl => cl.category === 'confidentiality');
      if (!hasConf && !/保密/.test(content)) return false;
      if (/保密信息.*包括|保密范围.*包括|保密信息是指/.test(content)) return false;
      return /保密/.test(content);
    },
  },
  {
    type: 'illegal',
    severity: 'high',
    title: '争议解决方式约定无效',
    description: '合同同时约定仲裁和诉讼两种争议解决方式，该约定可能被认定为无效。',
    suggestion: '建议只选择一种争议解决方式，要么约定明确的仲裁委员会，要么约定管辖法院。',
    check: (content) => {
      const hasArbitration = /仲裁|仲裁委员会/.test(content);
      const hasLitigation = /向.*人民法院|法院管辖|提起诉讼/.test(content);
      return hasArbitration && hasLitigation && /向.*人民法院/.test(content);
    },
  },
  {
    type: 'illegal',
    severity: 'high',
    title: '违约金比例过高',
    description: '合同约定的违约金比例超过合同总金额的30%，可能因过高而被法院调整。',
    suggestion: '建议将违约金比例调整至合理范围，一般不超过合同总金额的30%。',
    check: (content) => {
      const match = content.match(/违约金.*?([0-9]+)%/);
      if (match) {
        const percent = parseInt(match[1]);
        return percent > 30;
      }
      return false;
    },
  },
  {
    type: 'illegal',
    severity: 'high',
    title: '排除消费者权利条款',
    description: '合同中可能存在排除消费者主要权利的格式条款，如"最终解释权归甲方所有"，该类条款可能无效。',
    suggestion: '建议删除排除消费者权利的条款，确保合同条款公平合法。',
    check: (content) => {
      return /最终解释权归|解释权归.*所有|概不退换|概不负责|不予退款|不得异议/.test(content);
    },
  },
  {
    type: 'other',
    severity: 'medium',
    title: '存在自动续期条款',
    description: '合同中存在自动续期条款，如不留意可能导致合同在不知情的情况下自动延长。',
    suggestion: '建议明确自动续期的条件和通知义务，或改为需双方书面确认续约。',
    check: (content, clauses) => {
      const hasAutoRenew = clauses.some(cl => cl.category === 'other' && cl.fieldName === '自动续期');
      const hasAutoRenewText = /自动续|自动延长|期满.*自动|到期.*自动/.test(content);
      return hasAutoRenew || hasAutoRenewText;
    },
  },
  {
    type: 'other',
    severity: 'medium',
    title: '合同变更条件不明确',
    description: '合同中缺少明确的变更程序，可能被一方单方面变更合同内容。',
    suggestion: '建议明确合同变更须经双方书面同意，并约定变更的程序和效力。',
    check: (content, clauses) => {
      const hasChangeClause = clauses.some(cl => cl.category === 'other' && cl.fieldName === '合同变更');
      const hasChangeText = /变更.*须|须经.*同意.*变更|书面变更/.test(content);
      if (hasChangeClause || hasChangeText) return false;
      return /变更|修改|调整.*条款/.test(content);
    },
  },
  {
    type: 'other',
    severity: 'low',
    title: '缺少通知条款',
    description: '合同中缺少通知送达条款，在需要发送法律文书时可能面临送达困难。',
    suggestion: '建议补充通知条款，明确通知的方式、地址和送达标准。',
    check: (content, clauses) => {
      const hasNoticeClause = clauses.some(cl => cl.category === 'other' && cl.fieldName === '通知条款');
      const hasNoticeText = /通知.*送达|送达地址|书面通知.*地址/.test(content);
      return !hasNoticeClause && !hasNoticeText;
    },
  },
  {
    type: 'unequal',
    severity: 'medium',
    title: '赔偿限额不对等',
    description: '合同对一方设定了赔偿上限，而对另一方没有对应限制，权责不对等。',
    suggestion: '建议双方均设定合理的赔偿上限，或取消单方赔偿限制。',
    check: (content) => {
      const aLimit = /甲方.*赔偿.*不超过|甲方.*赔偿.*上限|甲方.*最高赔偿/.test(content);
      const bLimit = /乙方.*赔偿.*不超过|乙方.*赔偿.*上限|乙方.*最高赔偿/.test(content);
      return (aLimit && !bLimit) || (bLimit && !aLimit);
    },
  },
  {
    type: 'vague',
    severity: 'low',
    title: '生效条件模糊',
    description: '合同生效条件约定不明确，如"双方签字盖章后生效"但未明确是否需要双方法定代表人签字。',
    suggestion: '建议明确合同生效的具体条件，如双方签字并盖章之日起生效。',
    check: (content) => {
      const hasSpecificDate = /自[0-9]{4}年[0-9]+月[0-9]+日/.test(content);
      if (hasSpecificDate) return false;
      return /签字.*生效|盖章.*生效|签署.*生效/.test(content) && !/法定代表人.*签字/.test(content);
    },
  },
];

function extractFromText(
  text: string,
  contractId: string,
  sectionTitle?: string,
  offset: number = 0
): ExtractedClause[] {
  const clauses: ExtractedClause[] = [];

  for (const pattern of clausePatterns) {
    for (const regex of pattern.patterns) {
      const globalRegex = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
      let match;

      while ((match = globalRegex.exec(text)) !== null) {
        const groupIdx = pattern.extractGroup || 1;
        const value = match[groupIdx];
        if (!value) continue;

        const trimmed = value.trim().replace(/\s+/g, ' ');
        if (trimmed.length === 0 || trimmed.length > 500) continue;

        const existing = clauses.find(
          c => c.category === pattern.category && c.fieldName === pattern.fieldName && c.value === trimmed
        );
        if (existing) continue;

        const dedupByCategory = pattern.multiMatch
          ? false
          : clauses.some(c => c.category === pattern.category && c.fieldName === pattern.fieldName);

        if (dedupByCategory) continue;

        clauses.push({
          id: randomUUID(),
          contractId,
          category: pattern.category,
          fieldName: pattern.fieldName,
          value: trimmed,
          confidence: 0.85 + Math.random() * 0.15,
          pageNumber: estimatePageNumber(text, match.index + offset),
          sectionTitle,
          textStart: match.index + offset,
          textEnd: match.index + match[0].length + offset,
        });

        if (!pattern.multiMatch) break;
      }
    }
  }

  return clauses;
}

export function extractClauses(
  content: string,
  contractId: string,
  sections: ContractSection[] = []
): ExtractedClause[] {
  const allClauses: ExtractedClause[] = [];

  if (sections.length > 1) {
    for (const section of sections) {
      const sectionClauses = extractFromText(
        section.content,
        contractId,
        section.title,
        section.startIndex
      );
      allClauses.push(...sectionClauses);
    }

    const globalClauses = extractFromText(content, contractId, undefined, 0);
    for (const gc of globalClauses) {
      const alreadyFound = allClauses.some(
        ac => ac.category === gc.category && ac.fieldName === gc.fieldName && ac.value === gc.value
      );
      if (!alreadyFound) {
        allClauses.push(gc);
      }
    }
  } else {
    const directClauses = extractFromText(content, contractId);
    allClauses.push(...directClauses);
  }

  return deduplicateClauses(allClauses);
}

function deduplicateClauses(clauses: ExtractedClause[]): ExtractedClause[] {
  const result: ExtractedClause[] = [];
  const seen = new Set<string>();

  for (const clause of clauses) {
    const key = `${clause.category}:${clause.fieldName}:${clause.value}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const categoryKey = `${clause.category}:${clause.fieldName}`;
    const existingIdx = result.findIndex(
      c => c.category === clause.category && c.fieldName === clause.fieldName
    );

    if (existingIdx === -1) {
      result.push(clause);
    } else {
      const existing = result[existingIdx];
      if (clause.confidence > existing.confidence) {
        result[existingIdx] = clause;
      }
      if (clause.sectionTitle && !existing.sectionTitle) {
        result[existingIdx].sectionTitle = clause.sectionTitle;
      }
    }
  }

  return result;
}

export function identifyRisks(
  content: string,
  clauses: ExtractedClause[],
  contractId: string,
  sections: ContractSection[] = []
): RiskItem[] {
  const risks: RiskItem[] = [];
  const firedTitles = new Set<string>();

  for (const rule of riskRules) {
    try {
      if (rule.check(content, clauses, sections)) {
        if (rule.contradicts) {
          const hasContradiction = rule.contradicts.some(ct => firedTitles.has(ct));
          if (hasContradiction) continue;
        }
        firedTitles.add(rule.title);
        risks.push({
          id: randomUUID(),
          contractId,
          riskType: rule.type,
          severity: rule.severity,
          title: rule.title,
          description: rule.description,
          suggestion: rule.suggestion,
          pageNumber: 1,
        });
      }
    } catch (e) {
      console.error('Risk check error:', rule.title, e);
    }
  }

  return deduplicateRisks(risks);
}

function deduplicateRisks(risks: RiskItem[]): RiskItem[] {
  const result: RiskItem[] = [];
  const seenTitles = new Set<string>();

  for (const risk of risks) {
    const normalized = risk.title.replace(/\s+/g, '');
    if (seenTitles.has(normalized)) continue;
    seenTitles.add(normalized);
    result.push(risk);
  }

  return result;
}

function estimatePageNumber(content: string, position: number): number {
  const charsPerPage = 3000;
  return Math.floor(position / charsPerPage) + 1;
}

export function generateSummary(clauses: ExtractedClause[], risks: RiskItem[]): string {
  const partyA = clauses.find(c => c.category === 'party_a' && c.fieldName === '甲方名称')?.value || '未识别';
  const partyB = clauses.find(c => c.category === 'party_b' && c.fieldName === '乙方名称')?.value || '未识别';
  const amount = clauses.find(c => c.category === 'amount' && c.fieldName === '合同总金额')?.value || '未约定';

  const highRisks = risks.filter(r => r.severity === 'high').length;
  const mediumRisks = risks.filter(r => r.severity === 'medium').length;
  const lowRisks = risks.filter(r => r.severity === 'low').length;

  const categorySummary: string[] = [];
  const categories = new Set(clauses.map(c => c.category));
  for (const cat of categories) {
    const catClauses = clauses.filter(c => c.category === cat);
    categorySummary.push(`${catClauses.length}项${cat === 'party_a' ? '甲方信息' : cat === 'party_b' ? '乙方信息' : cat === 'amount' ? '金额' : cat === 'duration' ? '期限' : cat === 'liability' ? '违约责任' : cat === 'confidentiality' ? '保密' : cat === 'force_majeure' ? '不可抗力' : cat === 'dispute' ? '争议解决' : cat === 'warranty' ? '保证担保' : cat === 'ip' ? '知识产权' : '其他'}条款`);
  }

  return `本合同甲方为${partyA}，乙方为${partyB}，合同金额为${amount}。共抽取${clauses.length}项核心条款（${categorySummary.join('，')}）。经智能审核，发现风险问题${risks.length}项，其中高风险${highRisks}项，中风险${mediumRisks}项，低风险${lowRisks}项。建议重点关注高风险问题，及时与对方协商修改。`;
}

export function generateOverallAssessment(risks: RiskItem[]): string {
  const highRisks = risks.filter(r => r.severity === 'high').length;

  if (highRisks > 3) {
    return '本合同存在较多高风险问题，建议审慎评估合同风险，必要时与对方进行重大条款谈判后再考虑签署。';
  } else if (highRisks > 0) {
    return '本合同存在部分高风险问题，建议针对高风险条款进行修改，中低风险问题可根据实际情况酌情调整。';
  } else if (risks.length > 0) {
    return '本合同整体风险可控，不存在重大法律风险，但仍有部分条款需要优化完善。';
  } else {
    return '本合同条款较为完善，未发现明显法律风险，可按正常流程签署。';
  }
}

export function determineRiskLevel(risks: RiskItem[]): RiskLevel {
  const highRisks = risks.filter(r => r.severity === 'high').length;
  const mediumRisks = risks.filter(r => r.severity === 'medium').length;

  if (highRisks > 0) return 'high';
  if (mediumRisks > 2) return 'medium';
  if (mediumRisks > 0 || risks.length > 0) return 'low';
  return 'none';
}
