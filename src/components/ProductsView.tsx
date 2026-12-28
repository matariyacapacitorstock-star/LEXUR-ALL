import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  ProductRecord,
  SectionId,
  formatWeightDisplay,
  hasUnroundedWeightPrecision,
  parseStrictNumber,
  sortFilterValues,
} from '../types/product';
import { ColumnFilterPopover } from './ColumnFilterPopover';

export interface SectionFilterState {
  codeValues: string[];
  mfdValues: string[];
  micronValues: string[];
  canSizeValues: string[];
  capSizeValues: string[];
}

type FilterableSortKey = 'code' | 'mfd' | 'micron' | 'canSize' | 'capSize';
type SortDirection = 'asc' | 'desc';

const PRODUCTS_COL_WIDTHS_KEY = 'lexur_products_can_cap_widths_v1';
const DEFAULT_CAN_SIZE_WIDTH = 160;
const DEFAULT_CAP_SIZE_WIDTH = 156;
const MIN_CAN_SIZE_WIDTH = 144;
const MIN_CAP_SIZE_WIDTH = 140;
const MAX_COL_WIDTH = 420;

function loadCanCapWidths(): { canSize: number; capSize: number } {
  try {
    const raw = localStorage.getItem(PRODUCTS_COL_WIDTHS_KEY);
    if (!raw) return { canSize: DEFAULT_CAN_SIZE_WIDTH, capSize: DEFAULT_CAP_SIZE_WIDTH };
    const parsed = JSON.parse(raw) as Partial<{ canSize: number; capSize: number }>;
    return {
      canSize:
        typeof parsed.canSize === 'number' && Number.isFinite(parsed.canSize)
          ? Math.max(MIN_CAN_SIZE_WIDTH, Math.min(MAX_COL_WIDTH, Math.round(parsed.canSize)))
          : DEFAULT_CAN_SIZE_WIDTH,
      capSize:
        typeof parsed.capSize === 'number' && Number.isFinite(parsed.capSize)
          ? Math.max(MIN_CAP_SIZE_WIDTH, Math.min(MAX_COL_WIDTH, Math.round(parsed.capSize)))
          : DEFAULT_CAP_SIZE_WIDTH,
    };
  } catch {
    return { canSize: DEFAULT_CAN_SIZE_WIDTH, capSize: DEFAULT_CAP_SIZE_WIDTH };
  }
}

interface ProductsViewProps {
  section: SectionId;
  onSectionChange: (section: SectionId) => void;
  lexurCount: number;
  oemCount: number;
  records: ProductRecord[];
  filters: SectionFilterState;
  onFiltersChange: (next: SectionFilterState) => void;
  onResetFilters: () => void;
  onAddProduct: () => void;
  onOpenBulkSpreadsheet: () => void;
  onOpenImport: () => void;
  onViewProduct: (rec: ProductRecord) => void;
  onEditProduct: (rec: ProductRecord) => void;
  onRequestDelete: (rec: ProductRecord) => void;
  onExportExcel: (recordsToExport: ProductRecord[], scope: 'all' | 'filtered') => void;
  onExportCSV: (recordsToExport: ProductRecord[], scope: 'all' | 'filtered') => void;
}

export function ProductsView({
  section,
  onSectionChange,
  lexurCount,
  oemCount,
  records,
  filters,
  onFiltersChange,
  onResetFilters,
  onAddProduct,
  onOpenBulkSpreadsheet,
  onOpenImport,
  onViewProduct,
  onEditProduct,
  onRequestDelete,
  onExportExcel,
  onExportCSV,
}: ProductsViewProps) {
  const [sortKey, setSortKey] = useState<FilterableSortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [colWidths, setColWidths] = useState<{ canSize: number; capSize: number }>(loadCanCapWidths);
  const resizeStateRef = useRef<{
    col: 'canSize' | 'capSize';
    startX: number;
    startWidth: number;
  } | null>(null);
  const colWidthsRef = useRef(colWidths);
  colWidthsRef.current = colWidths;

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const state = resizeStateRef.current;
      if (!state) return;
      const minWidth = state.col === 'canSize' ? MIN_CAN_SIZE_WIDTH : MIN_CAP_SIZE_WIDTH;
      const nextWidth = Math.max(
        minWidth,
        Math.min(MAX_COL_WIDTH, Math.round(state.startWidth + (e.clientX - state.startX)))
      );
      setColWidths((prev) => (prev[state.col] === nextWidth ? prev : { ...prev, [state.col]: nextWidth }));
    };

    const handleMouseUp = () => {
      if (!resizeStateRef.current) return;
      resizeStateRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      try {
        localStorage.setItem(PRODUCTS_COL_WIDTHS_KEY, JSON.stringify(colWidthsRef.current));
      } catch {
        // Ignore storage errors
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, []);

  const handleStartResize = useCallback(
    (col: 'canSize' | 'capSize', e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      resizeStateRef.current = {
        col,
        startX: e.clientX,
        startWidth: colWidthsRef.current[col],
      };
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    },
    []
  );

  const toggleSort = useCallback((key: FilterableSortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
      setSortDir('asc');
    }
  }, [sortKey, sortDir]);

  const matchesFilters = (r: ProductRecord, exclude?: FilterableSortKey) => {
    if (exclude !== 'code' && filters.codeValues.length > 0) {
      if (!filters.codeValues.includes(r.code.trim())) return false;
    }
    if (exclude !== 'mfd' && filters.mfdValues.length > 0) {
      if (!filters.mfdValues.includes(r.mfd.trim())) return false;
    }
    if (exclude !== 'micron' && filters.micronValues.length > 0) {
      if (!filters.micronValues.includes(r.micron.trim())) return false;
    }
    if (exclude !== 'canSize' && filters.canSizeValues.length > 0) {
      if (!filters.canSizeValues.includes(r.canSize.trim())) return false;
    }
    if (exclude !== 'capSize' && filters.capSizeValues.length > 0) {
      if (!filters.capSizeValues.includes(r.capSize.trim())) return false;
    }
    return true;
  };

  // Deduplicated available values from actual database records for each column header filter
  const codeHeaderOptions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (!matchesFilters(r, 'code')) return;
      const val = r.code.trim();
      if (val) set.add(val);
    });
    return sortFilterValues(Array.from(set));
  }, [records, filters]);

  const mfdHeaderOptions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (!matchesFilters(r, 'mfd')) return;
      const val = r.mfd.trim();
      if (val) set.add(val);
    });
    return sortFilterValues(Array.from(set));
  }, [records, filters]);

  const micronHeaderOptions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (!matchesFilters(r, 'micron')) return;
      const val = r.micron.trim();
      if (val) set.add(val);
    });
    return sortFilterValues(Array.from(set));
  }, [records, filters]);

  const canSizeHeaderOptions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (!matchesFilters(r, 'canSize')) return;
      const val = r.canSize.trim();
      if (val) set.add(val);
    });
    return sortFilterValues(Array.from(set));
  }, [records, filters]);

  const capSizeHeaderOptions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (!matchesFilters(r, 'capSize')) return;
      const val = r.capSize.trim();
      if (val) set.add(val);
    });
    return sortFilterValues(Array.from(set));
  }, [records, filters]);

  const filteredRecords = useMemo(() => {
    const matched = records.filter((r) => matchesFilters(r));
    if (!sortKey) return matched;
    const multiplier = sortDir === 'asc' ? 1 : -1;
    return [...matched].sort((a, b) => {
      const av = a[sortKey].trim();
      const bv = b[sortKey].trim();
      if (!av && !bv) return 0;
      if (!av) return 1;
      if (!bv) return -1;
      const an = parseStrictNumber(av);
      const bn = parseStrictNumber(bv);
      if (an !== null && bn !== null) {
        return (an - bn) * multiplier;
      }
      return av.localeCompare(bv, undefined, { numeric: true, sensitivity: 'base' }) * multiplier;
    });
  }, [records, filters, sortKey, sortDir]);

  const hasActiveFilter = Boolean(
    filters.codeValues.length > 0 ||
      filters.mfdValues.length > 0 ||
      filters.micronValues.length > 0 ||
      filters.canSizeValues.length > 0 ||
      filters.capSizeValues.length > 0
  );

  const renderSortIcon = (key: FilterableSortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3.5 h-3.5 text-white shrink-0" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-white shrink-0" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-white shrink-0" />
    );
  };

  const sectionLabel = section === 'lexur' ? 'LEXUR' : 'OEM';

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden bg-[#F8F7F4]">
      {/* Compact Section Switcher + Action Strip */}
      <div className="shrink-0 bg-white border-b border-[#E2DDD2] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Separate LEXUR / OEM Database Switcher */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center p-0.5 bg-[#F1EEE7] border border-[#E2DDD2] rounded-md">
            <button
              type="button"
              onClick={() => onSectionChange('lexur')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                section === 'lexur'
                  ? 'bg-[#0B192D] text-white shadow-sm'
                  : 'text-[#4A5568] hover:text-[#0B192D]'
              }`}
            >
              LEXUR ({lexurCount})
            </button>
            <button
              type="button"
              onClick={() => onSectionChange('oem')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                section === 'oem'
                  ? 'bg-[#0B192D] text-white shadow-sm'
                  : 'text-[#4A5568] hover:text-[#0B192D]'
              }`}
            >
              OEM ({oemCount})
            </button>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0B192D] bg-[#F5EFE1] border border-[#C6A76A] hover:bg-[#efe6d0] rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              Clear Filters
            </button>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onAddProduct}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B192D] hover:bg-[#142742] border border-[#C6A76A]/45 rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-white" />
            Add Product
          </button>
          <button
            type="button"
            onClick={onOpenBulkSpreadsheet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F5EFE1]/60 rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#A98B50]" />
            Bulk Entry
          </button>
          <button
            type="button"
            onClick={() =>
              onExportExcel(
                hasActiveFilter ? filteredRecords : records,
                hasActiveFilter ? 'filtered' : 'all'
              )
            }
            disabled={records.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {hasActiveFilter ? 'Export Filtered XLSX' : 'Export XLSX'}
          </button>
          <button
            type="button"
            onClick={() =>
              onExportCSV(
                hasActiveFilter ? filteredRecords : records,
                hasActiveFilter ? 'filtered' : 'all'
              )
            }
            disabled={records.length === 0}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#4A5568] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            CSV
          </button>
        </div>
      </div>

      {/* Results Area (smooth vertical & horizontal scrolling, sticky headers, last row/column accessible) */}
      <div className="flex-1 min-h-0 min-w-0 grid-scroll bg-white relative">
        {records.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <div className="w-10 h-0.5 bg-[#C6A76A] mb-4" />
            <h2 className="text-base font-semibold text-[#0B192D]">
              No {sectionLabel} products recorded yet
            </h2>
            <p className="text-xs text-[#64748B] mt-1.5 max-w-md leading-relaxed">
              Import your Excel or CSV specification file, paste directly from Google Sheets in the
              14-column Bulk Spreadsheet, or add a product using the multi-column form.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
              <button
                type="button"
                onClick={onOpenImport}
                className="px-4 py-2 text-xs font-semibold text-[#0B192D] bg-[#C6A76A] hover:bg-[#b59557] rounded transition-colors cursor-pointer"
              >
                Import Excel File
              </button>
              <button
                type="button"
                onClick={onOpenBulkSpreadsheet}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0B192D] hover:bg-[#142742] rounded transition-colors cursor-pointer"
              >
                Open Bulk Spreadsheet
              </button>
              <button
                type="button"
                onClick={onAddProduct}
                className="px-4 py-2 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer"
              >
                Add Product
              </button>
            </div>
          </div>
        ) : (
          <div className="min-w-full w-max pb-4 pr-2">
            <table className="w-max min-w-full border-collapse text-xs">
              <thead className="bg-[#0B192D] text-white sticky top-0 z-20">
                <tr>
                  <th className="px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap border-r border-white/15">
                    <div className="inline-flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('code')}
                        title="Sort by Product Code"
                        className="inline-flex items-center gap-1 text-[14px] font-bold text-white hover:underline cursor-pointer"
                      >
                        <span>Product Code</span>
                        {renderSortIcon('code')}
                      </button>
                      <ColumnFilterPopover
                        label="Product Code"
                        align="left"
                        options={codeHeaderOptions}
                        selectedValues={filters.codeValues}
                        onApply={(values) => onFiltersChange({ ...filters, codeValues: values })}
                        onClear={() => onFiltersChange({ ...filters, codeValues: [] })}
                      />
                    </div>
                  </th>
                  <th className="px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap border-r border-white/15">
                    <div className="inline-flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('mfd')}
                        title="Sort by MFD"
                        className="inline-flex items-center gap-1 text-[14px] font-bold text-white hover:underline cursor-pointer"
                      >
                        <span>MFD</span>
                        {renderSortIcon('mfd')}
                      </button>
                      <ColumnFilterPopover
                        label="MFD"
                        options={mfdHeaderOptions}
                        selectedValues={filters.mfdValues}
                        onApply={(values) => onFiltersChange({ ...filters, mfdValues: values })}
                        onClear={() => onFiltersChange({ ...filters, mfdValues: [] })}
                      />
                    </div>
                  </th>
                  <th className="px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap border-r border-white/15">
                    <div className="inline-flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('micron')}
                        title="Sort by Micron"
                        className="inline-flex items-center gap-1 text-[14px] font-bold text-white hover:underline cursor-pointer"
                      >
                        <span>Micron</span>
                        {renderSortIcon('micron')}
                      </button>
                      <ColumnFilterPopover
                        label="Micron"
                        options={micronHeaderOptions}
                        selectedValues={filters.micronValues}
                        onApply={(values) =>
                          onFiltersChange({ ...filters, micronValues: values })
                        }
                        onClear={() => onFiltersChange({ ...filters, micronValues: [] })}
                      />
                    </div>
                  </th>
                  <th className="px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap border-r border-white/15">
                    Film Size
                  </th>
                  <th className="px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap border-r border-white/15">
                    Category
                  </th>
                  <th
                    className="relative px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap border-r border-white/15"
                    style={{
                      width: `${colWidths.canSize}px`,
                      minWidth: `${colWidths.canSize}px`,
                      maxWidth: `${colWidths.canSize}px`,
                    }}
                  >
                    <div className="inline-flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('canSize')}
                        title="Sort by Can Size"
                        className="inline-flex items-center gap-1 text-[14px] font-bold text-white hover:underline cursor-pointer"
                      >
                        <span>Can Size</span>
                        {renderSortIcon('canSize')}
                      </button>
                      <ColumnFilterPopover
                        label="Can Size"
                        options={canSizeHeaderOptions}
                        selectedValues={filters.canSizeValues}
                        onApply={(values) =>
                          onFiltersChange({ ...filters, canSizeValues: values })
                        }
                        onClear={() => onFiltersChange({ ...filters, canSizeValues: [] })}
                      />
                    </div>
                    <div
                      onMouseDown={(e) => handleStartResize('canSize', e)}
                      title="Drag to resize Can Size column"
                      className="absolute top-0 right-0 h-full w-2 -mr-1 cursor-col-resize hover:bg-[#C6A76A]/80 transition-colors"
                    />
                  </th>
                  <th
                    className="relative px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap border-r border-white/15"
                    style={{
                      width: `${colWidths.capSize}px`,
                      minWidth: `${colWidths.capSize}px`,
                      maxWidth: `${colWidths.capSize}px`,
                    }}
                  >
                    <div className="inline-flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('capSize')}
                        title="Sort by Cap Size"
                        className="inline-flex items-center gap-1 text-[14px] font-bold text-white hover:underline cursor-pointer"
                      >
                        <span>Cap Size</span>
                        {renderSortIcon('capSize')}
                      </button>
                      <ColumnFilterPopover
                        label="Cap Size"
                        options={capSizeHeaderOptions}
                        selectedValues={filters.capSizeValues}
                        onApply={(values) =>
                          onFiltersChange({ ...filters, capSizeValues: values })
                        }
                        onClear={() => onFiltersChange({ ...filters, capSizeValues: [] })}
                      />
                    </div>
                    <div
                      onMouseDown={(e) => handleStartResize('capSize', e)}
                      title="Drag to resize Cap Size column"
                      className="absolute top-0 right-0 h-full w-2 -mr-1 cursor-col-resize hover:bg-[#C6A76A]/80 transition-colors"
                    />
                  </th>
                  <th className="px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap border-r border-white/15">
                    Without Che Wt.
                  </th>
                  <th className="px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap border-r border-white/15">
                    Che Wt.
                  </th>
                  <th className="px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap border-r border-white/15">
                    Total Wt.
                  </th>
                  <th className="px-3.5 py-3 text-center text-[14px] font-bold text-white whitespace-nowrap w-28">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBE2]">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-6 py-14 text-center bg-white">
                      <h3 className="text-sm font-semibold text-[#0B192D]">
                        No products match the active column filters
                      </h3>
                      <p className="text-xs text-[#64748B] mt-1">
                        Clear one or more column header filters to show matching records.
                      </p>
                      <button
                        type="button"
                        onClick={onResetFilters}
                        className="mt-4 px-3.5 py-1.5 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded cursor-pointer"
                      >
                        Clear All Filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => (
                    <tr
                      key={rec.id}
                      className="hover:bg-[#F5EFE1]/35 transition-colors group"
                    >
                      <td className="px-3.5 py-2.5 border-r border-[#EFEBE2] whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewProduct(rec)}
                          className="font-semibold text-[#0B192D] hover:text-[#A98B50] cursor-pointer text-left"
                        >
                          {rec.code || <span className="text-[#C8C0B0] font-normal">—</span>}
                        </button>
                      </td>
                      <td className="px-3.5 py-2.5 border-r border-[#EFEBE2] font-mono tabular-nums text-right text-[#1E242B] whitespace-nowrap">
                        {rec.mfd || <span className="text-[#C8C0B0]">—</span>}
                      </td>
                      <td className="px-3.5 py-2.5 border-r border-[#EFEBE2] font-mono text-[#1E242B] whitespace-nowrap">
                        {rec.micron || <span className="text-[#C8C0B0]">—</span>}
                      </td>
                      <td className="px-3.5 py-2.5 border-r border-[#EFEBE2] font-mono text-[#1E242B] whitespace-nowrap">
                        {rec.filmSize || <span className="text-[#C8C0B0]">—</span>}
                      </td>
                      <td className="px-3.5 py-2.5 border-r border-[#EFEBE2] text-[#4A5568] whitespace-nowrap">
                        {rec.category || <span className="text-[#C8C0B0]">—</span>}
                      </td>
                      <td
                        className="px-3.5 py-2.5 border-r border-[#EFEBE2] text-[#4A5568] whitespace-nowrap font-mono overflow-hidden text-ellipsis"
                        style={{
                          width: `${colWidths.canSize}px`,
                          minWidth: `${colWidths.canSize}px`,
                          maxWidth: `${colWidths.canSize}px`,
                        }}
                        title={rec.canSize || undefined}
                      >
                        {rec.canSize || <span className="text-[#C8C0B0]">—</span>}
                      </td>
                      <td
                        className="px-3.5 py-2.5 border-r border-[#EFEBE2] text-[#4A5568] whitespace-nowrap font-mono overflow-hidden text-ellipsis"
                        style={{
                          width: `${colWidths.capSize}px`,
                          minWidth: `${colWidths.capSize}px`,
                          maxWidth: `${colWidths.capSize}px`,
                        }}
                        title={rec.capSize || undefined}
                      >
                        {rec.capSize || <span className="text-[#C8C0B0]">—</span>}
                      </td>
                      <td
                        className="px-3.5 py-2.5 border-r border-[#EFEBE2] text-right font-mono tabular-nums text-[#1E242B] whitespace-nowrap"
                        title={
                          hasUnroundedWeightPrecision(rec.withoutChemicalWeight)
                            ? `Stored exact: ${rec.withoutChemicalWeight}`
                            : undefined
                        }
                      >
                        {formatWeightDisplay(rec.withoutChemicalWeight) || (
                          <span className="text-[#C8C0B0]">—</span>
                        )}
                      </td>
                      <td
                        className="px-3.5 py-2.5 border-r border-[#EFEBE2] text-right font-mono tabular-nums text-[#1E242B] whitespace-nowrap"
                        title={
                          hasUnroundedWeightPrecision(rec.chemicalWeight)
                            ? `Stored exact: ${rec.chemicalWeight}`
                            : undefined
                        }
                      >
                        {formatWeightDisplay(rec.chemicalWeight) || (
                          <span className="text-[#C8C0B0]">—</span>
                        )}
                      </td>
                      <td
                        className="px-3.5 py-2.5 border-r border-[#EFEBE2] text-right font-mono tabular-nums font-semibold text-[#0B192D] whitespace-nowrap"
                        title={
                          hasUnroundedWeightPrecision(rec.totalWeight)
                            ? `Stored exact: ${rec.totalWeight}`
                            : undefined
                        }
                      >
                        {formatWeightDisplay(rec.totalWeight) || (
                          <span className="text-[#C8C0B0]">—</span>
                        )}
                      </td>
                      <td className="px-2 py-2 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onViewProduct(rec)}
                            title="View specification details"
                            aria-label={`View ${rec.code || 'product'} details`}
                            className="p-1.5 text-[#0B192D] hover:text-[#A98B50] hover:bg-[#F5EFE1] rounded transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditProduct(rec)}
                            title="Edit product"
                            aria-label={`Edit ${rec.code || 'product'}`}
                            className="p-1.5 text-[#4A5568] hover:text-[#0B192D] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(rec)}
                            title="Delete product"
                            aria-label={`Delete ${rec.code || 'product'}`}
                            className="p-1.5 text-[#64748B] hover:text-red-700 hover:bg-red-50 rounded transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Footer Note */}
      <div className="shrink-0 h-8 bg-[#F8F7F4] border-t border-[#E2DDD2] px-4 sm:px-6 flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
        <span>
          {sectionLabel} database · {filteredRecords.length} of {records.length}{' '}
          {records.length === 1 ? 'record' : 'records'}
        </span>
        <span className="hidden sm:inline">Weights formatted to 2 decimals · No auto-recalculation</span>
      </div>
    </div>
  );
}
