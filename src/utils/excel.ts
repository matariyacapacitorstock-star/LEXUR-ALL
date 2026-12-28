import * as XLSX from 'xlsx';
import {
  COLUMNS,
  ImportFieldKey,
  ProductRecord,
  SectionId,
  WEIGHT_KEYS,
  autoMapHeaders,
  createEmptyProduct,
  isCompleteFilmSizeSpec,
  normalizeCodeKey,
  parseStrictNumber,
  splitCombinedCanCap,
} from '../types/product';

export interface ParsedExcelSheet {
  fileName: string;
  sheetNames: string[];
  selectedSheet: string;
  headers: string[];
  rows: string[][];
  suggestedMapping: Record<number, ImportFieldKey | null>;
}

export interface ImportMergeSummary {
  updatedCount: number;
  createdCount: number;
  skippedCount: number;
  nextRecords: ProductRecord[];
}

function cellToOriginalString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    return Number.isFinite(val) ? String(val) : '';
  }
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).trim();
}

export async function readExcelFile(file: File, requestedSheet?: string): Promise<ParsedExcelSheet> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
    raw: true,
  });

  const sheetNames = workbook.SheetNames;
  if (sheetNames.length === 0) {
    throw new Error('This file contains no readable worksheets.');
  }

  const selectedSheet =
    requestedSheet && sheetNames.includes(requestedSheet) ? requestedSheet : sheetNames[0];
  const sheet = workbook.Sheets[selectedSheet];

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
    raw: true,
  });

  if (matrix.length === 0) {
    throw new Error('The selected sheet is empty.');
  }

  const headerRow = Array.isArray(matrix[0]) ? matrix[0] : [];
  const maxCols = matrix.reduce(
    (max, r) => Math.max(max, Array.isArray(r) ? r.length : 0),
    headerRow.length
  );

  const headers: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    const h = cellToOriginalString(headerRow[c]);
    headers.push(h || `Column ${c + 1}`);
  }

  const rows: string[][] = [];
  for (let r = 1; r < matrix.length; r++) {
    const rawRow = Array.isArray(matrix[r]) ? matrix[r] : [];
    const normalized: string[] = [];
    let hasValue = false;
    for (let c = 0; c < maxCols; c++) {
      const s = cellToOriginalString(rawRow[c]);
      if (s !== '') hasValue = true;
      normalized.push(s);
    }
    if (hasValue) rows.push(normalized);
  }

  const suggestedMapping = autoMapHeaders(headers);

  return {
    fileName: file.name,
    sheetNames,
    selectedSheet,
    headers,
    rows,
    suggestedMapping,
  };
}

/**
 * Merges imported rows into the active section (LEXUR or OEM) by matching Product Code.
 * - Preserves internal Record IDs and unrelated fields (Category, Units, Sticker Photos, etc.).
 * - If MICRON contains a complete film size specification (e.g. 5.5X30, 4X75), automatically
 *   populates Film Size when Film Size is not separately mapped/populated.
 * - Never auto-recalculates or rounds stored weights.
 */
export function mergeImportedRows(
  existingRecords: ProductRecord[],
  section: SectionId,
  rows: string[][],
  mapping: Record<number, ImportFieldKey | null>
): ImportMergeSummary {
  const now = new Date().toISOString();
  const nextRecords = existingRecords.map((r) => ({ ...r }));
  const indexByCode = new Map<string, number>();

  nextRecords.forEach((rec, idx) => {
    const key = normalizeCodeKey(rec.code);
    if (key && !indexByCode.has(key)) {
      indexByCode.set(key, idx);
    }
  });

  let updatedCount = 0;
  let createdCount = 0;
  let skippedCount = 0;

  for (const row of rows) {
    const patch: Partial<Record<ImportFieldKey, string>> = {};
    let hasAnyValue = false;

    Object.entries(mapping).forEach(([colIdxStr, fieldKey]) => {
      if (!fieldKey) return;
      const colIdx = Number(colIdxStr);
      const val = row[colIdx] ?? '';
      patch[fieldKey] = val;
      if (val.trim() !== '') hasAnyValue = true;
    });

    if (!hasAnyValue) {
      skippedCount++;
      continue;
    }

    // Smart Google Sheets rule: MICRON → Film Size when containing full spec like 5.5X30 or 4X75
    if (
      patch.micron &&
      isCompleteFilmSizeSpec(patch.micron) &&
      (!patch.filmSize || patch.filmSize.trim() === '')
    ) {
      patch.filmSize = patch.micron.trim();
    }

    // Automatically split combined "Can / Cap" cells (e.g. "40X93 / 40") into separate fields
    if (patch.canSize !== undefined) {
      const split = splitCombinedCanCap(patch.canSize, patch.capSize ?? '');
      patch.canSize = split.canSize;
      if (!patch.capSize && split.capSize) {
        patch.capSize = split.capSize;
      }
    }

    const codeKey = normalizeCodeKey(patch.code ?? '');
    const existingIdx = codeKey ? indexByCode.get(codeKey) : undefined;

    if (existingIdx !== undefined) {
      const current = nextRecords[existingIdx];
      const merged: ProductRecord = { ...current, updatedAt: now };

      // Only update fields that were mapped and have a value (never overwrite unrelated data with blanks)
      (Object.keys(patch) as ImportFieldKey[]).forEach((fieldKey) => {
        const incoming = patch[fieldKey];
        if (incoming !== undefined && incoming.trim() !== '') {
          merged[fieldKey] = incoming;
        }
      });

      nextRecords[existingIdx] = merged;
      updatedCount++;
    } else {
      const created = createEmptyProduct(section);
      (Object.keys(patch) as ImportFieldKey[]).forEach((fieldKey) => {
        const incoming = patch[fieldKey];
        if (incoming !== undefined && incoming !== '') {
          created[fieldKey] = incoming;
        }
      });
      nextRecords.push(created);
      if (codeKey) {
        indexByCode.set(codeKey, nextRecords.length - 1);
      }
      createdCount++;
    }
  }

  return { updatedCount, createdCount, skippedCount, nextRecords };
}

/**
 * Builds an exact 14-column worksheet matching the Bulk Spreadsheet headers.
 * Record ID and separate unit columns are strictly excluded.
 */
function buildWorksheet(records: ProductRecord[], includeData: boolean): XLSX.WorkSheet {
  const headerRow = COLUMNS.map((c) => c.label);
  const aoa: (string | number)[][] = [headerRow];

  if (includeData) {
    for (const rec of records) {
      const row: (string | number)[] = COLUMNS.map((col) => {
        const raw = rec[col.key] ?? '';
        if (WEIGHT_KEYS.has(col.key)) {
          const num = parseStrictNumber(raw);
          return num !== null ? num : raw;
        }
        return raw;
      });
      aoa.push(row);
    }
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = COLUMNS.map((col) => ({
    wch: Math.max(12, Math.round(col.defaultWidth / 8.2)),
  }));
  ws['!freeze'] = { xSplit: 0, ySplit: 1 };

  const formatEndRow = includeData ? Math.max(records.length + 1, 2) : 200;
  COLUMNS.forEach((col, colIdx) => {
    if (!col.isWeight) return;
    for (let r = 1; r <= formatEndRow; r++) {
      const addr = XLSX.utils.encode_cell({ r, c: colIdx });
      if (ws[addr]) {
        if (ws[addr].t === 'n') {
          ws[addr].z = '0.00';
        }
      } else if (!includeData) {
        ws[addr] = { t: 's', v: '', z: '0.00' };
      }
    }
  });

  return ws;
}

export function exportRecordsToExcel(
  records: ProductRecord[],
  section: SectionId,
  scope: 'all' | 'filtered' = 'all'
): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const prefix = section.toUpperCase();
  const suffix = scope === 'filtered' ? '_Filtered' : '';
  const wb = XLSX.utils.book_new();
  const ws = buildWorksheet(records, true);
  XLSX.utils.book_append_sheet(wb, ws, prefix);
  XLSX.writeFile(wb, `${prefix}_Capacitor_Specs${suffix}_${dateStamp}.xlsx`);
}

export function downloadExcelTemplate(section: SectionId): void {
  const prefix = section.toUpperCase();
  const wb = XLSX.utils.book_new();
  const ws = buildWorksheet([], false);
  XLSX.utils.book_append_sheet(wb, ws, `${prefix} Template`);
  XLSX.writeFile(wb, `${prefix}_14Col_Template.xlsx`);
}

export function exportRecordsToCSV(
  records: ProductRecord[],
  section: SectionId,
  scope: 'all' | 'filtered' = 'all'
): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const prefix = section.toUpperCase();
  const suffix = scope === 'filtered' ? '_Filtered' : '';
  const header = COLUMNS.map((c) => c.label);
  const escapeCsv = (s: string) => {
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [header.map(escapeCsv).join(',')];
  for (const rec of records) {
    const line = COLUMNS.map((col) => {
      const raw = rec[col.key] ?? '';
      if (WEIGHT_KEYS.has(col.key)) {
        const num = parseStrictNumber(raw);
        return escapeCsv(num !== null ? num.toFixed(2) : raw);
      }
      return escapeCsv(raw);
    }).join(',');
    lines.push(line);
  }

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${prefix}_Capacitor_Specs${suffix}_${dateStamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
