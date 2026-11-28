import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import type { AnalyzeRequestPayload } from '../types/financial';

const SUPPORTED_EXTENSIONS = ['.pdf', '.xlsx', '.xls', '.csv', '.docx'] as const;

export function isSupportedFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return SUPPORTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function htmlTablesToMarkdown(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const blocks: string[] = [];

  const processNode = (node: Element) => {
    const tag = node.tagName.toLowerCase();
    if (tag === 'table') {
      const rows = Array.from(node.querySelectorAll('tr'));
      if (rows.length === 0) return;
      const mdRows: string[] = [];
      rows.forEach((tr, idx) => {
        const cells = Array.from(tr.querySelectorAll('th, td')).map((cell) =>
          (cell.textContent || '').replace(/\s+/g, ' ').trim().replace(/\|/g, '/')
        );
        if (cells.some((c) => c.length > 0)) {
          mdRows.push(`| ${cells.join(' | ')} |`);
          if (idx === 0) {
            mdRows.push(`| ${cells.map(() => '---').join(' | ')} |`);
          }
        }
      });
      if (mdRows.length > 0) {
        blocks.push(mdRows.join('\n'));
      }
      return;
    }

    if (['h1', 'h2', 'h3', 'h4', 'p', 'li'].includes(tag)) {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (text) {
        blocks.push(text);
      }
      return;
    }

    Array.from(node.children).forEach(processNode);
  };

  Array.from(doc.body.children).forEach(processNode);
  return blocks.join('\n\n').trim();
}

function worksheetToMarkdownTable(sheet: XLSX.WorkSheet, sheetName: string): string {
  const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });

  const nonEmptyRows = rows.filter((row) =>
    row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '')
  );

  if (nonEmptyRows.length === 0) {
    return '';
  }

  const maxCols = Math.max(...nonEmptyRows.map((r) => r.length));
  const lines: string[] = [`### Planilha: ${sheetName}`];

  nonEmptyRows.forEach((row, index) => {
    const padded = Array.from({ length: maxCols }, (_, colIdx) => {
      const val = row[colIdx];
      return String(val ?? '')
        .replace(/\r?\n/g, ' ')
        .replace(/\|/g, '/')
        .trim();
    });
    lines.push(`| ${padded.join(' | ')} |`);
    if (index === 0) {
      lines.push(`| ${padded.map(() => '---').join(' | ')} |`);
    }
  });

  return lines.join('\n');
}

export async function parseFinancialFile(file: File): Promise<AnalyzeRequestPayload> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.pdf')) {
    if (file.size > 18 * 1024 * 1024) {
      throw new Error('O arquivo PDF excede o limite de 18 MB para processamento.');
    }
    const buffer = await file.arrayBuffer();
    const base64Data = arrayBufferToBase64(buffer);
    return {
      fileName: file.name,
      mimeType: 'application/pdf',
      mode: 'pdf_inline',
      base64Data,
    };
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const markdownSections: string[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const md = worksheetToMarkdownTable(sheet, sheetName);
      if (md) {
        markdownSections.push(md);
      }
    }

    const extractedText = markdownSections.join('\n\n');
    if (!extractedText.trim()) {
      throw new Error('A planilha não contém dados legíveis para análise contábil.');
    }

    return {
      fileName: file.name,
      mimeType: file.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      mode: 'text',
      extractedText,
    };
  }

  if (lower.endsWith('.docx')) {
    const buffer = await file.arrayBuffer();
    const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
    let extractedText = htmlTablesToMarkdown(htmlResult.value);

    if (!extractedText || extractedText.length < 40) {
      const rawResult = await mammoth.extractRawText({ arrayBuffer: buffer });
      extractedText = rawResult.value.trim();
    }

    if (!extractedText) {
      throw new Error('O documento Word (.docx) não possui texto ou tabelas contábeis legíveis.');
    }

    return {
      fileName: file.name,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      mode: 'text',
      extractedText,
    };
  }

  throw new Error(
    'Formato de arquivo não suportado. Utilize arquivos .pdf, .xlsx, .xls, .csv ou .docx.'
  );
}
