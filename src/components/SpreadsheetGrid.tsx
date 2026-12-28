import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent as ReactClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  Database,
  Download,
  Eraser,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  COLUMNS,
  SectionId,
  SheetColumnKey,
  SheetDraftRow,
  WEIGHT_KEYS,
  formatCellDisplay,
  hasUnroundedWeightPrecision,
} from '../types/product';
import {
  parseClipboardHTMLTable,
  parseClipboardTSV,
  serializeDraftRangeToTSV,
} from '../utils/clipboard';

const ROW_HEIGHT = 34;
const ROW_GUTTER_WIDTH = 52;
const AUTO_SCROLL_EDGE = 48;
const MAX_AUTO_SCROLL_SPEED = 24;

interface CellCoord {
  row: number;
  col: number;
}

interface SelectionRange {
  anchor: CellCoord;
  focus: CellCoord;
}

interface SpreadsheetGridProps {
  section: SectionId;
  onSectionChange: (section: SectionId) => void;
  lexurCount: number;
  oemCount: number;
  rows: SheetDraftRow[];
  columnWidths: Record<SheetColumnKey, number>;
  onColumnWidthsChange: (next: Record<SheetColumnKey, number>) => void;
  onResetColumnWidths: () => void;
  onUpdateCell: (rowIndex: number, key: SheetColumnKey, value: string) => void;
  onPasteMatrix: (startRow: number, startCol: number, matrix: string[][]) => void;
  onClearRange: (minRow: number, maxRow: number, minCol: number, maxCol: number) => void;
  onAddRows: (count: number) => void;
  onDeleteRows: (rowIndices: number[]) => void;
  onClearGrid: () => void;
  onLoadExisting: () => void;
  onSaveAllToDatabase: () => void;
  onDownloadTemplate: () => void;
  onOpenImport: () => void;
  onExportExcel: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onNotify: (message: string) => void;
}

function normalizeRange(sel: SelectionRange) {
  return {
    minRow: Math.min(sel.anchor.row, sel.focus.row),
    maxRow: Math.max(sel.anchor.row, sel.focus.row),
    minCol: Math.min(sel.anchor.col, sel.focus.col),
    maxCol: Math.max(sel.anchor.col, sel.focus.col),
  };
}

export function SpreadsheetGrid({
  section,
  onSectionChange,
  lexurCount,
  oemCount,
  rows,
  columnWidths,
  onColumnWidthsChange,
  onResetColumnWidths,
  onUpdateCell,
  onPasteMatrix,
  onClearRange,
  onAddRows,
  onDeleteRows,
  onClearGrid,
  onLoadExisting,
  onSaveAllToDatabase,
  onDownloadTemplate,
  onOpenImport,
  onExportExcel,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onNotify,
}: SpreadsheetGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const theadRef = useRef<HTMLTableSectionElement>(null);
  const gridWrapperRef = useRef<HTMLDivElement>(null);
  const inlineInputRef = useRef<HTMLInputElement>(null);

  const [selection, setSelection] = useState<SelectionRange>({
    anchor: { row: 0, col: 0 },
    focus: { row: 0, col: 0 },
  });
  const [editing, setEditing] = useState<{ row: number; col: number; value: string } | null>(null);
  const [resizingCol, setResizingCol] = useState<SheetColumnKey | null>(null);
  const [isDragSelecting, setIsDragSelecting] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    pointerX: number;
    pointerY: number;
    rafId: number | null;
    anchor: CellCoord;
  }>({
    active: false,
    pointerX: 0,
    pointerY: 0,
    rafId: null,
    anchor: { row: 0, col: 0 },
  });

  const resizeRef = useRef<{
    key: SheetColumnKey;
    startX: number;
    startWidth: number;
    minWidth: number;
    latestWidths: Record<SheetColumnKey, number>;
  } | null>(null);

  const rowsLenRef = useRef(rows.length);
  rowsLenRef.current = rows.length;

  const widthsRef = useRef(columnWidths);
  widthsRef.current = columnWidths;

  useEffect(() => {
    if (rows.length === 0) {
      setEditing(null);
      return;
    }
    setSelection((prev) => ({
      anchor: {
        row: Math.min(prev.anchor.row, rows.length - 1),
        col: Math.min(prev.anchor.col, COLUMNS.length - 1),
      },
      focus: {
        row: Math.min(prev.focus.row, rows.length - 1),
        col: Math.min(prev.focus.col, COLUMNS.length - 1),
      },
    }));
  }, [rows.length]);

  useEffect(() => {
    if (editing && inlineInputRef.current) {
      inlineInputRef.current.focus();
    }
  }, [editing?.row, editing?.col]);

  const cumulativeTotalWidth = useMemo(
    () => COLUMNS.reduce((acc, col) => acc + columnWidths[col.key], 0),
    [columnWidths]
  );

  const normSel = normalizeRange(selection);
  const selectedRowCount = rows.length > 0 ? normSel.maxRow - normSel.minRow + 1 : 0;
  const selectedColCount = rows.length > 0 ? normSel.maxCol - normSel.minCol + 1 : 0;
  const selectedCellCount = selectedRowCount * selectedColCount;

  const activeColDef = COLUMNS[selection.focus.col] ?? COLUMNS[0];
  const activeRow = rows[selection.focus.row] ?? null;
  const activeRawValue = activeRow ? (activeRow[activeColDef.key] ?? '') : '';
  const activeCellRef = `${activeColDef.excelLetter}${selection.focus.row + 1}`;

  const scrollCellIntoView = useCallback((row: number, col: number) => {
    const container = scrollRef.current;
    if (!container) return;
    const headerHeight = theadRef.current?.offsetHeight ?? 40;

    const cellTop = row * ROW_HEIGHT;
    const cellBottom = cellTop + ROW_HEIGHT;
    const visibleTop = container.scrollTop;
    const visibleBottom = container.scrollTop + (container.clientHeight - headerHeight);

    if (cellTop < visibleTop) {
      container.scrollTop = cellTop;
    } else if (cellBottom > visibleBottom) {
      container.scrollTop = cellBottom - (container.clientHeight - headerHeight);
    }

    let cellLeft = 0;
    for (let i = 0; i < col; i++) {
      cellLeft += widthsRef.current[COLUMNS[i].key];
    }
    const cellRight = cellLeft + widthsRef.current[COLUMNS[col].key];
    const visibleLeft = container.scrollLeft;
    const visibleRight = container.scrollLeft + (container.clientWidth - ROW_GUTTER_WIDTH);

    if (cellLeft < visibleLeft) {
      container.scrollLeft = cellLeft;
    } else if (cellRight > visibleRight) {
      container.scrollLeft = cellRight - (container.clientWidth - ROW_GUTTER_WIDTH);
    }
  }, []);

  const getCellFromClientPoint = useCallback((clientX: number, clientY: number): CellCoord | null => {
    const container = scrollRef.current;
    const totalRows = rowsLenRef.current;
    if (!container || totalRows === 0) return null;

    const rect = container.getBoundingClientRect();
    const headerHeight = theadRef.current?.offsetHeight ?? 40;

    const relY = clientY - rect.top - headerHeight + container.scrollTop;
    const relX = clientX - rect.left - ROW_GUTTER_WIDTH + container.scrollLeft;

    const row = Math.max(0, Math.min(totalRows - 1, Math.floor(relY / ROW_HEIGHT)));

    let col = 0;
    let acc = 0;
    for (let i = 0; i < COLUMNS.length; i++) {
      const w = widthsRef.current[COLUMNS[i].key];
      if (relX < acc + w) {
        col = i;
        break;
      }
      acc += w;
      col = i;
    }

    return { row, col: Math.max(0, Math.min(COLUMNS.length - 1, col)) };
  }, []);

  const stopDragSelection = useCallback(() => {
    const state = dragStateRef.current;
    state.active = false;
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    setIsDragSelecting(false);
  }, []);

  // Automatic vertical & horizontal scrolling while dragging mouse to select multiple cells
  useEffect(() => {
    const computeScrollDelta = (pos: number, minEdge: number, maxEdge: number): number => {
      if (pos < minEdge + AUTO_SCROLL_EDGE) {
        const dist = minEdge + AUTO_SCROLL_EDGE - pos;
        const ratio = Math.min(1.5, Math.max(0.15, dist / AUTO_SCROLL_EDGE));
        return -Math.round(ratio * MAX_AUTO_SCROLL_SPEED);
      }
      if (pos > maxEdge - AUTO_SCROLL_EDGE) {
        const dist = pos - (maxEdge - AUTO_SCROLL_EDGE);
        const ratio = Math.min(1.5, Math.max(0.15, dist / AUTO_SCROLL_EDGE));
        return Math.round(ratio * MAX_AUTO_SCROLL_SPEED);
      }
      return 0;
    };

    const tick = () => {
      const state = dragStateRef.current;
      if (!state.active) return;

      const container = scrollRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const headerHeight = theadRef.current?.offsetHeight ?? 40;

        const dy = computeScrollDelta(
          state.pointerY,
          rect.top + headerHeight,
          rect.top + container.clientHeight
        );
        const dx = computeScrollDelta(
          state.pointerX,
          rect.left + ROW_GUTTER_WIDTH,
          rect.left + container.clientWidth
        );

        if (dy !== 0) container.scrollTop += dy;
        if (dx !== 0) container.scrollLeft += dx;

        const hit = getCellFromClientPoint(state.pointerX, state.pointerY);
        if (hit) {
          setSelection((prev) => {
            if (prev.focus.row === hit.row && prev.focus.col === hit.col) return prev;
            return { anchor: state.anchor, focus: hit };
          });
        }
      }

      state.rafId = requestAnimationFrame(tick);
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (resizeRef.current) {
        const r = resizeRef.current;
        const delta = e.clientX - r.startX;
        const nextWidth = Math.max(r.minWidth, Math.min(520, Math.round(r.startWidth + delta)));
        const nextWidths = { ...r.latestWidths, [r.key]: nextWidth };
        r.latestWidths = nextWidths;
        onColumnWidthsChange(nextWidths);
        return;
      }

      const state = dragStateRef.current;
      if (!state.active) return;

      state.pointerX = e.clientX;
      state.pointerY = e.clientY;

      const hit = getCellFromClientPoint(e.clientX, e.clientY);
      if (hit) {
        setSelection((prev) => {
          if (prev.focus.row === hit.row && prev.focus.col === hit.col) return prev;
          return { anchor: state.anchor, focus: hit };
        });
      }

      if (state.rafId === null) {
        state.rafId = requestAnimationFrame(tick);
      }
    };

    const handleWindowMouseUp = () => {
      if (resizeRef.current) {
        resizeRef.current = null;
        setResizingCol(null);
      }
      if (dragStateRef.current.active) {
        stopDragSelection();
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    window.addEventListener('blur', handleWindowMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      window.removeEventListener('blur', handleWindowMouseUp);
      stopDragSelection();
    };
  }, [getCellFromClientPoint, onColumnWidthsChange, stopDragSelection]);

  const commitEdit = useCallback(
    (advance?: 'down' | 'up' | 'right' | 'left') => {
      if (!editing) return;
      const col = COLUMNS[editing.col];
      if (col && rows[editing.row]) {
        const prevVal = rows[editing.row][col.key] ?? '';
        if (prevVal !== editing.value) {
          onUpdateCell(editing.row, col.key, editing.value);
        }
      }
      const { row, col: c } = editing;
      setEditing(null);

      if (advance) {
        let nr = row;
        let nc = c;
        if (advance === 'down') nr = Math.min(rows.length - 1, row + 1);
        if (advance === 'up') nr = Math.max(0, row - 1);
        if (advance === 'right') {
          if (c < COLUMNS.length - 1) nc = c + 1;
          else if (row < rows.length - 1) {
            nc = 0;
            nr = row + 1;
          }
        }
        if (advance === 'left') {
          if (c > 0) nc = c - 1;
          else if (row > 0) {
            nc = COLUMNS.length - 1;
            nr = row - 1;
          }
        }
        setSelection({ anchor: { row: nr, col: nc }, focus: { row: nr, col: nc } });
        scrollCellIntoView(nr, nc);
        gridWrapperRef.current?.focus({ preventScroll: true });
      }
    },
    [editing, onUpdateCell, rows, scrollCellIntoView]
  );

  const handleCellMouseDown = (
    e: ReactMouseEvent<HTMLTableCellElement>,
    row: number,
    col: number
  ) => {
    if (e.button !== 0) return;
    if (editing && editing.row === row && editing.col === col) return;
    if (editing) commitEdit();

    e.preventDefault();
    gridWrapperRef.current?.focus({ preventScroll: true });

    const anchor = e.shiftKey ? selection.anchor : { row, col };
    setSelection({ anchor, focus: { row, col } });

    dragStateRef.current.active = true;
    dragStateRef.current.pointerX = e.clientX;
    dragStateRef.current.pointerY = e.clientY;
    dragStateRef.current.anchor = anchor;
    setIsDragSelecting(true);
  };

  const handleCellDoubleClick = (row: number, col: number) => {
    const r = rows[row];
    const colDef = COLUMNS[col];
    if (!r || !colDef) return;
    setSelection({ anchor: { row, col }, focus: { row, col } });
    setEditing({ row, col, value: r[colDef.key] ?? '' });
  };

  const handleRowHeaderMouseDown = (e: ReactMouseEvent<HTMLDivElement>, row: number) => {
    if (e.button !== 0) return;
    if (editing) commitEdit();
    e.preventDefault();
    gridWrapperRef.current?.focus({ preventScroll: true });
    const anchorRow = e.shiftKey ? selection.anchor.row : row;
    setSelection({
      anchor: { row: anchorRow, col: 0 },
      focus: { row, col: COLUMNS.length - 1 },
    });
  };

  const handleStartColumnResize = (
    e: ReactMouseEvent<HTMLDivElement>,
    key: SheetColumnKey,
    minWidth: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    resizeRef.current = {
      key,
      startX: e.clientX,
      startWidth: widthsRef.current[key],
      minWidth,
      latestWidths: { ...widthsRef.current },
    };
    setResizingCol(key);
  };

  const handleAutoFitColumn = (key: SheetColumnKey) => {
    const col = COLUMNS.find((c) => c.key === key);
    if (!col) return;
    let maxChars = col.label.length + 3;
    const scanLimit = Math.min(rows.length, 300);
    for (let i = 0; i < scanLimit; i++) {
      const display = formatCellDisplay(key, rows[i][key] ?? '');
      if (display.length > maxChars) maxChars = display.length;
    }
    const fitted = Math.max(col.minWidth, Math.min(420, Math.round(maxChars * 7.8 + 26)));
    onColumnWidthsChange({ ...columnWidths, [key]: fitted });
  };

  const handleCopy = useCallback(
    (e: ReactClipboardEvent<HTMLDivElement>) => {
      if (editing || rows.length === 0) return;
      const { minRow, maxRow, minCol, maxCol } = normalizeRange(selection);
      const tsv = serializeDraftRangeToTSV(rows, minRow, maxRow, minCol, maxCol, true);
      e.preventDefault();
      e.clipboardData.setData('text/plain', tsv);
      const count = (maxRow - minRow + 1) * (maxCol - minCol + 1);
      onNotify(`Copied ${count} ${count === 1 ? 'cell' : 'cells'}.`);
    },
    [editing, onNotify, rows, selection]
  );

  const handleCut = useCallback(
    (e: ReactClipboardEvent<HTMLDivElement>) => {
      if (editing || rows.length === 0) return;
      const { minRow, maxRow, minCol, maxCol } = normalizeRange(selection);
      const tsv = serializeDraftRangeToTSV(rows, minRow, maxRow, minCol, maxCol, true);
      e.preventDefault();
      e.clipboardData.setData('text/plain', tsv);
      onClearRange(minRow, maxRow, minCol, maxCol);
    },
    [editing, onClearRange, rows, selection]
  );

  const handlePaste = useCallback(
    (e: ReactClipboardEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      const plainText = e.clipboardData.getData('text/plain');
      const htmlText = e.clipboardData.getData('text/html');
      const isMultiCell =
        plainText.includes('\t') || plainText.includes('\n') || plainText.includes('\r');

      if (editing && !isMultiCell) return;
      if (target && target.dataset.formulaBar === 'true' && !isMultiCell) return;

      let matrix = parseClipboardTSV(plainText);
      if (matrix.length === 0 && htmlText) {
        matrix = parseClipboardHTMLTable(htmlText) ?? [];
      }
      if (matrix.length === 0) return;

      e.preventDefault();

      const startRow = editing ? editing.row : normalizeRange(selection).minRow;
      const startCol = editing ? editing.col : normalizeRange(selection).minCol;
      if (editing) setEditing(null);

      onPasteMatrix(startRow, startCol, matrix);
      const pastedCols = matrix.reduce((m, r) => Math.max(m, r.length), 0);
      setSelection({
        anchor: { row: startRow, col: startCol },
        focus: {
          row: startRow + matrix.length - 1,
          col: Math.min(COLUMNS.length - 1, startCol + Math.max(0, pastedCols - 1)),
        },
      });
      gridWrapperRef.current?.focus({ preventScroll: true });
    },
    [editing, onPasteMatrix, selection]
  );

  useEffect(() => {
    const onWindowPaste = (e: ClipboardEvent) => {
      const wrapper = gridWrapperRef.current;
      if (!wrapper) return;
      const target = e.target as HTMLElement | null;
      if (target && wrapper.contains(target)) return;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[role="dialog"]'))
      ) {
        return;
      }

      const plainText = e.clipboardData?.getData('text/plain') ?? '';
      const htmlText = e.clipboardData?.getData('text/html') ?? '';
      let matrix = parseClipboardTSV(plainText);
      if (matrix.length === 0 && htmlText) {
        matrix = parseClipboardHTMLTable(htmlText) ?? [];
      }
      if (matrix.length === 0) return;

      e.preventDefault();
      const startRow = rowsLenRef.current === 0 ? 0 : normalizeRange(selection).minRow;
      const startCol = rowsLenRef.current === 0 ? 0 : normalizeRange(selection).minCol;
      onPasteMatrix(startRow, startCol, matrix);

      const pastedCols = matrix.reduce((m, r) => Math.max(m, r.length), 0);
      setSelection({
        anchor: { row: startRow, col: startCol },
        focus: {
          row: startRow + matrix.length - 1,
          col: Math.min(COLUMNS.length - 1, startCol + Math.max(0, pastedCols - 1)),
        },
      });
    };

    window.addEventListener('paste', onWindowPaste);
    return () => window.removeEventListener('paste', onWindowPaste);
  }, [onPasteMatrix, selection]);

  const handleGridKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.dataset.formulaBar === 'true') return;

    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey && !editing) {
        e.preventDefault();
        onUndo();
        return;
      }
      if ((k === 'y' || (k === 'z' && e.shiftKey)) && !editing) {
        e.preventDefault();
        onRedo();
        return;
      }
      if (k === 'a' && !editing && rows.length > 0) {
        e.preventDefault();
        setSelection({
          anchor: { row: 0, col: 0 },
          focus: { row: rows.length - 1, col: COLUMNS.length - 1 },
        });
        return;
      }
    }

    if (editing || rows.length === 0) return;

    const { row, col } = selection.focus;
    const moveFocus = (nr: number, nc: number, extend: boolean) => {
      const cr = Math.max(0, Math.min(rows.length - 1, nr));
      const cc = Math.max(0, Math.min(COLUMNS.length - 1, nc));
      setSelection((prev) => ({
        anchor: extend ? prev.anchor : { row: cr, col: cc },
        focus: { row: cr, col: cc },
      }));
      scrollCellIntoView(cr, cc);
    };

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        moveFocus(row + 1, col, e.shiftKey);
        break;
      case 'ArrowUp':
        e.preventDefault();
        moveFocus(row - 1, col, e.shiftKey);
        break;
      case 'ArrowRight':
        e.preventDefault();
        moveFocus(row, col + 1, e.shiftKey);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        moveFocus(row, col - 1, e.shiftKey);
        break;
      case 'Tab':
        e.preventDefault();
        if (e.shiftKey) {
          if (col > 0) moveFocus(row, col - 1, false);
          else if (row > 0) moveFocus(row - 1, COLUMNS.length - 1, false);
        } else {
          if (col < COLUMNS.length - 1) moveFocus(row, col + 1, false);
          else if (row < rows.length - 1) moveFocus(row + 1, 0, false);
        }
        break;
      case 'Enter':
      case 'F2':
        e.preventDefault();
        setEditing({ row, col, value: rows[row]?.[COLUMNS[col].key] ?? '' });
        break;
      case 'Delete':
      case 'Backspace':
        e.preventDefault();
        onClearRange(normSel.minRow, normSel.maxRow, normSel.minCol, normSel.maxCol);
        break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          setEditing({ row, col, value: e.key });
        }
        break;
    }
  };

  const handleDeleteSelectedRows = () => {
    if (rows.length === 0) return;
    const indices: number[] = [];
    for (let r = normSel.minRow; r <= normSel.maxRow; r++) {
      indices.push(r);
    }
    onDeleteRows(indices);
  };

  const sectionLabel = section === 'lexur' ? 'LEXUR' : 'OEM';

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden bg-[#F8F7F4]">
      {/* Spreadsheet Toolbar */}
      <div className="shrink-0 bg-white border-b border-[#E2DDD2] px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Separate LEXUR / OEM switcher */}
          <div className="inline-flex items-center p-0.5 bg-[#F1EEE7] border border-[#E2DDD2] rounded">
            <button
              type="button"
              onClick={() => onSectionChange('lexur')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                section === 'lexur'
                  ? 'bg-[#0B192D] text-white'
                  : 'text-[#4A5568] hover:text-[#0B192D]'
              }`}
            >
              LEXUR ({lexurCount})
            </button>
            <button
              type="button"
              onClick={() => onSectionChange('oem')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                section === 'oem'
                  ? 'bg-[#0B192D] text-white'
                  : 'text-[#4A5568] hover:text-[#0B192D]'
              }`}
            >
              OEM ({oemCount})
            </button>
          </div>

          <button
            type="button"
            onClick={() => onAddRows(1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Row
          </button>
          <button
            type="button"
            onClick={handleDeleteSelectedRows}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {selectedRowCount > 1 ? `Delete (${selectedRowCount})` : 'Delete Row'}
          </button>
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="p-1.5 text-[#1E242B] border border-[#E2DDD2] hover:bg-[#F1EEE7] disabled:opacity-30 disabled:cursor-not-allowed rounded transition-colors cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            className="p-1.5 text-[#1E242B] border border-[#E2DDD2] hover:bg-[#F1EEE7] disabled:opacity-30 disabled:cursor-not-allowed rounded transition-colors cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClearGrid}
            disabled={rows.length === 0}
            title="Clear grid"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#4A5568] hover:text-[#0B192D] hover:bg-[#F1EEE7] disabled:opacity-40 rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Eraser className="w-3.5 h-3.5" />
            Clear Grid
          </button>
          <button
            type="button"
            onClick={onResetColumnWidths}
            title="Reset column widths"
            aria-label="Reset column widths"
            className="p-1.5 text-[#64748B] hover:text-[#0B192D] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onLoadExisting}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5" />
            Load Existing
          </button>
          <button
            type="button"
            onClick={onDownloadTemplate}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Template
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Excel
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#4A5568] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            Export
          </button>
          <button
            type="button"
            onClick={onSaveAllToDatabase}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0B192D] hover:bg-[#142742] border border-[#C6A76A]/55 rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 text-white" />
            Save All to Database
          </button>
        </div>
      </div>

      {/* Formula / Raw Value Bar */}
      <div className="shrink-0 bg-[#F8F7F4] border-b border-[#CFC7B8] px-3 py-1.5 flex items-center gap-2 text-xs">
        <div className="px-2 py-1 bg-white border border-[#CFC7B8] rounded font-mono font-semibold text-[#0B192D] tabular-nums min-w-[44px] text-center shrink-0">
          {rows.length > 0 ? activeCellRef : '—'}
        </div>
        <span className="text-[#4A5568] font-medium whitespace-nowrap shrink-0 hidden sm:inline">
          {activeColDef.label}
        </span>
        <input
          type="text"
          data-formula-bar="true"
          disabled={!activeRow}
          value={editing ? editing.value : activeRawValue}
          placeholder={
            activeRow
              ? 'Raw value (weights display to 2 decimals, no auto-recalculation)'
              : 'Add rows or paste directly from Google Sheets / Excel'
          }
          onChange={(e) => {
            if (!activeRow) return;
            if (editing) setEditing({ ...editing, value: e.target.value });
            else onUpdateCell(selection.focus.row, activeColDef.key, e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && activeRow) {
              e.preventDefault();
              if (editing) commitEdit('down');
              else gridWrapperRef.current?.focus({ preventScroll: true });
            }
          }}
          className="flex-1 min-w-0 px-2.5 py-1 bg-white border border-[#E2DDD2] focus:border-[#0B192D] focus:ring-2 focus:ring-[#C6A76A]/35 rounded font-mono tabular-nums text-xs text-[#1E242B] focus:outline-none disabled:bg-[#F1EEE7]"
        />
        <span className="hidden lg:inline text-[11px] text-[#64748B] tabular-nums whitespace-nowrap shrink-0">
          {selectedCellCount > 1
            ? `${selectedRowCount}R × ${selectedColCount}C selected`
            : `${rows.length} rows · 14 columns`}
        </span>
      </div>

      {/* Exact 14-Column Scrollable Grid */}
      <div
        ref={gridWrapperRef}
        tabIndex={0}
        onKeyDown={handleGridKeyDown}
        onCopy={handleCopy}
        onCut={handleCut}
        onPaste={handlePaste}
        className={`flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden outline-none ${
          isDragSelecting || resizingCol ? 'select-none' : ''
        } ${resizingCol ? 'cursor-col-resize' : ''}`}
      >
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 min-w-0 grid-scroll relative bg-[#F8F7F4]"
        >
          <div className="pb-6 pr-6" style={{ width: ROW_GUTTER_WIDTH + cumulativeTotalWidth + 24 }}>
            <table
              className="border-collapse table-fixed bg-white"
              style={{ width: ROW_GUTTER_WIDTH + cumulativeTotalWidth }}
            >
            <colgroup>
              <col style={{ width: ROW_GUTTER_WIDTH }} />
              {COLUMNS.map((col) => (
                <col key={col.key} style={{ width: columnWidths[col.key] }} />
              ))}
            </colgroup>

            {/* Single horizontal sticky header row with EXACT 14 column labels */}
            <thead ref={theadRef} className="sticky top-0 z-20">
              <tr style={{ height: 48 }}>
                <th
                  onClick={() => {
                    if (rows.length > 0) {
                      setSelection({
                        anchor: { row: 0, col: 0 },
                        focus: { row: rows.length - 1, col: COLUMNS.length - 1 },
                      });
                    }
                  }}
                  title="Select all cells"
                  className="sticky left-0 z-30 bg-[#0B192D] border-b border-r border-white/20 px-1 py-2 text-[14px] font-bold text-white text-center select-none cursor-pointer"
                >
                  #
                </th>

                {COLUMNS.map((col, colIdx) => {
                  const isColActive =
                    rows.length > 0 && colIdx >= normSel.minCol && colIdx <= normSel.maxCol;
                  const isResizing = resizingCol === col.key;
                  return (
                    <th
                      key={col.key}
                      className={`relative border-b border-r border-white/20 px-2.5 py-2 text-[14px] font-bold text-white text-center select-none whitespace-nowrap transition-colors ${
                        isColActive ? 'bg-[#142742]' : 'bg-[#0B192D]'
                      }`}
                      style={
                        isColActive
                          ? { boxShadow: 'inset 0 -3px 0 0 #C6A76A' }
                          : undefined
                      }
                      title={`${col.label} — Drag right border to resize or double-click to auto-fit`}
                    >
                      <span className="block leading-tight">{col.label}</span>

                      <div
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Resize ${col.label} column`}
                        onMouseDown={(e) => handleStartColumnResize(e, col.key, col.minWidth)}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          handleAutoFitColumn(col.key);
                        }}
                        className="absolute top-0 right-0 h-full w-2 -mr-1 cursor-col-resize z-10 group flex items-center justify-center"
                      >
                        <span
                          className={`block h-full w-[2px] transition-colors ${
                            isResizing
                              ? 'bg-[#C6A76A]'
                              : 'bg-transparent group-hover:bg-[#C6A76A]/80'
                          }`}
                        />
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={COLUMNS.length + 1} className="p-12 text-center bg-white">
                    <div className="text-sm font-semibold text-[#0B192D]">
                      {sectionLabel} bulk sheet is ready
                    </div>
                    <p className="text-xs text-[#64748B] mt-1 max-w-md mx-auto">
                      Press Ctrl+V to paste rows directly from Google Sheets or Excel, click
                      Load Existing to edit saved products, or add blank rows to begin.
                    </p>
                    <div className="flex items-center justify-center gap-2 mt-4">
                      <button
                        type="button"
                        onClick={() => onAddRows(10)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0B192D] hover:bg-[#142742] rounded cursor-pointer"
                      >
                        Add 10 Rows
                      </button>
                      <button
                        type="button"
                        onClick={onLoadExisting}
                        className="px-3.5 py-1.5 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded cursor-pointer"
                      >
                        Load Existing
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((row, rowIdx) => {
                  const isRowActive = rowIdx >= normSel.minRow && rowIdx <= normSel.maxRow;
                  return (
                    <tr key={row.rowKey} style={{ height: ROW_HEIGHT }}>
                      <td
                        className={`sticky left-0 z-10 border-b border-r border-[#CFC7B8] p-0 select-none ${
                          isRowActive ? 'bg-[#F5EFE1]' : 'bg-[#F8F7F4]'
                        }`}
                      >
                        <div
                          onMouseDown={(e) => handleRowHeaderMouseDown(e, rowIdx)}
                          className="h-full px-2 flex items-center justify-end font-mono tabular-nums text-[11px] cursor-pointer text-[#64748B]"
                        >
                          <span className={isRowActive ? 'text-[#0B192D] font-semibold' : ''}>
                            {rowIdx + 1}
                          </span>
                        </div>
                      </td>

                      {COLUMNS.map((col, colIdx) => {
                        const isSelected =
                          rowIdx >= normSel.minRow &&
                          rowIdx <= normSel.maxRow &&
                          colIdx >= normSel.minCol &&
                          colIdx <= normSel.maxCol;
                        const isFocused =
                          selection.focus.row === rowIdx && selection.focus.col === colIdx;
                        const isEditingCell =
                          editing?.row === rowIdx && editing?.col === colIdx;

                        const isTopEdge = isSelected && rowIdx === normSel.minRow;
                        const isBottomEdge = isSelected && rowIdx === normSel.maxRow;
                        const isLeftEdge = isSelected && colIdx === normSel.minCol;
                        const isRightEdge = isSelected && colIdx === normSel.maxCol;

                        const rawValue = row[col.key] ?? '';
                        const displayValue = formatCellDisplay(col.key, rawValue);
                        const hasExtraPrecision =
                          WEIGHT_KEYS.has(col.key) && hasUnroundedWeightPrecision(rawValue);

                        const shadowParts: string[] = [];
                        if (isTopEdge) shadowParts.push('inset 0 2px 0 0 #0B192D');
                        if (isBottomEdge) shadowParts.push('inset 0 -2px 0 0 #0B192D');
                        if (isLeftEdge) shadowParts.push('inset 2px 0 0 0 #0B192D');
                        if (isRightEdge) shadowParts.push('inset -2px 0 0 0 #0B192D');
                        if (isFocused && !isEditingCell) {
                          shadowParts.push('inset 0 0 0 2px #0B192D');
                        }

                        return (
                          <td
                            key={col.key}
                            onMouseDown={(e) => handleCellMouseDown(e, rowIdx, colIdx)}
                            onDoubleClick={() => handleCellDoubleClick(rowIdx, colIdx)}
                            title={
                              hasExtraPrecision
                                ? `Displays as ${displayValue} · Original stored value: ${rawValue}`
                                : rawValue || undefined
                            }
                            style={{
                              height: ROW_HEIGHT,
                              boxShadow:
                                shadowParts.length > 0 ? shadowParts.join(', ') : undefined,
                            }}
                            className={`relative border-b border-r border-[#E2DDD2] p-0 align-middle overflow-hidden ${
                              isSelected && !isFocused
                                ? 'bg-[#F5EFE1]/75'
                                : 'bg-white hover:bg-[#F8F7F4]'
                            }`}
                          >
                            {isEditingCell ? (
                              <input
                                ref={inlineInputRef}
                                type="text"
                                value={editing.value}
                                onChange={(e) =>
                                  setEditing({ ...editing, value: e.target.value })
                                }
                                onBlur={() => commitEdit()}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    commitEdit(e.shiftKey ? 'up' : 'down');
                                  } else if (e.key === 'Tab') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    commitEdit(e.shiftKey ? 'left' : 'right');
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setEditing(null);
                                    gridWrapperRef.current?.focus({ preventScroll: true });
                                  }
                                }}
                                className={`w-full h-full px-2 text-xs text-[#1E242B] bg-white outline-none shadow-[inset_0_0_0_2px_#C6A76A] ${
                                  col.isNumericLike
                                    ? 'font-mono tabular-nums text-right'
                                    : 'text-left'
                                }`}
                              />
                            ) : (
                              <div
                                className={`h-full px-2 flex items-center text-xs overflow-hidden whitespace-nowrap ${
                                  col.align === 'right' ? 'justify-end' : 'justify-start'
                                } ${
                                  col.isNumericLike
                                    ? 'font-mono tabular-nums text-[#1E242B]'
                                    : 'text-[#1E242B]'
                                } ${col.key === 'code' ? 'font-medium text-[#0B192D]' : ''}`}
                              >
                                <span className="truncate">{displayValue}</span>
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {rows.length > 0 && (
            <div
              className="px-4 py-2 flex items-center gap-3 border-b border-[#E2DDD2] bg-[#F8F7F4]"
              style={{ width: ROW_GUTTER_WIDTH + cumulativeTotalWidth }}
            >
              <button
                type="button"
                onClick={() => onAddRows(10)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0B192D] hover:text-[#A98B50] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add 10 rows
              </button>
              <span className="text-[11px] text-[#64748B]">
                Pasting from Google Sheets or Excel automatically adds rows · Click Save All to Database when done
              </span>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* Bottom Summary Strip */}
      <div className="shrink-0 h-8 bg-[#F8F7F4] border-t border-[#E2DDD2] px-4 sm:px-6 flex items-center justify-between gap-4 text-[11px] text-[#64748B] tabular-nums">
        <div className="truncate">
          {sectionLabel} Bulk Spreadsheet · {rows.length} rows · Exact 14 columns
        </div>
        <div className="hidden sm:inline whitespace-nowrap shrink-0">
          Ctrl+C / Ctrl+V · Drag border to resize · Auto-scroll on drag selection
        </div>
      </div>
    </div>
  );
}
