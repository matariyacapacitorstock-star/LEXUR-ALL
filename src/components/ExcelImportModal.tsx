import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  COLUMNS,
  EXTRA_IMPORT_FIELDS,
  ImportFieldKey,
  ProductRecord,
  SectionId,
  WEIGHT_KEYS,
  formatWeightDisplay,
  isCompleteFilmSizeSpec,
  normalizeCodeKey,
} from '../types/product';
import {
  ParsedExcelSheet,
  downloadExcelTemplate,
  mergeImportedRows,
  readExcelFile,
} from '../utils/excel';

interface ExcelImportModalProps {
  isOpen: boolean;
  section: SectionId;
  existingRecords: ProductRecord[];
  onClose: () => void;
  onConfirmImport: (
    nextRecords: ProductRecord[],
    summary: { updatedCount: number; createdCount: number; fileName: string }
  ) => void;
}

export function ExcelImportModal({
  isOpen,
  section,
  existingRecords,
  onClose,
  onConfirmImport,
}: ExcelImportModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedExcelSheet | null>(null);
  const [mapping, setMapping] = useState<Record<number, ImportFieldKey | null>>({});

  const sectionLabel = section === 'lexur' ? 'LEXUR' : 'OEM';

  const existingCodeSet = useMemo(() => {
    const set = new Set<string>();
    existingRecords.forEach((r) => {
      const k = normalizeCodeKey(r.code);
      if (k) set.add(k);
    });
    return set;
  }, [existingRecords]);

  const matchPreview = useMemo(() => {
    if (!parsed) return { updates: 0, creates: 0 };
    const codeColIdx = Object.entries(mapping).find(([, key]) => key === 'code')?.[0];
    let updates = 0;
    let creates = 0;
    const seenInFile = new Set<string>();

    for (const row of parsed.rows) {
      const code = codeColIdx !== undefined ? normalizeCodeKey(row[Number(codeColIdx)] ?? '') : '';
      if (code && (existingCodeSet.has(code) || seenInFile.has(code))) {
        updates++;
      } else {
        creates++;
      }
      if (code) seenInFile.add(code);
    }
    return { updates, creates };
  }, [existingCodeSet, mapping, parsed]);

  if (!isOpen) return null;

  const resetState = () => {
    setActiveFile(null);
    setParsed(null);
    setMapping({});
    setError(null);
    setLoading(false);
    setIsDragging(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const processFile = async (file: File, sheetName?: string) => {
    setError(null);
    setLoading(true);
    try {
      const result = await readExcelFile(file, sheetName);
      setActiveFile(file);
      setParsed(result);
      setMapping(result.suggestedMapping);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read the selected file.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleMappingChange = (sourceColIdx: number, nextKey: ImportFieldKey | '') => {
    setMapping((prev) => {
      const updated = { ...prev };
      if (nextKey !== '') {
        Object.keys(updated).forEach((k) => {
          const numKey = Number(k);
          if (numKey !== sourceColIdx && updated[numKey] === nextKey) {
            updated[numKey] = null;
          }
        });
      }
      updated[sourceColIdx] = nextKey === '' ? null : nextKey;
      return updated;
    });
  };

  const mappedCount = Object.values(mapping).filter((v) => v !== null).length;
  const previewRows = parsed ? parsed.rows.slice(0, 6) : [];

  const handleImport = () => {
    if (!parsed) return;
    const summary = mergeImportedRows(existingRecords, section, parsed.rows, mapping);
    if (summary.createdCount === 0 && summary.updatedCount === 0) {
      setError('No non-empty rows matched the selected columns. Please map at least one column.');
      return;
    }
    onConfirmImport(summary.nextRecords, {
      updatedCount: summary.updatedCount,
      createdCount: summary.createdCount,
      fileName: parsed.fileName,
    });
    resetState();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192D]/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="bg-white border border-[#CFC7B8] rounded-md w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0B192D] border-b border-[#C6A76A]/40 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="import-modal-title" className="text-base font-bold text-white">
              Import Excel or CSV into {sectionLabel}
            </h2>
            <p className="text-xs text-white mt-0.5">
              Supports 14-column, 15-column, and 19-column sheets · Matches existing records by Product Code
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close import modal"
            className="p-1.5 text-white hover:bg-white/10 rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#F8F7F4]">
          {error && (
            <div className="flex items-start gap-2.5 px-3.5 py-2.5 bg-red-50 border border-red-200 rounded text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {!parsed ? (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
                className={`border-2 border-dashed rounded-md px-6 py-12 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-[#C6A76A] bg-[#F5EFE1]'
                    : 'border-[#CFC7B8] bg-white hover:border-[#C6A76A]'
                }`}
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Upload className="w-8 h-8 mx-auto text-[#0B192D] mb-3" />
                <p className="text-sm font-semibold text-[#1E242B]">
                  {loading ? 'Reading workbook…' : 'Drop an Excel or CSV file here, or click to browse'}
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  Auto-maps Google Sheets headers (SLEAVE, SMALL WIRE, BIG WIRE, WITHOUT CHE WT., CHE WT., TOTAL WT., MICRON)
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 bg-white border border-[#E2DDD2] rounded-md">
                <div className="text-xs text-[#4A5568]">
                  Download the exact 14-column {sectionLabel} Excel template to prepare data cleanly.
                </div>
                <button
                  type="button"
                  onClick={() => downloadExcelTemplate(section)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B192D] bg-[#F8F7F4] border border-[#CFC7B8] hover:bg-[#F5EFE1] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Template
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* File Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white border border-[#E2DDD2] rounded-md">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileSpreadsheet className="w-4 h-4 text-[#A98B50] shrink-0" />
                  <span className="text-sm font-medium text-[#1E242B] truncate">
                    {parsed.fileName}
                  </span>
                  <span className="text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                    · {parsed.rows.length} rows · {mappedCount} mapped
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {parsed.sheetNames.length > 1 && (
                    <label className="flex items-center gap-1.5 text-xs text-[#4A5568]">
                      <span>Sheet:</span>
                      <select
                        value={parsed.selectedSheet}
                        onChange={(e) => activeFile && void processFile(activeFile, e.target.value)}
                        className="px-2 py-1 text-xs bg-white border border-[#CFC7B8] rounded text-[#1E242B] focus:outline-none focus:border-[#0B192D]"
                      >
                        {parsed.sheetNames.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    type="button"
                    onClick={resetState}
                    className="text-xs font-medium text-[#0B192D] hover:text-[#A98B50] cursor-pointer whitespace-nowrap"
                  >
                    Change file
                  </button>
                </div>
              </div>

              {/* Merge Summary */}
              <div className="text-xs text-[#4A5568] px-3.5 py-2.5 bg-[#F5EFE1]/65 border border-[#C6A76A]/45 rounded-md tabular-nums">
                Matching by <strong>Product Code</strong> within <strong>{sectionLabel}</strong>:{' '}
                <strong className="text-[#0B192D]">{matchPreview.creates} new</strong> to add ·{' '}
                <strong className="text-[#0B192D]">{matchPreview.updates} existing</strong> to update
                (unrelated fields, categories, wire units, and sticker photos are preserved).
              </div>

              {/* Mapping Table */}
              <div>
                <h3 className="text-xs font-semibold text-[#0B192D] mb-2">Column Mapping Preview</h3>
                <div className="bg-white border border-[#E2DDD2] rounded-md overflow-hidden">
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-[#F1EEE7] sticky top-0 z-10 border-b border-[#E2DDD2]">
                        <tr>
                          <th className="px-3 py-2 font-semibold text-[#4A5568]">Source Header</th>
                          <th className="px-3 py-2 font-semibold text-[#4A5568]">Sample Value</th>
                          <th className="px-2 py-2 w-8" />
                          <th className="px-3 py-2 font-semibold text-[#4A5568]">Maps To</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEBE2]">
                        {parsed.headers.map((header, idx) => {
                          const mappedKey = mapping[idx] ?? null;
                          const sampleVal =
                            parsed.rows.find((r) => (r[idx] ?? '').trim() !== '')?.[idx] ?? '—';
                          const showsFilmHint =
                            mappedKey === 'micron' && isCompleteFilmSizeSpec(sampleVal);
                          return (
                            <tr key={`${header}_${idx}`}>
                              <td className="px-3 py-2 font-medium text-[#1E242B]">{header}</td>
                              <td className="px-3 py-2 text-[#64748B] font-mono max-w-[180px] truncate">
                                {sampleVal}
                                {showsFilmHint && (
                                  <span className="ml-1.5 text-[10px] font-sans text-[#A98B50]">
                                    (→ Film Size)
                                  </span>
                                )}
                              </td>
                              <td className="px-2 py-2 text-center text-[#94A3B8]">
                                <ArrowRight className="w-3.5 h-3.5 mx-auto" />
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-2">
                                  <select
                                    value={mappedKey ?? ''}
                                    onChange={(e) =>
                                      handleMappingChange(
                                        idx,
                                        e.target.value as ImportFieldKey | ''
                                      )
                                    }
                                    className={`flex-1 px-2.5 py-1.5 text-xs border rounded focus:outline-none focus:border-[#0B192D] ${
                                      mappedKey
                                        ? 'border-[#C6A76A] bg-[#F5EFE1]/40 text-[#0B192D] font-medium'
                                        : 'border-[#CFC7B8] bg-white text-[#64748B]'
                                    }`}
                                  >
                                    <option value="">Skip column</option>
                                    <optgroup label="14 Bulk Spreadsheet Columns">
                                      {COLUMNS.map((col, colOrder) => (
                                        <option key={col.key} value={col.key}>
                                          {colOrder + 1}. {col.label}
                                        </option>
                                      ))}
                                    </optgroup>
                                    <optgroup label="Extended Fields (Optional)">
                                      {EXTRA_IMPORT_FIELDS.map((ex) => (
                                        <option key={ex.key} value={ex.key}>
                                          {ex.label}
                                        </option>
                                      ))}
                                    </optgroup>
                                  </select>
                                  {mappedKey && (
                                    <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Preview Table */}
              {previewRows.length > 0 && mappedCount > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#0B192D] mb-2">
                    Data Preview ({Math.min(6, parsed.rows.length)} of {parsed.rows.length} rows)
                  </h3>
                  <div className="bg-white border border-[#E2DDD2] rounded-md overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead className="bg-[#F1EEE7] border-b border-[#E2DDD2]">
                        <tr>
                          {COLUMNS.map((col) => (
                            <th
                              key={col.key}
                              className={`px-2.5 py-2 font-semibold text-[#4A5568] whitespace-nowrap ${
                                col.align === 'right' ? 'text-right' : 'text-left'
                              }`}
                            >
                              {col.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEBE2]">
                        {previewRows.map((row, rIdx) => {
                          const entry = new Map<ImportFieldKey, string>();
                          Object.entries(mapping).forEach(([srcIdxStr, fieldKey]) => {
                            if (fieldKey) entry.set(fieldKey, row[Number(srcIdxStr)] ?? '');
                          });
                          return (
                            <tr key={rIdx}>
                              {COLUMNS.map((col) => {
                                const raw = entry.get(col.key) ?? '';
                                const display = WEIGHT_KEYS.has(col.key)
                                  ? formatWeightDisplay(raw)
                                  : raw;
                                return (
                                  <td
                                    key={col.key}
                                    className={`px-2.5 py-1.5 whitespace-nowrap ${
                                      col.isNumericLike
                                        ? 'font-mono tabular-nums text-right text-[#1E242B]'
                                        : 'text-left text-[#4A5568]'
                                    }`}
                                  >
                                    {display}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-white border-t border-[#E2DDD2] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={!parsed || mappedCount === 0}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B192D] hover:bg-[#142742] disabled:bg-[#94A3B8] disabled:cursor-not-allowed border border-[#C6A76A]/40 rounded transition-colors cursor-pointer"
          >
            {parsed ? `Save ${parsed.rows.length} Rows to ${sectionLabel}` : 'Save Imported Rows'}
          </button>
        </div>
      </div>
    </div>
  );
}
