import {
  ProductRecord,
  SectionId,
  SheetColumnKey,
  createRecordId,
} from '../types/product';
import {
  CanCapWidths,
  EmbeddedSnapshotData,
  loadProductsCanCapWidths,
  normalizeLoadedRecord,
} from './storage';

export interface LexurBackupPayload {
  format: 'lexur-capacitor-backup';
  version: 1;
  exportId: string;
  exportedAt: string;
  records: {
    lexur: ProductRecord[];
    oem: ProductRecord[];
  };
  columnWidths?: Partial<Record<SheetColumnKey, number>>;
  productsCanCapWidths?: CanCapWidths;
}

export interface ParsedBackupResult {
  lexur: ProductRecord[];
  oem: ProductRecord[];
  columnWidths?: Partial<Record<SheetColumnKey, number>>;
  productsCanCapWidths?: CanCapWidths;
  exportedAt: string | null;
}

function getDateStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Safely escapes JSON for embedding inside a <script type="application/json"> tag
 * so product text containing "</script>", "<", ">", or line separators never breaks HTML parsing.
 */
export function safeJsonForScriptTag(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildBackupPayload(
  records: Record<SectionId, ProductRecord[]>,
  columnWidths: Record<SheetColumnKey, number>
): LexurBackupPayload {
  return {
    format: 'lexur-capacitor-backup',
    version: 1,
    exportId: createRecordId(),
    exportedAt: new Date().toISOString(),
    records: {
      lexur: records.lexur,
      oem: records.oem,
    },
    columnWidths: { ...columnWidths },
    productsCanCapWidths: loadProductsCanCapWidths(),
  };
}

/**
 * Downloads a standalone JSON data backup containing both LEXUR and OEM databases,
 * attached sticker photos, and saved column widths.
 */
export function downloadDataBackup(
  records: Record<SectionId, ProductRecord[]>,
  columnWidths: Record<SheetColumnKey, number>
): string {
  const payload = buildBackupPayload(records, columnWidths);
  const filename = `LEXUR-Data-Backup-${getDateStamp()}.json`;
  triggerFileDownload(JSON.stringify(payload, null, 2), filename, 'application/json;charset=utf-8');
  return filename;
}

/**
 * Validates and normalizes an uploaded JSON backup file.
 * Automatically splits legacy combined Can / Cap fields without losing any records.
 */
export function parseAndValidateBackup(rawText: string): ParsedBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid backup format. Expected a LEXUR JSON backup object.');
  }

  const obj = parsed as Record<string, unknown>;
  const recordsContainer =
    obj.records && typeof obj.records === 'object' && !Array.isArray(obj.records)
      ? (obj.records as Record<string, unknown>)
      : obj;

  const rawLexur = recordsContainer.lexur;
  const rawOem = recordsContainer.oem;

  if (!Array.isArray(rawLexur) && !Array.isArray(rawOem)) {
    throw new Error('Backup file does not contain LEXUR or OEM product records.');
  }

  const lexurList = Array.isArray(rawLexur) ? rawLexur : [];
  const oemList = Array.isArray(rawOem) ? rawOem : [];

  const lexur: ProductRecord[] = lexurList
    .filter((item): item is Partial<ProductRecord> & { canCap?: string } =>
      Boolean(item && typeof item === 'object' && !Array.isArray(item))
    )
    .map((item) => normalizeLoadedRecord(item, 'lexur').record);

  const oem: ProductRecord[] = oemList
    .filter((item): item is Partial<ProductRecord> & { canCap?: string } =>
      Boolean(item && typeof item === 'object' && !Array.isArray(item))
    )
    .map((item) => normalizeLoadedRecord(item, 'oem').record);

  const sortByCreated = (a: ProductRecord, b: ProductRecord) =>
    a.createdAt.localeCompare(b.createdAt);
  lexur.sort(sortByCreated);
  oem.sort(sortByCreated);

  const columnWidths =
    obj.columnWidths && typeof obj.columnWidths === 'object' && !Array.isArray(obj.columnWidths)
      ? (obj.columnWidths as Partial<Record<SheetColumnKey, number>>)
      : undefined;

  let productsCanCapWidths: CanCapWidths | undefined;
  if (
    obj.productsCanCapWidths &&
    typeof obj.productsCanCapWidths === 'object' &&
    !Array.isArray(obj.productsCanCapWidths)
  ) {
    const rawW = obj.productsCanCapWidths as Partial<CanCapWidths>;
    if (typeof rawW.canSize === 'number' && typeof rawW.capSize === 'number') {
      productsCanCapWidths = {
        canSize: Math.max(144, Math.min(420, Math.round(rawW.canSize))),
        capSize: Math.max(140, Math.min(420, Math.round(rawW.capSize))),
      };
    }
  }

  const exportedAt = typeof obj.exportedAt === 'string' ? obj.exportedAt : null;

  return { lexur, oem, columnWidths, productsCanCapWidths, exportedAt };
}

/**
 * Reads embedded stock data when the app is opened from a downloaded standalone HTML file.
 */
export function getEmbeddedSnapshot(): EmbeddedSnapshotData | null {
  if (typeof document === 'undefined') return null;
  const el = document.getElementById('lexur-embedded-data');
  if (!el) return null;
  const raw = el.textContent?.trim();
  if (!raw || raw === 'null') return null;
  try {
    const parsed = JSON.parse(raw) as Partial<EmbeddedSnapshotData>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.records ||
      typeof parsed.exportId !== 'string' ||
      typeof parsed.exportedAt !== 'string'
    ) {
      return null;
    }
    return {
      exportId: parsed.exportId,
      exportedAt: parsed.exportedAt,
      records: {
        lexur: Array.isArray(parsed.records.lexur) ? parsed.records.lexur : [],
        oem: Array.isArray(parsed.records.oem) ? parsed.records.oem : [],
      },
      columnWidths: parsed.columnWidths,
      productsCanCapWidths: parsed.productsCanCapWidths,
    };
  } catch {
    return null;
  }
}

/**
 * Downloads the complete working website as a single standalone offline HTML file
 * with all CSS, JS, calculations, SheetJS Excel engine, and existing stock data embedded.
 * Works both online (fetches ./standalone-app.html) and inside an already-downloaded file:// app.
 */
export async function downloadStandaloneWebApp(
  records: Record<SectionId, ProductRecord[]>,
  columnWidths: Record<SheetColumnKey, number>
): Promise<string> {
  const payload = buildBackupPayload(records, columnWidths);
  const safeEmbeddedJson = safeJsonForScriptTag(payload);
  const filename = `LEXUR-Capacitor-Manager-${getDateStamp()}.html`;

  const inlineCssEl = document.getElementById('lexur-inline-css');
  const inlineJsEl = document.getElementById('lexur-inline-js');

  let finalHtml: string;

  if (inlineCssEl && inlineJsEl) {
    // Already running inside a standalone offline HTML file — rebuild directly without fetch (works on file://).
    const cssText = inlineCssEl.textContent ?? '';
    const jsText = inlineJsEl.textContent ?? '';
    finalHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>LEXUR | Capacitor Specification Management System</title>
    <meta name="description" content="Standalone offline capacitor specification management system for LEXUR and OEM product lines." />
    <meta name="lexur-standalone" content="true" />
    <style id="lexur-inline-css">${cssText}</style>
  </head>
  <body class="bg-[#F8F7F4] text-[#1E242B] antialiased">
    <div id="root"></div>
    <script id="lexur-embedded-data" type="application/json">${safeEmbeddedJson}</script>
    <script id="lexur-inline-js">${jsText}</script>
  </body>
</html>
`;
  } else {
    const response = await fetch('./standalone-app.html', { cache: 'no-store' });
    if (!response.ok) {
      throw new Error('Could not load standalone offline web bundle. Please rebuild and try again.');
    }
    const templateHtml = await response.text();
    const markerRegex = /<script id="lexur-embedded-data" type="application\/json">[\s\S]*?<\/script>/;
    if (!markerRegex.test(templateHtml)) {
      throw new Error('Standalone HTML template is missing its embedded data section.');
    }
    finalHtml = templateHtml.replace(
      markerRegex,
      () => `<script id="lexur-embedded-data" type="application/json">${safeEmbeddedJson}</script>`
    );
  }

  triggerFileDownload(finalHtml, filename, 'text/html;charset=utf-8');
  return filename;
}
