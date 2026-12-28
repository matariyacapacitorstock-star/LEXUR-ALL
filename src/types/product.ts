export type SectionId = 'lexur' | 'oem';

export type WireUnit = 'mm' | 'cm' | 'inch' | 'm';

export const WIRE_UNITS: readonly WireUnit[] = ['mm', 'cm', 'inch', 'm'] as const;

/**
 * Exact 14 visible columns required for the Bulk Spreadsheet, Excel Template,
 * Excel Import, and Excel Export (single horizontal header row).
 */
export type SheetColumnKey =
  | 'mfd'
  | 'code'
  | 'canSize'
  | 'capSize'
  | 'withoutChemicalWeight'
  | 'chemicalWeight'
  | 'totalWeight'
  | 'shortWire'
  | 'longWire'
  | 'sleeve'
  | 'micron'
  | 'wireSize'
  | 'canOutSleeve'
  | 'canOutWire';

/**
 * All import-mappable fields (14 spreadsheet fields + optional extended fields
 * accepted when importing 15-col or 19-col Excel workbooks).
 * Record ID is intentionally excluded from UI, template, and export.
 */
export type ImportFieldKey =
  | SheetColumnKey
  | 'filmSize'
  | 'category'
  | 'longWireUnit'
  | 'shortWireUnit';

export type ProductFieldKey = ImportFieldKey;

export interface SheetColumnDefinition {
  key: SheetColumnKey;
  label: string;
  excelLetter: string;
  defaultWidth: number;
  minWidth: number;
  isWeight: boolean;
  isNumericLike: boolean;
  align: 'left' | 'right';
  placeholder: string;
  aliases: string[];
}

/**
 * Exact 14-column order:
 * MFD | CODE | CAN | CAP | WITHOUT CHE WT. | CHE WT. | TOTAL WT. |
 * SMALL WIRE | BIG WIRE | SLEEVE | MICRON | WIRE | CAN OUT SLEEVE | CAN OUT WIRE
 */
export const COLUMNS: readonly SheetColumnDefinition[] = [
  {
    key: 'mfd',
    label: 'MFD',
    excelLetter: 'A',
    defaultWidth: 100,
    minWidth: 76,
    isWeight: false,
    isNumericLike: true,
    align: 'right',
    placeholder: 'e.g. 12.5 or 40-60',
    aliases: ['mfd', 'mfd uf', 'mfd µf', 'uf', 'µf', 'mf', 'microfarad', 'capacitance'],
  },
  {
    key: 'code',
    label: 'CODE',
    excelLetter: 'B',
    defaultWidth: 136,
    minWidth: 88,
    isWeight: false,
    isNumericLike: false,
    align: 'left',
    placeholder: 'e.g. LXR-125',
    aliases: ['code', 'product code', 'item code', 'sku', 'part code', 'part no', 'model'],
  },
  {
    key: 'canSize',
    label: 'CAN',
    excelLetter: 'C',
    defaultWidth: 112,
    minWidth: 80,
    isWeight: false,
    isNumericLike: false,
    align: 'left',
    placeholder: 'e.g. 30X50',
    aliases: ['can', 'can size', 'cansize', 'can dim', 'can dimension', 'outer size', 'can / cap', 'can/cap', 'can cap'],
  },
  {
    key: 'capSize',
    label: 'CAP',
    excelLetter: 'D',
    defaultWidth: 112,
    minWidth: 80,
    isWeight: false,
    isNumericLike: false,
    align: 'left',
    placeholder: 'e.g. 25X42',
    aliases: ['cap', 'cap size', 'capsize', 'capacitor size', 'element size', 'core size'],
  },
  {
    key: 'withoutChemicalWeight',
    label: 'WITHOUT CHE WT.',
    excelLetter: 'E',
    defaultWidth: 186,
    minWidth: 162,
    isWeight: true,
    isNumericLike: true,
    align: 'right',
    placeholder: '0.00',
    aliases: [
      'without che wt',
      'without che wt.',
      'without chemical weight',
      'without chemical weight g',
      'without chemical wt',
      'without chem wt',
      'without chem weight',
      'w/o che wt',
      'w/o chemical weight',
      'wo chemical weight',
      'withoutchemicalweight',
      'dry weight',
    ],
  },
  {
    key: 'chemicalWeight',
    label: 'CHE WT.',
    excelLetter: 'F',
    defaultWidth: 122,
    minWidth: 102,
    isWeight: true,
    isNumericLike: true,
    align: 'right',
    placeholder: '0.00',
    aliases: [
      'che wt',
      'che wt.',
      'with chemical weight',
      'with chemical weight g',
      'chemical weight',
      'chemical wt',
      'chem wt',
      'chem weight',
      'with che wt',
      'with chemical wt',
      'che weight',
    ],
  },
  {
    key: 'totalWeight',
    label: 'TOTAL WT.',
    excelLetter: 'G',
    defaultWidth: 134,
    minWidth: 116,
    isWeight: true,
    isNumericLike: true,
    align: 'right',
    placeholder: '0.00',
    aliases: [
      'total wt',
      'total wt.',
      'total weight',
      'total weight g',
      'gross weight',
      'gross wt',
      'final weight',
      'totalweight',
    ],
  },
  {
    key: 'shortWire',
    label: 'SMALL WIRE',
    excelLetter: 'H',
    defaultWidth: 142,
    minWidth: 126,
    isWeight: false,
    isNumericLike: false,
    align: 'left',
    placeholder: 'e.g. 120',
    aliases: ['small wire', 'short wire', 'shortwire', 'small lead', 'short lead', 's wire'],
  },
  {
    key: 'longWire',
    label: 'BIG WIRE',
    excelLetter: 'I',
    defaultWidth: 126,
    minWidth: 108,
    isWeight: false,
    isNumericLike: false,
    align: 'left',
    placeholder: 'e.g. 180',
    aliases: ['big wire', 'long wire', 'longwire', 'big lead', 'long lead', 'l wire'],
  },
  {
    key: 'sleeve',
    label: 'SLEEVE',
    excelLetter: 'J',
    defaultWidth: 118,
    minWidth: 96,
    isWeight: false,
    isNumericLike: false,
    align: 'left',
    placeholder: 'e.g. 4mm PVC',
    aliases: ['sleeve', 'sleave', 'wire sleeve', 'insulation sleeve', 'slv', 'inner sleeve'],
  },
  {
    key: 'micron',
    label: 'MICRON',
    excelLetter: 'K',
    defaultWidth: 118,
    minWidth: 96,
    isWeight: false,
    isNumericLike: false,
    align: 'left',
    placeholder: 'e.g. 5.5X30',
    aliases: ['micron', 'micron um', 'micron µm', 'microns', 'um', 'µm', 'film micron'],
  },
  {
    key: 'wireSize',
    label: 'WIRE',
    excelLetter: 'L',
    defaultWidth: 120,
    minWidth: 98,
    isWeight: false,
    isNumericLike: false,
    align: 'left',
    placeholder: 'e.g. 0.5 BIG',
    aliases: ['wire', 'wire size', 'wiresize', 'wire gauge', 'gauge', 'lead size', 'awg'],
  },
  {
    key: 'canOutSleeve',
    label: 'CAN OUT SLEEVE',
    excelLetter: 'M',
    defaultWidth: 176,
    minWidth: 158,
    isWeight: false,
    isNumericLike: false,
    align: 'left',
    placeholder: 'e.g. 32mm Heat',
    aliases: [
      'can out sleeve',
      'can out sleave',
      'canoutsleeve',
      'out sleeve',
      'out sleave',
      'outer sleeve',
      'can sleeve',
    ],
  },
  {
    key: 'canOutWire',
    label: 'CAN OUT WIRE',
    excelLetter: 'N',
    defaultWidth: 162,
    minWidth: 144,
    isWeight: false,
    isNumericLike: false,
    align: 'left',
    placeholder: 'e.g. 150mm',
    aliases: ['can out wire', 'canoutwire', 'out wire', 'outer wire', 'can wire', 'exit wire'],
  },
] as const;

export const EXTRA_IMPORT_FIELDS: ReadonlyArray<{
  key: ImportFieldKey;
  label: string;
  aliases: string[];
}> = [
  {
    key: 'filmSize',
    label: 'Film Size (mm)',
    aliases: ['film size', 'film size mm', 'filmsize', 'film', 'film dim', 'film dimension'],
  },
  {
    key: 'category',
    label: 'Category',
    aliases: ['category', 'type', 'group', 'product category', 'series', 'class'],
  },
  {
    key: 'longWireUnit',
    label: 'Long Wire Unit',
    aliases: ['long wire unit', 'big wire unit', 'long unit'],
  },
  {
    key: 'shortWireUnit',
    label: 'Short Wire Unit',
    aliases: ['short wire unit', 'small wire unit', 'short unit'],
  },
];

export const WEIGHT_KEYS = new Set<SheetColumnKey>(
  COLUMNS.filter((c) => c.isWeight).map((c) => c.key)
);

export const SHEET_FIELD_KEYS: SheetColumnKey[] = COLUMNS.map((c) => c.key);

export interface ProductFields {
  // Exact 14 spreadsheet fields
  mfd: string;
  code: string;
  canSize: string;
  capSize: string;
  withoutChemicalWeight: string;
  chemicalWeight: string;
  totalWeight: string;
  shortWire: string;
  longWire: string;
  sleeve: string;
  micron: string;
  wireSize: string;
  canOutSleeve: string;
  canOutWire: string;

  // Extended specification fields (Add/Edit form, Details view, Filters)
  filmSize: string;
  category: string;
  longWireUnit: string;
  shortWireUnit: string;

  // Sticker photo slots (data URLs persisted in IndexedDB)
  stickerPhoto1: string | null;
  stickerPhoto2: string | null;
}

export interface ProductRecord extends ProductFields {
  id: string; // Internal identifier only — never displayed in UI or Excel
  section: SectionId;
  createdAt: string;
  updatedAt: string;
}

export interface SheetDraftRow {
  rowKey: string;
  existingId: string | null; // Links back to existing DB record when loaded or matched
  mfd: string;
  code: string;
  canSize: string;
  capSize: string;
  withoutChemicalWeight: string;
  chemicalWeight: string;
  totalWeight: string;
  shortWire: string;
  longWire: string;
  sleeve: string;
  micron: string;
  wireSize: string;
  canOutSleeve: string;
  canOutWire: string;
}

export function createRecordId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyProduct(
  section: SectionId,
  overrides: Partial<ProductFields> = {}
): ProductRecord {
  const now = new Date().toISOString();
  return {
    id: createRecordId(),
    section,
    mfd: '',
    code: '',
    canSize: '',
    capSize: '',
    withoutChemicalWeight: '',
    chemicalWeight: '',
    totalWeight: '',
    shortWire: '',
    longWire: '',
    sleeve: '',
    micron: '',
    wireSize: '',
    canOutSleeve: '',
    canOutWire: '',
    filmSize: '',
    category: '',
    longWireUnit: 'mm',
    shortWireUnit: 'mm',
    stickerPhoto1: null,
    stickerPhoto2: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function createEmptyDraftRow(overrides: Partial<SheetDraftRow> = {}): SheetDraftRow {
  return {
    rowKey: createRecordId(),
    existingId: null,
    mfd: '',
    code: '',
    canSize: '',
    capSize: '',
    withoutChemicalWeight: '',
    chemicalWeight: '',
    totalWeight: '',
    shortWire: '',
    longWire: '',
    sleeve: '',
    micron: '',
    wireSize: '',
    canOutSleeve: '',
    canOutWire: '',
    ...overrides,
  };
}

export function recordToDraftRow(rec: ProductRecord): SheetDraftRow {
  return {
    rowKey: createRecordId(),
    existingId: rec.id,
    mfd: rec.mfd ?? '',
    code: rec.code ?? '',
    canSize: rec.canSize ?? '',
    capSize: rec.capSize ?? '',
    withoutChemicalWeight: rec.withoutChemicalWeight ?? '',
    chemicalWeight: rec.chemicalWeight ?? '',
    totalWeight: rec.totalWeight ?? '',
    shortWire: rec.shortWire ?? '',
    longWire: rec.longWire ?? '',
    sleeve: rec.sleeve ?? '',
    micron: rec.micron ?? '',
    wireSize: rec.wireSize ?? '',
    canOutSleeve: rec.canOutSleeve ?? '',
    canOutWire: rec.canOutWire ?? '',
  };
}

export function isDraftRowEmpty(row: SheetDraftRow): boolean {
  return SHEET_FIELD_KEYS.every((k) => String(row[k] ?? '').trim() === '');
}

/**
 * Automatically splits a combined "Can / Cap" value (e.g. "40X93 / 40")
 * into separate canSize and capSize fields when capSize is empty.
 * Never overwrites an already-populated capSize.
 */
export function splitCombinedCanCap(
  canValue: string,
  capValue: string
): { canSize: string; capSize: string } {
  const can = String(canValue ?? '').trim();
  const cap = String(capValue ?? '').trim();
  if (!cap && can.includes('/')) {
    const slashIdx = can.indexOf('/');
    const left = can.slice(0, slashIdx).trim();
    const right = can.slice(slashIdx + 1).trim();
    if (left && right) {
      return { canSize: left, capSize: right };
    }
  }
  return { canSize: String(canValue ?? ''), capSize: String(capValue ?? '') };
}

/**
 * Detects whether a MICRON cell contains a complete film size specification
 * such as "5.5X30", "5X37.5", "4X75", or "5.5 x 30 mm".
 */
export function isCompleteFilmSizeSpec(value: string): boolean {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return false;
  return /\d+(\.\d+)?\s*[xX×*]\s*\d+(\.\d+)?/.test(trimmed);
}

/**
 * Parse a strict numeric string without corrupting non-numeric text (e.g. "40-60", "0.5 BIG").
 */
export function parseStrictNumber(raw: string): number | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/,/g, '');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Display weight values strictly with two decimal places while NEVER modifying stored data.
 */
export function formatWeightDisplay(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  const num = parseStrictNumber(trimmed);
  if (num === null) return raw;
  return num.toFixed(2);
}

export function formatCellDisplay(key: SheetColumnKey, raw: string): string {
  if (WEIGHT_KEYS.has(key)) {
    return formatWeightDisplay(raw);
  }
  return raw;
}

export function hasUnroundedWeightPrecision(raw: string): boolean {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return false;
  const num = parseStrictNumber(trimmed);
  if (num === null) return false;
  return trimmed.replace(/,/g, '') !== num.toFixed(2);
}

/**
 * Formats Product Code and MFD together cleanly for search results and subtitles.
 */
export function formatCodeAndMfd(code: string, mfd: string): string {
  const c = code.trim();
  const m = mfd.trim();
  if (c && m) return `${c} · ${m} µF`;
  if (c) return c;
  if (m) return `${m} µF`;
  return 'Untitled Product';
}

export function getDefaultColumnWidths(): Record<SheetColumnKey, number> {
  return COLUMNS.reduce(
    (acc, col) => {
      acc[col.key] = col.defaultWidth;
      return acc;
    },
    {} as Record<SheetColumnKey, number>
  );
}

export function normalizeHeader(header: string): string {
  return String(header ?? '')
    .toLowerCase()
    .replace(/w\/o/g, 'without')
    .replace(/[µμ]/g, 'u')
    .replace(/sleave/g, 'sleeve')
    .replace(/\./g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeCodeKey(code: string): string {
  return String(code ?? '').trim().toLowerCase();
}

/**
 * Smart header auto-mapper for Google Sheets / Excel imports.
 * Recognizes the 14 exact headers, Google Sheets aliases (SLEAVE, SMALL WIRE, BIG WIRE,
 * WITHOUT CHE WT., CHE WT., TOTAL WT., CAN OUT SLEAVE, etc.), and optional extended
 * fields (Film Size, Category, Long/Short Wire Unit).
 * Intentionally ignores Record ID columns so they are never imported or displayed.
 */
export function autoMapHeaders(headers: string[]): Record<number, ImportFieldKey | null> {
  const mapping: Record<number, ImportFieldKey | null> = {};
  const usedKeys = new Set<ImportFieldKey>();

  const allTargets: Array<{ key: ImportFieldKey; label: string; aliases: string[] }> = [
    ...COLUMNS.map((c) => ({ key: c.key, label: c.label, aliases: [...c.aliases] })),
    ...EXTRA_IMPORT_FIELDS.map((e) => ({ key: e.key, label: e.label, aliases: [...e.aliases] })),
  ];

  const targetsBySpecificity = [...allTargets].sort(
    (a, b) => normalizeHeader(b.label).length - normalizeHeader(a.label).length
  );

  const normalizedHeaders = headers.map((h) => normalizeHeader(h));

  // Ignore Record ID columns explicitly
  headers.forEach((_, idx) => {
    const norm = normalizedHeaders[idx];
    if (norm === 'record id' || norm === 'recordid' || norm === 'id') {
      mapping[idx] = null;
    }
  });

  // Pass 1: exact normalized label match
  headers.forEach((_, idx) => {
    if (mapping[idx] !== undefined) return;
    const norm = normalizedHeaders[idx];
    if (!norm) {
      mapping[idx] = null;
      return;
    }
    const exact = targetsBySpecificity.find(
      (t) => !usedKeys.has(t.key) && normalizeHeader(t.label) === norm
    );
    if (exact) {
      mapping[idx] = exact.key;
      usedKeys.add(exact.key);
    }
  });

  // Pass 2: exact normalized alias match
  headers.forEach((_, idx) => {
    if (mapping[idx] !== undefined) return;
    const norm = normalizedHeaders[idx];
    if (!norm) {
      mapping[idx] = null;
      return;
    }
    const aliasMatch = targetsBySpecificity.find(
      (t) => !usedKeys.has(t.key) && t.aliases.some((alias) => normalizeHeader(alias) === norm)
    );
    if (aliasMatch) {
      mapping[idx] = aliasMatch.key;
      usedKeys.add(aliasMatch.key);
    }
  });

  // Pass 3: conservative contains match with disambiguation guards
  headers.forEach((_, idx) => {
    if (mapping[idx] !== undefined) return;
    const norm = normalizedHeaders[idx];
    if (!norm || norm.length < 2) {
      mapping[idx] = null;
      return;
    }

    let bestKey: ImportFieldKey | null = null;
    let bestScore = 0;

    for (const target of targetsBySpecificity) {
      if (usedKeys.has(target.key)) continue;
      const candidates = [target.label, ...target.aliases].map((c) => normalizeHeader(c));
      for (const cand of candidates) {
        if (cand.length < 3) continue;

        // Disambiguation guards
        if (target.key === 'chemicalWeight' && norm.includes('without')) continue;
        if (target.key === 'totalWeight' && (norm.includes('without') || norm.includes('che'))) continue;
        if (target.key === 'sleeve' && norm.includes('can out')) continue;
        if (target.key === 'wireSize' && (norm.includes('can out') || norm.includes('small') || norm.includes('big') || norm.includes('short') || norm.includes('long'))) continue;
        if (target.key === 'longWire' && norm.includes('unit')) continue;
        if (target.key === 'shortWire' && norm.includes('unit')) continue;

        if (norm.includes(cand) || cand.includes(norm)) {
          const score = Math.min(cand.length, norm.length);
          if (score > bestScore) {
            bestScore = score;
            bestKey = target.key;
          }
        }
      }
    }

    if (bestKey && bestScore >= 3) {
      mapping[idx] = bestKey;
      usedKeys.add(bestKey);
    } else {
      mapping[idx] = null;
    }
  });

  return mapping;
}

/**
 * Natural alphanumeric sorter for MFD / Film Size / Category filter options.
 */
export function sortFilterValues(values: string[]): string[] {
  return [...values].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
}
