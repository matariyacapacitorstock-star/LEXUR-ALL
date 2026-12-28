import {
  ProductRecord,
  SectionId,
  SheetColumnKey,
  createEmptyProduct,
  getDefaultColumnWidths,
  splitCombinedCanCap,
  COLUMNS,
} from '../types/product';

const DB_NAME = 'lexur_spec_management_db';
const DB_VERSION = 1;
const STORE_RECORDS = 'products';
const WIDTHS_KEY = 'lexur_column_widths_v3';
export const PRODUCTS_COL_WIDTHS_KEY = 'lexur_products_can_cap_widths_v1';
const LOCAL_UPDATED_AT_KEY = 'lexur_local_updated_at_v1';
const SEEDED_EXPORT_ID_KEY = 'lexur_seeded_export_id_v1';

export interface CanCapWidths {
  canSize: number;
  capSize: number;
}

export interface EmbeddedSnapshotData {
  exportId: string;
  exportedAt: string;
  records: {
    lexur: Array<Partial<ProductRecord> & { canCap?: string }>;
    oem: Array<Partial<ProductRecord> & { canCap?: string }>;
  };
  columnWidths?: Partial<Record<SheetColumnKey, number>>;
  productsCanCapWidths?: Partial<CanCapWidths>;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RECORDS)) {
        const store = db.createObjectStore(STORE_RECORDS, { keyPath: 'id' });
        store.createIndex('by_section', 'section', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open database'));
  });
}

export function normalizeLoadedRecord(
  item: Partial<ProductRecord> & { canCap?: string },
  fallbackSection: SectionId
): { record: ProductRecord; migrated: boolean } {
  const section: SectionId = item.section === 'oem' ? 'oem' : item.section === 'lexur' ? 'lexur' : fallbackSection;
  const base = createEmptyProduct(section);
  const rawCan =
    item.canSize !== undefined && item.canSize !== null && String(item.canSize).trim() !== ''
      ? String(item.canSize)
      : item.canCap !== undefined && item.canCap !== null
      ? String(item.canCap)
      : '';
  const rawCap = item.capSize !== undefined && item.capSize !== null ? String(item.capSize) : '';
  const split = splitCombinedCanCap(rawCan, rawCap);
  const migrated = split.canSize !== rawCan || split.capSize !== rawCap || Boolean(item.canCap);

  const record: ProductRecord = {
    ...base,
    id: typeof item.id === 'string' && item.id ? item.id : base.id,
    section,
    mfd: item.mfd !== undefined && item.mfd !== null ? String(item.mfd) : '',
    code: item.code !== undefined && item.code !== null ? String(item.code) : '',
    canSize: split.canSize,
    capSize: split.capSize,
    withoutChemicalWeight:
      item.withoutChemicalWeight !== undefined && item.withoutChemicalWeight !== null
        ? String(item.withoutChemicalWeight)
        : '',
    chemicalWeight:
      item.chemicalWeight !== undefined && item.chemicalWeight !== null
        ? String(item.chemicalWeight)
        : '',
    totalWeight:
      item.totalWeight !== undefined && item.totalWeight !== null ? String(item.totalWeight) : '',
    shortWire: item.shortWire !== undefined && item.shortWire !== null ? String(item.shortWire) : '',
    longWire: item.longWire !== undefined && item.longWire !== null ? String(item.longWire) : '',
    sleeve: item.sleeve !== undefined && item.sleeve !== null ? String(item.sleeve) : '',
    micron: item.micron !== undefined && item.micron !== null ? String(item.micron) : '',
    wireSize: item.wireSize !== undefined && item.wireSize !== null ? String(item.wireSize) : '',
    canOutSleeve:
      item.canOutSleeve !== undefined && item.canOutSleeve !== null ? String(item.canOutSleeve) : '',
    canOutWire:
      item.canOutWire !== undefined && item.canOutWire !== null ? String(item.canOutWire) : '',
    filmSize: item.filmSize !== undefined && item.filmSize !== null ? String(item.filmSize) : '',
    category: item.category !== undefined && item.category !== null ? String(item.category) : '',
    longWireUnit:
      item.longWireUnit !== undefined && item.longWireUnit !== null && item.longWireUnit !== ''
        ? String(item.longWireUnit)
        : 'mm',
    shortWireUnit:
      item.shortWireUnit !== undefined && item.shortWireUnit !== null && item.shortWireUnit !== ''
        ? String(item.shortWireUnit)
        : 'mm',
    stickerPhoto1: typeof item.stickerPhoto1 === 'string' && item.stickerPhoto1 ? item.stickerPhoto1 : null,
    stickerPhoto2: typeof item.stickerPhoto2 === 'string' && item.stickerPhoto2 ? item.stickerPhoto2 : null,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : base.createdAt,
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : base.updatedAt,
  };
  return { record, migrated };
}

function sanitizeColumnWidths(
  raw?: Partial<Record<SheetColumnKey, number>>
): Record<SheetColumnKey, number> {
  const defaults = getDefaultColumnWidths();
  const result = { ...defaults };
  if (!raw) return result;
  for (const col of COLUMNS) {
    const w = raw?.[col.key];
    if (typeof w === 'number' && Number.isFinite(w)) {
      result[col.key] = Math.max(col.minWidth, Math.min(520, Math.round(w)));
    }
  }
  return result;
}

export function loadProductsCanCapWidths(): CanCapWidths {
  try {
    const raw = localStorage.getItem(PRODUCTS_COL_WIDTHS_KEY);
    if (!raw) return { canSize: 160, capSize: 156 };
    const parsed = JSON.parse(raw) as Partial<CanCapWidths>;
    return {
      canSize:
        typeof parsed.canSize === 'number' && Number.isFinite(parsed.canSize)
          ? Math.max(144, Math.min(420, Math.round(parsed.canSize)))
          : 160,
      capSize:
        typeof parsed.capSize === 'number' && Number.isFinite(parsed.capSize)
          ? Math.max(140, Math.min(420, Math.round(parsed.capSize)))
          : 156,
    };
  } catch {
    return { canSize: 160, capSize: 156 };
  }
}

export function saveProductsCanCapWidths(widths: CanCapWidths): void {
  try {
    localStorage.setItem(PRODUCTS_COL_WIDTHS_KEY, JSON.stringify(widths));
  } catch {
    // Ignore storage errors
  }
}

export function setLocalUpdatedAt(isoTimestamp: string): void {
  try {
    localStorage.setItem(LOCAL_UPDATED_AT_KEY, isoTimestamp);
  } catch {
    // Ignore storage errors
  }
}

function getLocalUpdatedAt(): string | null {
  try {
    return localStorage.getItem(LOCAL_UPDATED_AT_KEY);
  } catch {
    return null;
  }
}

function getSeededExportId(): string | null {
  try {
    return localStorage.getItem(SEEDED_EXPORT_ID_KEY);
  } catch {
    return null;
  }
}

function setSeededExportId(exportId: string): void {
  try {
    localStorage.setItem(SEEDED_EXPORT_ID_KEY, exportId);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Loads all records from IndexedDB separated into LEXUR and OEM arrays.
 * Automatically seeds from an embedded standalone HTML snapshot when opening on a new PC
 * or when opening a newer downloaded snapshot without newer local edits.
 * Never inserts dummy records — returns empty arrays when no real data has been saved yet.
 */
export async function loadAllSectionRecords(
  embeddedSnapshot?: EmbeddedSnapshotData | null
): Promise<{
  lexur: ProductRecord[];
  oem: ProductRecord[];
  seededFromEmbedded: boolean;
  restoredColumnWidths?: Record<SheetColumnKey, number>;
}> {
  let lexur: ProductRecord[] = [];
  let oem: ProductRecord[] = [];
  let lexurMigrated = false;
  let oemMigrated = false;

  try {
    const db = await openDB();
    const loaded = await new Promise<{
      lexur: ProductRecord[];
      oem: ProductRecord[];
      lexurMigrated: boolean;
      oemMigrated: boolean;
    }>((resolve, reject) => {
      const tx = db.transaction(STORE_RECORDS, 'readonly');
      const store = tx.objectStore(STORE_RECORDS);
      const req = store.getAll();
      req.onsuccess = () => {
        const all = (req.result ?? []) as Array<Partial<ProductRecord> & { canCap?: string }>;
        const nextLexur: ProductRecord[] = [];
        const nextOem: ProductRecord[] = [];
        let lMig = false;
        let oMig = false;
        for (const item of all) {
          const { record, migrated } = normalizeLoadedRecord(item, 'lexur');
          if (record.section === 'oem') {
            nextOem.push(record);
            if (migrated) oMig = true;
          } else {
            nextLexur.push(record);
            if (migrated) lMig = true;
          }
        }
        const sortByCreated = (a: ProductRecord, b: ProductRecord) =>
          a.createdAt.localeCompare(b.createdAt);
        nextLexur.sort(sortByCreated);
        nextOem.sort(sortByCreated);
        resolve({ lexur: nextLexur, oem: nextOem, lexurMigrated: lMig, oemMigrated: oMig });
      };
      req.onerror = () => reject(req.error ?? new Error('Read failed'));
    });
    lexur = loaded.lexur;
    oem = loaded.oem;
    lexurMigrated = loaded.lexurMigrated;
    oemMigrated = loaded.oemMigrated;
  } catch {
    // Fallback to localStorage if IndexedDB is blocked
    try {
      const lexurRaw = localStorage.getItem('lexur_section_records_v3');
      const oemRaw = localStorage.getItem('oem_section_records_v3');
      lexur = lexurRaw
        ? (JSON.parse(lexurRaw) as Array<Partial<ProductRecord> & { canCap?: string }>).map((i) => {
            const { record, migrated } = normalizeLoadedRecord(i, 'lexur');
            if (migrated) lexurMigrated = true;
            return record;
          })
        : [];
      oem = oemRaw
        ? (JSON.parse(oemRaw) as Array<Partial<ProductRecord> & { canCap?: string }>).map((i) => {
            const { record, migrated } = normalizeLoadedRecord(i, 'oem');
            if (migrated) oemMigrated = true;
            return record;
          })
        : [];
    } catch {
      lexur = [];
      oem = [];
    }
  }

  // Check whether an embedded standalone HTML snapshot should initialize local storage.
  if (embeddedSnapshot) {
    const seededId = getSeededExportId();
    const localUpdatedAt = getLocalUpdatedAt();
    const isLocalEmpty = lexur.length === 0 && oem.length === 0;
    const isNewSnapshot = seededId !== embeddedSnapshot.exportId;
    const isSnapshotNewerThanLocal =
      !localUpdatedAt || embeddedSnapshot.exportedAt > localUpdatedAt;

    if (isNewSnapshot && (isLocalEmpty || isSnapshotNewerThanLocal)) {
      const seededLexur = (embeddedSnapshot.records.lexur ?? []).map(
        (item) => normalizeLoadedRecord(item, 'lexur').record
      );
      const seededOem = (embeddedSnapshot.records.oem ?? []).map(
        (item) => normalizeLoadedRecord(item, 'oem').record
      );
      const sortByCreated = (a: ProductRecord, b: ProductRecord) =>
        a.createdAt.localeCompare(b.createdAt);
      seededLexur.sort(sortByCreated);
      seededOem.sort(sortByCreated);

      await Promise.all([
        saveSectionRecords('lexur', seededLexur, embeddedSnapshot.exportedAt),
        saveSectionRecords('oem', seededOem, embeddedSnapshot.exportedAt),
      ]);

      let restoredColumnWidths: Record<SheetColumnKey, number> | undefined;
      if (embeddedSnapshot.columnWidths) {
        restoredColumnWidths = sanitizeColumnWidths(embeddedSnapshot.columnWidths);
        saveColumnWidths(restoredColumnWidths);
      }
      if (embeddedSnapshot.productsCanCapWidths) {
        const cur = loadProductsCanCapWidths();
        saveProductsCanCapWidths({
          canSize:
            typeof embeddedSnapshot.productsCanCapWidths.canSize === 'number'
              ? Math.max(144, Math.min(420, Math.round(embeddedSnapshot.productsCanCapWidths.canSize)))
              : cur.canSize,
          capSize:
            typeof embeddedSnapshot.productsCanCapWidths.capSize === 'number'
              ? Math.max(140, Math.min(420, Math.round(embeddedSnapshot.productsCanCapWidths.capSize)))
              : cur.capSize,
        });
      }

      setSeededExportId(embeddedSnapshot.exportId);
      setLocalUpdatedAt(embeddedSnapshot.exportedAt);

      return {
        lexur: seededLexur,
        oem: seededOem,
        seededFromEmbedded: true,
        restoredColumnWidths,
      };
    }
  }

  if (lexurMigrated) {
    void saveSectionRecords('lexur', lexur);
  }
  if (oemMigrated) {
    void saveSectionRecords('oem', oem);
  }

  return { lexur, oem, seededFromEmbedded: false };
}

/**
 * Replaces the stored records for a single section (LEXUR or OEM) without touching the other section.
 */
export async function saveSectionRecords(
  section: SectionId,
  records: ProductRecord[],
  updatedAtOverride?: string
): Promise<void> {
  const timestamp = updatedAtOverride ?? new Date().toISOString();
  setLocalUpdatedAt(timestamp);

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_RECORDS, 'readwrite');
      const store = tx.objectStore(STORE_RECORDS);
      const index = store.index('by_section');
      const keyReq = index.getAllKeys(IDBKeyRange.only(section));

      keyReq.onsuccess = () => {
        const existingKeys = keyReq.result ?? [];
        const nextIds = new Set(records.map((r) => r.id));

        // Delete records removed from this section
        for (const key of existingKeys) {
          if (!nextIds.has(String(key))) {
            store.delete(key);
          }
        }
        // Upsert current records cleanly
        for (const rec of records) {
          store.put({ ...rec, section });
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Write failed'));
    });
  } catch {
    // Fallback to localStorage
    try {
      localStorage.setItem(`${section}_section_records_v3`, JSON.stringify(records));
    } catch {
      // Ignore quota errors
    }
  }
}

export function loadColumnWidths(): Record<SheetColumnKey, number> {
  try {
    const raw = localStorage.getItem(WIDTHS_KEY);
    if (!raw) return getDefaultColumnWidths();
    return sanitizeColumnWidths(JSON.parse(raw) as Partial<Record<SheetColumnKey, number>>);
  } catch {
    return getDefaultColumnWidths();
  }
}

export function saveColumnWidths(widths: Record<SheetColumnKey, number>): void {
  try {
    localStorage.setItem(WIDTHS_KEY, JSON.stringify(widths));
  } catch {
    // Ignore storage errors
  }
}
