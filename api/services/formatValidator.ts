import { randomUUID } from 'crypto';
import type {
  ExtractedClause,
  FormatValidationItem,
  FormatValidationResult,
  ValidationSeverity,
} from '../../shared/types';

interface ValidationRule {
  fieldNamePattern: RegExp;
  category: 'amount' | 'date' | 'other';
  validate: (fieldName: string, value: string) => {
    isValid: boolean;
    severity: ValidationSeverity;
    expectedFormat: string;
    actualFormat: string;
    message: string;
    suggestion: string;
  };
}

const amountValidationRules: ValidationRule[] = [
  {
    fieldNamePattern: /金额|价款|费用|总额|总价|合同款|款项|违约金|赔偿金|预付款|首付款|尾款|进度款|货款/i,
    category: 'amount',
    validate: (_fieldName, value) => {
      const normalizedValue = value.trim();

      const hasBothFormats = /[零一二三四五六七八九十百千万亿壹贰叁肆伍陆柒捌玖拾佰仟]/.test(normalizedValue)
        && /\d/.test(normalizedValue);

      const hasCurrency = /(人民币|￥|RMB|¥|\$|美元|欧元)/.test(normalizedValue);

      const hasUnit = /元|角|分|块|万元|万元整|元整|元正/.test(normalizedValue);

      const standardFormat = /^(人民币|￥|RMB|¥)?\s*(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d{1,2})?\s*元(?:整|正)?$/;
      const largeFormat = /^[零一二三四五六七八九十百千万亿壹贰叁肆伍陆柒捌玖拾佰仟]+\s*元(?:整|正)?$/;
      const currencyFormat = /^(\$|￥|¥|€)\s*\d[\d,\.]*/;

      const issues: string[] = [];
      const suggestions: string[] = [];

      if (!hasCurrency && !normalizedValue.includes('元')) {
        issues.push('缺少货币单位标识');
        suggestions.push('建议添加"人民币"或"￥"前缀，以及"元"后缀');
      }

      if (!/[.,，]/.test(normalizedValue) && !/[零一二三四五六七八九十百千万亿壹贰叁肆伍陆柒捌玖拾佰仟]/.test(normalizedValue) && normalizedValue.replace(/[^\d]/g, '').length > 4) {
        issues.push('大额金额缺少千分位分隔符');
        suggestions.push('建议对四位数以上金额使用千分位分隔符，如"12,345,678元"');
      }

      if (/\d{5,}/.test(normalizedValue) && !standardFormat.test(normalizedValue) && !largeFormat.test(normalizedValue)) {
        if (!hasBothFormats) {
          issues.push('未同时包含大小写金额');
          suggestions.push('建议同时标注大小写金额，如"人民币壹佰贰拾叁万元整 (¥1,230,000.00元)"');
        }
      }

      if (/[零一二三四五六七八九十百千万亿]+/.test(normalizedValue) && !/元(?:整|正)?$/.test(normalizedValue)) {
        issues.push('大写金额末尾缺少"整"或"正"');
        suggestions.push('大写金额建议以"整"或"正"结尾，如"壹佰万元整"');
      }

      if (issues.length === 0) {
        return {
          isValid: true,
          severity: 'info',
          expectedFormat: '人民币壹佰贰拾叁万元整 (¥1,230,000.00元)',
          actualFormat: '格式规范',
          message: '金额格式规范',
          suggestion: '',
        };
      }

      const severity: ValidationSeverity = issues.some(i => /大小写|货币单位/.test(i))
        ? 'error'
        : 'warning';

      return {
        isValid: false,
        severity,
        expectedFormat: '人民币[大写金额]整 (￥[小写数字，带千分位].00元)',
        actualFormat: normalizedValue,
        message: issues.join('；'),
        suggestion: suggestions.join('；'),
      };
    },
  },
];

const dateValidationRules: ValidationRule[] = [
  {
    fieldNamePattern: /日期|期限|时间|生效|终止|到期|截止|届满|签订|签署|订立|起算|付款.*[日]|交付.*[日]/i,
    category: 'date',
    validate: (fieldName, value) => {
      const normalizedValue = value.trim();

      const hasDurationContent = /至|到|截至|—|~|-/.test(normalizedValue);

      const standardDateFormat = /\d{4}年\d{1,2}月\d{1,2}日/;
      const isoDateFormat = /\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/;
      const shortDateFormat = /\d{1,2}月\d{1,2}日/;

      const issues: string[] = [];
      const suggestions: string[] = [];

      if (!standardDateFormat.test(normalizedValue) && !isoDateFormat.test(normalizedValue)) {
        if (shortDateFormat.test(normalizedValue)) {
          issues.push('日期格式缺少年份');
          suggestions.push('建议补充完整年份，如"2024年1月15日"');
        } else if (/\d+年?\d+月?/.test(normalizedValue) || /\d{4}[.\-_年]\d{1,2}[.\-_月]\d{1,2}日?/.test(normalizedValue)) {
          issues.push('日期格式不统一');
          suggestions.push('建议使用标准日期格式"YYYY年MM月DD日"，如"2024年1月15日"');
        } else if (hasDurationContent) {
          if (/[一二三四五六七八九十]+[年月日]/.test(normalizedValue)) {
            issues.push('使用中文数字日期');
            suggestions.push('建议使用阿拉伯数字日期，如"2024年1月15日"');
          } else {
            const hasPartialDate = /\d+[年月]/.test(normalizedValue);
            if (hasPartialDate) {
              issues.push('日期格式不完整');
              suggestions.push('建议使用标准日期格式"YYYY年MM月DD日"');
            }
          }
        } else if (/[年月日]/.test(normalizedValue)) {
          issues.push('日期格式不规范');
          suggestions.push('建议使用标准日期格式"YYYY年MM月DD日"');
        }
      }

      if (isoDateFormat.test(normalizedValue) && !standardDateFormat.test(normalizedValue)) {
        if (fieldName.includes('合同') || fieldName.includes('期限') || fieldName.includes('生效')) {
          issues.push('建议合同正式日期使用中文格式');
          suggestions.push('正式合同建议使用"YYYY年MM月DD日"格式，替代"YYYY-MM-DD"');
        }
      }

      if (standardDateFormat.test(normalizedValue)) {
        const match = normalizedValue.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
        if (match) {
          const [_, y, m, d] = match;
          const year = parseInt(y);
          const month = parseInt(m);
          const day = parseInt(d);

          if (month < 1 || month > 12) {
            issues.push('月份超出有效范围');
            suggestions.push('月份应在1-12之间');
          }
          if (day < 1 || day > 31) {
            issues.push('日期超出有效范围');
            suggestions.push('日期应在1-31之间');
          }

          const currentYear = new Date().getFullYear();
          if (year < 1990 || year > currentYear + 50) {
            issues.push('年份范围异常');
            suggestions.push('请确认年份是否正确');
          }
        }
      }

      if (hasDurationContent) {
        const dates = normalizedValue.match(/\d{4}年\d{1,2}月\d{1,2}日/g);
        if (dates && dates.length >= 2) {
          const start = parseDate(dates[0]);
          const end = parseDate(dates[1]);
          if (start && end && start > end) {
            issues.push('起始日期晚于终止日期');
            suggestions.push('请检查日期顺序，确保起始日期早于终止日期');
          }
        }
      }

      if (issues.length === 0) {
        return {
          isValid: true,
          severity: 'info',
          expectedFormat: '2024年1月15日',
          actualFormat: '格式规范',
          message: '日期格式规范',
          suggestion: '',
        };
      }

      const severity: ValidationSeverity = issues.some(i => /缺少年份|超出范围|晚于终止/.test(i))
        ? 'error'
        : 'warning';

      return {
        isValid: false,
        severity,
        expectedFormat: 'YYYY年MM月DD日 至 YYYY年MM月DD日',
        actualFormat: normalizedValue,
        message: issues.join('；'),
        suggestion: suggestions.join('；'),
      };
    },
  },
];

function parseDate(dateStr: string): Date | null {
  const match = dateStr.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  if (match) {
    const [_, y, m, d] = match;
    return new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
  }
  return null;
}

const allValidationRules: ValidationRule[] = [
  ...amountValidationRules,
  ...dateValidationRules,
];

export function validateFormats(
  contractId: string,
  clauses: ExtractedClause[]
): FormatValidationResult {
  const items: FormatValidationItem[] = [];

  for (const clause of clauses) {
    for (const rule of allValidationRules) {
      if (!rule.fieldNamePattern.test(clause.fieldName)) continue;

      const result = rule.validate(clause.fieldName, clause.value);

      if (!result.isValid || result.severity === 'info') {
        items.push({
          id: randomUUID(),
          fieldName: clause.fieldName,
          fieldValue: clause.value,
          expectedFormat: result.expectedFormat,
          actualFormat: result.actualFormat,
          severity: result.severity,
          message: result.message,
          suggestion: result.suggestion,
          category: rule.category,
          position: {
            pageNumber: clause.pageNumber,
            sectionTitle: clause.sectionTitle,
          },
        });
      }
    }
  }

  const errors = items.filter(i => i.severity === 'error').length;
  const warnings = items.filter(i => i.severity === 'warning').length;
  const infos = items.filter(i => i.severity === 'info').length;

  return {
    total: items.length,
    errors,
    warnings,
    infos,
    items,
  };
}

export function validateAmount(fieldName: string, value: string): FormatValidationItem | null {
  for (const rule of amountValidationRules) {
    if (!rule.fieldNamePattern.test(fieldName)) continue;
    const result = rule.validate(fieldName, value);
    if (!result.isValid || result.severity === 'info') {
      return {
        id: randomUUID(),
        fieldName,
        fieldValue: value,
        expectedFormat: result.expectedFormat,
        actualFormat: result.actualFormat,
        severity: result.severity,
        message: result.message,
        suggestion: result.suggestion,
        category: 'amount',
      };
    }
  }
  return null;
}

export function validateDate(fieldName: string, value: string): FormatValidationItem | null {
  for (const rule of dateValidationRules) {
    if (!rule.fieldNamePattern.test(fieldName)) continue;
    const result = rule.validate(fieldName, value);
    if (!result.isValid || result.severity === 'info') {
      return {
        id: randomUUID(),
        fieldName,
        fieldValue: value,
        expectedFormat: result.expectedFormat,
        actualFormat: result.actualFormat,
        severity: result.severity,
        message: result.message,
        suggestion: result.suggestion,
        category: 'date',
      };
    }
  }
  return null;
}
