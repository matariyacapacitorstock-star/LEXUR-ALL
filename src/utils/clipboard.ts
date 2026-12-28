import { COLUMNS, SheetColumnKey, SheetDraftRow, formatCellDisplay } from '../types/product';

/**
 * Parses tab-separated values (TSV) pasted from Google Sheets or Microsoft Excel.
 * Preserves blank cells, quoted multiline values, and original entered strings.
 */
export function parseClipboardTSV(text: string): string[][] {
  if (!text) return [];

  let normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (normalized.endsWith('\n')) {
    normalized = normalized.slice(0, -1);
  }
  if (normalized === '') return [];

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"' && cell.length === 0) {
        inQuotes = true;
      } else if (ch === '\t') {
        row.push(cell);
        cell = '';
      } else if (ch === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  row.push(cell);
  rows.push(row);

  return rows;
}

/**
 * Fallback parser if clipboard supplies only an HTML <table>.
 */
export function parseClipboardHTMLTable(html: string): string[][] | null {
  if (!html || !html.toLowerCase().includes('<table')) return null;
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const trs = Array.from(doc.querySelectorAll('tr'));
    if (trs.length === 0) return null;
    return trs.map((tr) =>
      Array.from(tr.querySelectorAll('td, th')).map((cell) => cell.textContent ?? '')
    );
  } catch {
    return null;
  }
}

function escapeTSVCell(value: string): string {
  if (value.includes('\t') || value.includes('\n') || value.includes('\r') || value.includes('"')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Serializes a rectangular range of spreadsheet draft rows to Google Sheets / Excel TSV.
 */
export function serializeDraftRangeToTSV(
  rows: SheetDraftRow[],
  minRow: number,
  maxRow: number,
  minCol: number,
  maxCol: number,
  useFormattedWeights = true
): string {
  const lines: string[] = [];
  for (let r = minRow; r <= maxRow; r++) {
    const row = rows[r];
    if (!row) continue;
    const vals: string[] = [];
    for (let c = minCol; c <= maxCol; c++) {
      const col = COLUMNS[c];
      if (!col) continue;
      const raw = row[col.key as SheetColumnKey] ?? '';
      const out = useFormattedWeights ? formatCellDisplay(col.key, raw) : raw;
      vals.push(escapeTSVCell(out));
    }
    lines.push(vals.join('\t'));
  }
  return lines.join('\n');
}
