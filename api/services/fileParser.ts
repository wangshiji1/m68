import fs from 'fs';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import type { FileType, ContractContent, ContractSection } from '../../shared/types';

export async function parseFile(filePath: string, fileType: FileType): Promise<ContractContent> {
  const buffer = fs.readFileSync(filePath);
  let rawText = '';
  let pages = 1;

  if (fileType === 'pdf') {
    const data = await pdfParse(buffer);
    rawText = data.text;
    pages = data.numpages;
  } else if (fileType === 'docx') {
    const result = await mammoth.extractRawText({ buffer });
    rawText = result.value;
    pages = Math.max(1, Math.ceil(rawText.length / 3000));
  }

  const normalized = normalizeText(rawText);
  const sections = detectSections(normalized);

  return {
    content: rawText,
    normalizedContent: normalized,
    pages,
    sections,
  };
}

export function getFileType(filename: string): FileType | null {
  const ext = filename.toLowerCase().split('.').pop();
  if (ext === 'pdf') return 'pdf';
  if (ext === 'docx' || ext === 'doc') return 'docx';
  return null;
}

function normalizeText(raw: string): string {
  let text = raw;

  text = removePageNumbers(text);
  text = removeImagePlaceholders(text);
  text = reconstructTableContent(text);
  text = removeHeadersFooters(text);
  text = rejoinBrokenLines(text);
  text = cleanWhitespace(text);
  text = normalizePunctuation(text);

  return text.trim();
}

function removePageNumbers(text: string): string {
  return text
    .replace(/\n\s*\d{1,4}\s*\n/g, '\n')
    .replace(/\n\s*第\s*\d+\s*页\s*\n/g, '\n')
    .replace(/\n\s*-\s*\d+\s*-\s*\n/g, '\n')
    .replace(/\n\s*Page\s*\d+\s*\n/gi, '\n');
}

function removeImagePlaceholders(text: string): string {
  return text
    .replace(/\[图片\]/g, '')
    .replace(/\[Image\]/gi, '')
    .replace(/<图片[^>]*>/g, '')
    .replace(/图\s*\d+[\s\-—:：].{0,30}\n/g, '')
    .replace(/表\s*\d+[\s\-—:：].{0,50}\n/g, (match) => {
      if (/表\s*\d+/.test(match) && match.length < 40) {
        return match;
      }
      return '';
    })
    .replace(/\n\s*\.{4,}\s*\n/g, '\n')
    .replace(/\n\s*_{4,}\s*\n/g, '\n');
}

function reconstructTableContent(text: string): string {
  const lines = text.split('\n');
  const result: string[] = [];
  let inTable = false;
  let tableRows: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    const isSeparator = /^[\s|+\-─━┌┐└┘├┤┬┴┼═║]+$/.test(trimmed);
    const hasPipeDelimiters = (trimmed.match(/\|/g) || []).length >= 2;
    const hasTabDelimiters = trimmed.includes('\t') && (trimmed.match(/\t/g) || []).length >= 2;

    if (isSeparator) {
      if (!inTable && tableRows.length > 0) {
        inTable = true;
      }
      continue;
    }

    if (hasPipeDelimiters || hasTabDelimiters) {
      inTable = true;
      const delimiter = hasPipeDelimiters ? '|' : '\t';
      const cells = trimmed.split(delimiter)
        .map(c => c.trim())
        .filter(c => c.length > 0 && !/^[\-─━]+$/.test(c));

      if (cells.length > 0) {
        tableRows.push(cells.join(' '));
      }
    } else {
      if (inTable) {
        if (tableRows.length > 0) {
          result.push(tableRows.join('。'));
          tableRows = [];
        }
        inTable = false;
      }
      result.push(line);
    }
  }

  if (tableRows.length > 0) {
    result.push(tableRows.join('。'));
  }

  return result.join('\n');
}

function removeHeadersFooters(text: string): string {
  const lines = text.split('\n');
  if (lines.length < 10) return text;

  const candidateLines: Map<string, number> = new Map();
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length > 2 && trimmed.length < 80) {
      candidateLines.set(trimmed, (candidateLines.get(trimmed) || 0) + 1);
    }
  }

  const repeatedLines: string[] = [];
  const estimatedPages = Math.max(1, Math.floor(lines.length / 40));

  for (const [line, count] of candidateLines) {
    if (count >= Math.max(2, estimatedPages * 0.3)) {
      if (!/第.*条|\.|。|；|：|甲方|乙方|合同|协议/.test(line)) {
        repeatedLines.push(line);
      }
    }
  }

  if (repeatedLines.length === 0) return text;

  return lines
    .filter(line => !repeatedLines.includes(line.trim()))
    .join('\n');
}

function rejoinBrokenLines(text: string): string {
  const lines = text.split('\n');
  const result: string[] = [];
  let buffer = '';

  const sentenceEnd = /[。！？；…】）)」』""]$/;
  const startsWithIndent = /^\s{2,}/;
  const startsWithNumber = /^\s*(\d+[\.\)、]|第[一二三四五六七八九十\d]+[条款项章]|[（(][一二三四五六七八九十\d]+[)）]|[一二三四五六七八九十]+[、，])/;
  const isEmptyLine = /^\s*$/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trimEnd();

    if (isEmptyLine.test(line)) {
      if (buffer) {
        result.push(buffer);
        buffer = '';
      }
      result.push('');
      continue;
    }

    if (startsWithNumber.test(trimmed) || (startsWithIndent.test(line) && buffer && sentenceEnd.test(buffer))) {
      if (buffer) {
        result.push(buffer);
      }
      buffer = trimmed;
    } else if (buffer) {
      if (sentenceEnd.test(buffer)) {
        result.push(buffer);
        buffer = trimmed;
      } else {
        buffer += trimmed;
      }
    } else {
      buffer = trimmed;
    }
  }

  if (buffer) {
    result.push(buffer);
  }

  return result.join('\n');
}

function cleanWhitespace(text: string): string {
  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^ +| +$/gm, '')
    .replace(/(.)\n(?![\n\s])/g, (match, char) => {
      if (/[。！？；：，、】）)」』""]/.test(char)) {
        return char + '\n';
      }
      return char;
    });
}

function normalizePunctuation(text: string): string {
  return text
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    .replace(/……/g, '…')
    .replace(/——/g, '—');
}

export function detectSections(normalizedContent: string): ContractSection[] {
  const sections: ContractSection[] = [];

  const sectionPattern = /(?:^|\n)(第[一二三四五六七八九十百千零\d]+[条章节款项][\s：:]*[^\n]{0,50})/g;

  const matches: { title: string; index: number }[] = [];
  let match;

  while ((match = sectionPattern.exec(normalizedContent)) !== null) {
    const title = match[1].trim().replace(/^\n/, '');
    if (title.length > 2 && title.length < 60) {
      matches.push({
        title,
        index: match.index + (match[0].startsWith('\n') ? 1 : 0),
      });
    }
  }

  const chineseNumPattern = /(?:^|\n)([一二三四五六七八九十]+[、．.][^\n]{0,50})/g;
  while ((match = chineseNumPattern.exec(normalizedContent)) !== null) {
    const title = match[1].trim().replace(/^\n/, '');
    if (title.length > 3 && title.length < 60) {
      const isDuplicate = matches.some(m => Math.abs(m.index - match!.index) < 5);
      if (!isDuplicate) {
        matches.push({
          title,
          index: match.index + (match[0].startsWith('\n') ? 1 : 0),
        });
      }
    }
  }

  matches.sort((a, b) => a.index - b.index);

  if (matches.length === 0) {
    const blockPattern = /\n{2,}/g;
    const blockMatches: { title: string; index: number }[] = [];
    let blockIdx = 0;

    while ((match = blockPattern.exec(normalizedContent)) !== null) {
      const start = match.index + match[0].length;
      const lineEnd = normalizedContent.indexOf('\n', start);
      const firstLine = normalizedContent.substring(
        start,
        lineEnd === -1 ? start + 50 : Math.min(lineEnd, start + 50)
      ).trim();

      if (firstLine.length > 2) {
        blockMatches.push({
          title: firstLine.substring(0, 30) + (firstLine.length > 30 ? '...' : ''),
          index: start,
        });
      }
      blockIdx++;
      if (blockIdx > 30) break;
    }

    if (blockMatches.length > 2) {
      matches.push(...blockMatches);
    }
  }

  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index;
    const end = i + 1 < matches.length ? matches[i + 1].index : normalizedContent.length;
    const content = normalizedContent.substring(start, end).trim();

    if (content.length > 0) {
      sections.push({
        index: i,
        title: matches[i].title,
        content,
        startIndex: start,
        endIndex: end,
      });
    }
  }

  if (sections.length > 0 && sections[0].startIndex > 0) {
    const preamble = normalizedContent.substring(0, sections[0].startIndex).trim();
    if (preamble.length > 0) {
      sections.unshift({
        index: -1,
        title: '合同首部',
        content: preamble,
        startIndex: 0,
        endIndex: sections[0].startIndex,
      });
      for (let i = 1; i < sections.length; i++) {
        sections[i].index = i - 1;
      }
    }
  }

  return sections;
}
