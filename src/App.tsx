import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { ActiveView, TopBar } from './components/TopBar';
import { ProductsView, SectionFilterState } from './components/ProductsView';
import { SpreadsheetGrid } from './components/SpreadsheetGrid';
import { ProductFormView } from './components/ProductFormView';
import { ProductDetailDrawer } from './components/ProductDetailDrawer';
import { ExcelImportModal } from './components/ExcelImportModal';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { ConfirmRestoreModal } from './components/ConfirmRestoreModal';
import { ImageLightbox } from './components/ImageLightbox';
import {
  COLUMNS,
  ProductFields,
  ProductRecord,
  SectionId,
  SheetColumnKey,
  SheetDraftRow,
  createEmptyDraftRow,
  createEmptyProduct,
  getDefaultColumnWidths,
  isCompleteFilmSizeSpec,
  isDraftRowEmpty,
  normalizeCodeKey,
  recordToDraftRow,
  sortFilterValues,
  splitCombinedCanCap,
} from './types/product';
import {
  downloadExcelTemplate,
  exportRecordsToCSV,
  exportRecordsToExcel,
} from './utils/excel';
import {
  ParsedBackupResult,
  downloadDataBackup,
  downloadStandaloneWebApp,
  getEmbeddedSnapshot,
  parseAndValidateBackup,
} from './utils/backup';
import {
  loadAllSectionRecords,
  loadColumnWidths,
  saveColumnWidths,
  saveProductsCanCapWidths,
  saveSectionRecords,
} from './utils/storage';

const MAX_HISTORY = 40;

const EMPTY_FILTERS: SectionFilterState = {
  codeValues: [],
  mfdValues: [],
  micronValues: [],
  canSizeValues: [],
  capSizeValues: [],
};

interface ToastState {
  id: number;
  message: string;
  isError?: boolean;
}

export default function App() {
  const [section, setSection] = useState<SectionId>('lexur');
  const [activeView, setActiveView] = useState<ActiveView>('products');
  const [isLoaded, setIsLoaded] = useState(false);

  // Separate databases for LEXUR and OEM
  const [dbRecords, setDbRecords] = useState<Record<SectionId, ProductRecord[]>>({
    lexur: [],
    oem: [],
  });

  // Independent filter states for LEXUR and OEM
  const [filtersBySection, setFiltersBySection] = useState<
    Record<SectionId, SectionFilterState>
  >({
    lexur: { ...EMPTY_FILTERS },
    oem: { ...EMPTY_FILTERS },
  });

  // Independent bulk spreadsheet draft rows for LEXUR and OEM
  const [draftsBySection, setDraftsBySection] = useState<Record<SectionId, SheetDraftRow[]>>({
    lexur: Array.from({ length: 10 }, () => createEmptyDraftRow()),
    oem: Array.from({ length: 10 }, () => createEmptyDraftRow()),
  });

  // Independent Undo/Redo stacks per section for the bulk spreadsheet
  const [pastBySection, setPastBySection] = useState<Record<SectionId, SheetDraftRow[][]>>({
    lexur: [],
    oem: [],
  });
  const [futureBySection, setFutureBySection] = useState<Record<SectionId, SheetDraftRow[][]>>({
    lexur: [],
    oem: [],
  });

  const [columnWidths, setColumnWidths] = useState<Record<SheetColumnKey, number>>(() =>
    loadColumnWidths()
  );

  // Modals / Drawers
  const [editingRecord, setEditingRecord] = useState<ProductRecord | null>(null);
  const [detailRecordId, setDetailRecordId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProductRecord | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isDownloadingWeb, setIsDownloadingWeb] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    fileName: string;
    data: ParsedBackupResult;
  } | null>(null);
  const [restoreVersion, setRestoreVersion] = useState(0);
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const draftsRef = useRef(draftsBySection);
  draftsRef.current = draftsBySection;
  const pastRef = useRef(pastBySection);
  pastRef.current = pastBySection;
  const futureRef = useRef(futureBySection);
  futureRef.current = futureBySection;

  const showToast = useCallback((message: string, isError = false) => {
    const id = Date.now();
    setToast({ id, message, isError });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3600);
  }, []);

  // Load persisted IndexedDB records once on mount (seeds automatically when opened from a downloaded standalone HTML file)
  useEffect(() => {
    let cancelled = false;
    const embedded = getEmbeddedSnapshot();
    loadAllSectionRecords(embedded).then((loaded) => {
      if (cancelled) return;
      setDbRecords({ lexur: loaded.lexur, oem: loaded.oem });
      if (loaded.restoredColumnWidths) {
        setColumnWidths(loaded.restoredColumnWidths);
      }
      if (loaded.seededFromEmbedded) {
        setRestoreVersion((v) => v + 1);
        const total = loaded.lexur.length + loaded.oem.length;
        if (total > 0) {
          showToast(
            `Loaded ${loaded.lexur.length} LEXUR & ${loaded.oem.length} OEM records from offline file.`
          );
        }
      }
      setIsLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  useEffect(() => {
    saveColumnWidths(columnWidths);
  }, [columnWidths]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const currentRecords = dbRecords[section];
  const currentFilters = filtersBySection[section];
  const currentDrafts = draftsBySection[section];
  const currentPast = pastBySection[section];
  const currentFuture = futureBySection[section];

  const persistSection = useCallback((targetSection: SectionId, next: ProductRecord[]) => {
    setDbRecords((prev) => ({ ...prev, [targetSection]: next }));
    void saveSectionRecords(targetSection, next);
  }, []);

  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    currentRecords.forEach((r) => {
      if (r.category.trim()) set.add(r.category.trim());
    });
    return sortFilterValues(Array.from(set));
  }, [currentRecords]);

  // Spreadsheet Draft Commit Helper (with Undo/Redo history)
  const commitDraftRows = useCallback((targetSection: SectionId, nextRows: SheetDraftRow[]) => {
    const prevRows = draftsRef.current[targetSection];
    setDraftsBySection((prev) => ({ ...prev, [targetSection]: nextRows }));
    setPastBySection((prev) => ({
      ...prev,
      [targetSection]: [...prev[targetSection].slice(-(MAX_HISTORY - 1)), prevRows],
    }));
    setFutureBySection((prev) => ({ ...prev, [targetSection]: [] }));
  }, []);

  const handleUndo = useCallback(() => {
    const stack = pastRef.current[section];
    if (stack.length === 0) return;
    const previous = stack[stack.length - 1];
    const current = draftsRef.current[section];
    setPastBySection((p) => ({ ...p, [section]: stack.slice(0, -1) }));
    setFutureBySection((f) => ({
      ...f,
      [section]: [current, ...f[section].slice(0, MAX_HISTORY - 1)],
    }));
    setDraftsBySection((d) => ({ ...d, [section]: previous }));
    showToast('Undid last spreadsheet change.');
  }, [section, showToast]);

  const handleRedo = useCallback(() => {
    const stack = futureRef.current[section];
    if (stack.length === 0) return;
    const next = stack[0];
    const current = draftsRef.current[section];
    setFutureBySection((f) => ({ ...f, [section]: stack.slice(1) }));
    setPastBySection((p) => ({
      ...p,
      [section]: [...p[section].slice(-(MAX_HISTORY - 1)), current],
    }));
    setDraftsBySection((d) => ({ ...d, [section]: next }));
    showToast('Redid spreadsheet change.');
  }, [section, showToast]);

  const handleUpdateCell = useCallback(
    (rowIndex: number, key: SheetColumnKey, value: string) => {
      const prev = draftsRef.current[section];
      if (!prev[rowIndex] || prev[rowIndex][key] === value) return;
      const next = [...prev];
      next[rowIndex] = { ...next[rowIndex], [key]: value };
      commitDraftRows(section, next);
    },
    [commitDraftRows, section]
  );

  const handlePasteMatrix = useCallback(
    (startRow: number, startCol: number, matrix: string[][]) => {
      const prev = draftsRef.current[section];
      const next = prev.map((r) => ({ ...r }));
      let addedRows = 0;

      const requiredLen = startRow + matrix.length;
      if (requiredLen > next.length) {
        addedRows = requiredLen - next.length;
        while (next.length < requiredLen) {
          next.push(createEmptyDraftRow());
        }
      }

      for (let dr = 0; dr < matrix.length; dr++) {
        const vals = matrix[dr];
        const targetRow = startRow + dr;
        for (let dc = 0; dc < vals.length; dc++) {
          const targetCol = startCol + dc;
          if (targetCol >= COLUMNS.length) break;
          const key = COLUMNS[targetCol].key;
          next[targetRow][key] = vals[dc] ?? '';
        }
      }

      commitDraftRows(section, next);
      const pastedCols = matrix.reduce((m, r) => Math.max(m, r.length), 0);
      const suffix = addedRows > 0 ? ` (${addedRows} new rows added)` : '';
      showToast(`Pasted ${matrix.length} rows × ${pastedCols} columns${suffix}.`);
    },
    [commitDraftRows, section, showToast]
  );

  const handleClearRange = useCallback(
    (minRow: number, maxRow: number, minCol: number, maxCol: number) => {
      const prev = draftsRef.current[section];
      const next = prev.map((r) => ({ ...r }));
      for (let r = minRow; r <= maxRow; r++) {
        if (!next[r]) continue;
        for (let c = minCol; c <= maxCol; c++) {
          const col = COLUMNS[c];
          if (col) next[r][col.key] = '';
        }
      }
      commitDraftRows(section, next);
    },
    [commitDraftRows, section]
  );

  const handleAddRows = useCallback(
    (count: number) => {
      const next = [
        ...draftsRef.current[section],
        ...Array.from({ length: count }, () => createEmptyDraftRow()),
      ];
      commitDraftRows(section, next);
    },
    [commitDraftRows, section]
  );

  const handleDeleteRows = useCallback(
    (rowIndices: number[]) => {
      const set = new Set(rowIndices);
      const next = draftsRef.current[section].filter((_, idx) => !set.has(idx));
      commitDraftRows(section, next);
      showToast(`Removed ${rowIndices.length} ${rowIndices.length === 1 ? 'row' : 'rows'} from grid.`);
    },
    [commitDraftRows, section, showToast]
  );

  const handleClearGrid = useCallback(() => {
    commitDraftRows(section, []);
    showToast('Cleared spreadsheet grid.');
  }, [commitDraftRows, section, showToast]);

  const handleLoadExistingIntoGrid = useCallback(() => {
    const loaded = currentRecords.map((rec) => recordToDraftRow(rec));
    if (loaded.length === 0) {
      showToast(`No saved ${section.toUpperCase()} products to load yet.`);
      return;
    }
    commitDraftRows(section, loaded);
    showToast(`Loaded ${loaded.length} existing ${section.toUpperCase()} products into grid.`);
  }, [commitDraftRows, currentRecords, section, showToast]);

  /**
   * Saves all non-empty rows from the Bulk Spreadsheet draft into the active section DB.
   * Matches existing products by internal existingId first, then by Product Code,
   * preserving unrelated fields (Category, Film Size, Units, Sticker Photos, internal IDs).
   */
  const handleSaveAllToDatabase = useCallback(() => {
    const draftRows = draftsRef.current[section].filter((r) => !isDraftRowEmpty(r));
    if (draftRows.length === 0) {
      showToast('No entered rows to save.');
      return;
    }

    const now = new Date().toISOString();
    const nextDb = currentRecords.map((r) => ({ ...r }));
    const indexById = new Map<string, number>();
    const indexByCode = new Map<string, number>();

    nextDb.forEach((rec, idx) => {
      indexById.set(rec.id, idx);
      const ck = normalizeCodeKey(rec.code);
      if (ck && !indexByCode.has(ck)) indexByCode.set(ck, idx);
    });

    let updatedCount = 0;
    let createdCount = 0;
    const updatedDrafts = draftsRef.current[section].map((r) => ({ ...r }));

    draftRows.forEach((row) => {
      const ck = normalizeCodeKey(row.code);
      let targetIdx: number | undefined = row.existingId ? indexById.get(row.existingId) : undefined;
      if (targetIdx === undefined && ck) {
        targetIdx = indexByCode.get(ck);
      }

      if (targetIdx !== undefined) {
        const current = nextDb[targetIdx];
        const nextRec: ProductRecord = {
          ...current,
          updatedAt: now,
        };
        COLUMNS.forEach((col) => {
          nextRec[col.key] = row[col.key] ?? '';
        });
        const splitExisting = splitCombinedCanCap(nextRec.canSize, nextRec.capSize);
        nextRec.canSize = splitExisting.canSize;
        nextRec.capSize = splitExisting.capSize;
        if (!nextRec.filmSize && isCompleteFilmSizeSpec(row.micron)) {
          nextRec.filmSize = row.micron.trim();
        }
        nextDb[targetIdx] = nextRec;
        updatedCount++;
        const dr = updatedDrafts.find((d) => d.rowKey === row.rowKey);
        if (dr) {
          dr.existingId = nextRec.id;
          dr.canSize = nextRec.canSize;
          dr.capSize = nextRec.capSize;
        }
      } else {
        const created = createEmptyProduct(section);
        COLUMNS.forEach((col) => {
          created[col.key] = row[col.key] ?? '';
        });
        const splitNew = splitCombinedCanCap(created.canSize, created.capSize);
        created.canSize = splitNew.canSize;
        created.capSize = splitNew.capSize;
        if (isCompleteFilmSizeSpec(row.micron)) {
          created.filmSize = row.micron.trim();
        }
        nextDb.push(created);
        const newIdx = nextDb.length - 1;
        indexById.set(created.id, newIdx);
        if (ck) indexByCode.set(ck, newIdx);
        createdCount++;
        const dr = updatedDrafts.find((d) => d.rowKey === row.rowKey);
        if (dr) {
          dr.existingId = created.id;
          dr.canSize = created.canSize;
          dr.capSize = created.capSize;
        }
      }
    });

    persistSection(section, nextDb);
    setDraftsBySection((prev) => ({ ...prev, [section]: updatedDrafts }));
    showToast(
      `Saved to ${section.toUpperCase()}: ${createdCount} added, ${updatedCount} updated.`
    );
  }, [currentRecords, persistSection, section, showToast]);

  // Add / Edit Product Form Save
  const handleSaveFormProduct = useCallback(
    (fields: ProductFields, existingId: string | null) => {
      const now = new Date().toISOString();
      const next = [...currentRecords];

      if (existingId) {
        const idx = next.findIndex((r) => r.id === existingId);
        if (idx !== -1) {
          next[idx] = { ...next[idx], ...fields, section, updatedAt: now };
          persistSection(section, next);
          showToast(`Updated ${fields.code || 'product'} in ${section.toUpperCase()}.`);
        }
      } else {
        const created = createEmptyProduct(section, fields);
        next.push(created);
        persistSection(section, next);
        showToast(`Added ${fields.code || 'product'} to ${section.toUpperCase()}.`);
      }

      setEditingRecord(null);
      setActiveView('products');
    },
    [currentRecords, persistSection, section, showToast]
  );

  const handleConfirmDelete = useCallback(() => {
    if (!pendingDelete) return;
    const targetSection = pendingDelete.section;
    const next = dbRecords[targetSection].filter((r) => r.id !== pendingDelete.id);
    persistSection(targetSection, next);
    if (detailRecordId === pendingDelete.id) setDetailRecordId(null);
    showToast(`Deleted ${pendingDelete.code || 'product'} permanently.`);
    setPendingDelete(null);
  }, [dbRecords, detailRecordId, pendingDelete, persistSection, showToast]);

  const handleUpdatePhotoFromDetails = useCallback(
    (id: string, slot: 'stickerPhoto1' | 'stickerPhoto2', dataUrl: string | null) => {
      const now = new Date().toISOString();
      const next = currentRecords.map((r) =>
        r.id === id ? { ...r, [slot]: dataUrl, updatedAt: now } : r
      );
      persistSection(section, next);
      showToast(dataUrl ? 'Updated sticker photo.' : 'Removed sticker photo.');
    },
    [currentRecords, persistSection, section, showToast]
  );

  const handleConfirmImport = useCallback(
    (
      nextRecords: ProductRecord[],
      summary: { updatedCount: number; createdCount: number; fileName: string }
    ) => {
      persistSection(section, nextRecords);
      showToast(
        `Imported ${summary.fileName}: ${summary.createdCount} added, ${summary.updatedCount} updated in ${section.toUpperCase()}.`
      );
    },
    [persistSection, section, showToast]
  );

  const handleDownloadWeb = useCallback(async () => {
    if (isDownloadingWeb) return;
    setIsDownloadingWeb(true);
    try {
      const filename = await downloadStandaloneWebApp(dbRecords, columnWidths);
      showToast(
        `Downloaded standalone web file: ${filename} (${dbRecords.lexur.length} LEXUR, ${dbRecords.oem.length} OEM records).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to download standalone HTML file.';
      showToast(msg, true);
    } finally {
      setIsDownloadingWeb(false);
    }
  }, [columnWidths, dbRecords, isDownloadingWeb, showToast]);

  const handleDownloadBackup = useCallback(() => {
    try {
      const filename = downloadDataBackup(dbRecords, columnWidths);
      showToast(
        `Downloaded backup: ${filename} (${dbRecords.lexur.length} LEXUR, ${dbRecords.oem.length} OEM records).`
      );
    } catch {
      showToast('Failed to download data backup.', true);
    }
  }, [columnWidths, dbRecords, showToast]);

  const handleSelectRestoreFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const data = parseAndValidateBackup(text);
        setPendingRestore({ fileName: file.name, data });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not read backup file.';
        showToast(msg, true);
      }
    },
    [showToast]
  );

  const handleConfirmRestore = useCallback(() => {
    if (!pendingRestore) return;
    const { data, fileName } = pendingRestore;
    const nextLexur = data.lexur;
    const nextOem = data.oem;

    setDbRecords({ lexur: nextLexur, oem: nextOem });
    void saveSectionRecords('lexur', nextLexur);
    void saveSectionRecords('oem', nextOem);

    if (data.columnWidths) {
      const nextWidths = { ...getDefaultColumnWidths() };
      COLUMNS.forEach((col) => {
        const w = data.columnWidths?.[col.key];
        if (typeof w === 'number' && Number.isFinite(w)) {
          nextWidths[col.key] = Math.max(col.minWidth, Math.min(520, Math.round(w)));
        }
      });
      setColumnWidths(nextWidths);
      saveColumnWidths(nextWidths);
    }

    if (data.productsCanCapWidths) {
      saveProductsCanCapWidths(data.productsCanCapWidths);
    }

    setFiltersBySection({
      lexur: { ...EMPTY_FILTERS },
      oem: { ...EMPTY_FILTERS },
    });
    setDetailRecordId(null);
    setEditingRecord(null);
    setRestoreVersion((v) => v + 1);
    setPendingRestore(null);
    showToast(
      `Restored ${fileName}: ${nextLexur.length} LEXUR & ${nextOem.length} OEM records.`
    );
  }, [pendingRestore, showToast]);

  const handleNavigate = (view: ActiveView) => {
    if (view === 'form') {
      setEditingRecord(null);
    }
    setActiveView(view);
  };

  const handleSectionChange = (nextSection: SectionId) => {
    setSection(nextSection);
    setDetailRecordId(null);
    setEditingRecord(null);
  };

  const detailRecord = useMemo(
    () => (detailRecordId ? currentRecords.find((r) => r.id === detailRecordId) ?? null : null),
    [currentRecords, detailRecordId]
  );

  if (!isLoaded) {
    return (
      <div className="h-screen w-screen flex flex-col bg-[#F8F7F4]">
        <TopBar
          activeView={activeView}
          onNavigate={handleNavigate}
          onOpenImport={() => setIsImportOpen(true)}
          onDownloadWeb={handleDownloadWeb}
          onDownloadBackup={handleDownloadBackup}
          onSelectRestoreFile={handleSelectRestoreFile}
          isDownloadingWeb={isDownloadingWeb}
        />
        <div className="flex-1 flex items-center justify-center text-xs text-[#64748B]">
          Loading specification database…
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full min-w-0 flex flex-col overflow-hidden bg-[#F8F7F4] text-[#1E242B]">
      <TopBar
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenImport={() => setIsImportOpen(true)}
        onDownloadWeb={handleDownloadWeb}
        onDownloadBackup={handleDownloadBackup}
        onSelectRestoreFile={handleSelectRestoreFile}
        isDownloadingWeb={isDownloadingWeb}
      />

      {activeView === 'products' && (
        <ProductsView
          key={`products-${restoreVersion}`}
          section={section}
          onSectionChange={handleSectionChange}
          lexurCount={dbRecords.lexur.length}
          oemCount={dbRecords.oem.length}
          records={currentRecords}
          filters={currentFilters}
          onFiltersChange={(next) =>
            setFiltersBySection((prev) => ({ ...prev, [section]: next }))
          }
          onResetFilters={() =>
            setFiltersBySection((prev) => ({ ...prev, [section]: { ...EMPTY_FILTERS } }))
          }
          onAddProduct={() => {
            setEditingRecord(null);
            setActiveView('form');
          }}
          onOpenBulkSpreadsheet={() => setActiveView('spreadsheet')}
          onOpenImport={() => setIsImportOpen(true)}
          onViewProduct={(rec) => setDetailRecordId(rec.id)}
          onEditProduct={(rec) => {
            setEditingRecord(rec);
            setDetailRecordId(null);
            setActiveView('form');
          }}
          onRequestDelete={(rec) => setPendingDelete(rec)}
          onExportExcel={(list, scope) => {
            exportRecordsToExcel(list, section, scope);
            showToast(`Exported ${list.length} ${section.toUpperCase()} rows to Excel.`);
          }}
          onExportCSV={(list, scope) => {
            exportRecordsToCSV(list, section, scope);
            showToast(`Exported ${list.length} ${section.toUpperCase()} rows to CSV.`);
          }}
        />
      )}

      {activeView === 'spreadsheet' && (
        <SpreadsheetGrid
          section={section}
          onSectionChange={handleSectionChange}
          lexurCount={dbRecords.lexur.length}
          oemCount={dbRecords.oem.length}
          rows={currentDrafts}
          columnWidths={columnWidths}
          onColumnWidthsChange={setColumnWidths}
          onResetColumnWidths={() => {
            setColumnWidths(getDefaultColumnWidths());
            showToast('Reset column widths.');
          }}
          onUpdateCell={handleUpdateCell}
          onPasteMatrix={handlePasteMatrix}
          onClearRange={handleClearRange}
          onAddRows={handleAddRows}
          onDeleteRows={handleDeleteRows}
          onClearGrid={handleClearGrid}
          onLoadExisting={handleLoadExistingIntoGrid}
          onSaveAllToDatabase={handleSaveAllToDatabase}
          onDownloadTemplate={() => {
            downloadExcelTemplate(section);
            showToast(`Downloaded 14-column ${section.toUpperCase()} Excel template.`);
          }}
          onOpenImport={() => setIsImportOpen(true)}
          onExportExcel={() => {
            exportRecordsToExcel(currentRecords, section, 'all');
            showToast(`Exported ${currentRecords.length} ${section.toUpperCase()} rows to Excel.`);
          }}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={currentPast.length > 0}
          canRedo={currentFuture.length > 0}
          onNotify={showToast}
        />
      )}

      {activeView === 'form' && (
        <ProductFormView
          section={section}
          editingRecord={editingRecord}
          existingCategories={existingCategories}
          onSave={handleSaveFormProduct}
          onCancel={() => {
            setEditingRecord(null);
            setActiveView('products');
          }}
          onPreviewPhoto={(src, title) => setLightbox({ src, title })}
        />
      )}

      <ProductDetailDrawer
        record={detailRecord}
        onClose={() => setDetailRecordId(null)}
        onEdit={(rec) => {
          setEditingRecord(rec);
          setDetailRecordId(null);
          setActiveView('form');
        }}
        onRequestDelete={(rec) => setPendingDelete(rec)}
        onUpdatePhoto={handleUpdatePhotoFromDetails}
        onPreviewPhoto={(src, title) => setLightbox({ src, title })}
      />

      <ExcelImportModal
        isOpen={isImportOpen}
        section={section}
        existingRecords={currentRecords}
        onClose={() => setIsImportOpen(false)}
        onConfirmImport={handleConfirmImport}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDelete)}
        title={`Delete ${pendingDelete?.code || 'Product'}?`}
        description={`This will permanently remove "${
          pendingDelete?.code || pendingDelete?.mfd || 'this record'
        }" and any attached sticker photos from the ${
          pendingDelete?.section === 'oem' ? 'OEM' : 'LEXUR'
        } database. This action cannot be undone.`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmRestoreModal
        isOpen={Boolean(pendingRestore)}
        fileName={pendingRestore?.fileName ?? ''}
        lexurCount={pendingRestore?.data.lexur.length ?? 0}
        oemCount={pendingRestore?.data.oem.length ?? 0}
        existingLexurCount={dbRecords.lexur.length}
        existingOemCount={dbRecords.oem.length}
        exportedAt={pendingRestore?.data.exportedAt ?? null}
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingRestore(null)}
      />

      <ImageLightbox
        src={lightbox?.src ?? null}
        title={lightbox?.title ?? ''}
        onClose={() => setLightbox(null)}
      />

      {toast && (
        <div
          role={toast.isError ? 'alert' : 'status'}
          aria-live={toast.isError ? 'assertive' : 'polite'}
          className={`fixed bottom-10 right-5 z-[60] flex items-center gap-2.5 px-3.5 py-2.5 text-white text-xs font-medium rounded-md shadow-xl border ${
            toast.isError
              ? 'bg-red-800 border-red-400/60'
              : 'bg-[#0B192D] border-[#C6A76A]/50'
          }`}
        >
          {toast.isError ? (
            <AlertCircle className="w-3.5 h-3.5 text-white shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-white hover:opacity-80 ml-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
