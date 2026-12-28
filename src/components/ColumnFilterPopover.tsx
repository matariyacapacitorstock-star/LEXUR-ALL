import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Filter, Search, X } from 'lucide-react';

interface ColumnFilterPopoverProps {
  label: string;
  options: string[];
  selectedValues: string[]; // empty array means "no filter / all selected"
  align?: 'left' | 'center';
  onApply: (nextSelected: string[]) => void;
  onClear: () => void;
}

interface PopupCoords {
  top: number;
  left: number;
  maxHeight: number;
}

const POPUP_WIDTH = 240;

export function ColumnFilterPopover({
  label,
  options,
  selectedValues,
  align = 'center',
  onApply,
  onClear,
}: ColumnFilterPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState<Set<string>>(new Set());
  const [coords, setCoords] = useState<PopupCoords>({ top: 0, left: 0, maxHeight: 340 });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);

  const isActive = selectedValues.length > 0;

  const visibleOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, searchQuery]);

  const updatePopupPosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const margin = 8;

    let left =
      align === 'left'
        ? rect.left
        : rect.left + rect.width / 2 - POPUP_WIDTH / 2;
    left = Math.max(margin, Math.min(window.innerWidth - POPUP_WIDTH - margin, left));

    const spaceBelow = window.innerHeight - rect.bottom - margin - 6;
    const maxHeight = Math.max(220, Math.min(360, spaceBelow));
    const top = Math.min(rect.bottom + 6, window.innerHeight - maxHeight - margin);

    setCoords({
      top: Math.max(margin, top),
      left,
      maxHeight,
    });
  }, [align]);

  const handleToggleOpen = () => {
    if (!isOpen) {
      if (selectedValues.length > 0) {
        const valid = selectedValues.filter((v) => options.includes(v));
        setDraft(new Set(valid.length > 0 ? valid : options));
      } else {
        setDraft(new Set(options));
      }
      setSearchQuery('');
      updatePopupPosition();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  // Focus live search input when popup opens
  useEffect(() => {
    if (isOpen) {
      const raf = requestAnimationFrame(() => searchInputRef.current?.focus());
      return () => cancelAnimationFrame(raf);
    }
  }, [isOpen]);

  // Select All applies strictly to the currently visible search results while preserving other selections
  const allVisibleChecked =
    visibleOptions.length > 0 && visibleOptions.every((opt) => draft.has(opt));
  const someVisibleChecked =
    visibleOptions.some((opt) => draft.has(opt)) && !allVisibleChecked;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleChecked;
    }
  }, [someVisibleChecked, isOpen]);

  // Reposition on scroll/resize and close on click outside or Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleScrollOrResize = (e: Event) => {
      if (popupRef.current && e.target instanceof Node && popupRef.current.contains(e.target)) {
        return;
      }
      updatePopupPosition();
    };

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, updatePopupPosition]);

  const handleToggleSelectAll = () => {
    setDraft((prev) => {
      const next = new Set(prev);
      if (allVisibleChecked) {
        visibleOptions.forEach((opt) => next.delete(opt));
      } else {
        visibleOptions.forEach((opt) => next.add(opt));
      }
      return next;
    });
  };

  const handleToggleOption = (opt: string) => {
    setDraft((prev) => {
      const next = new Set(prev);
      if (next.has(opt)) next.delete(opt);
      else next.add(opt);
      return next;
    });
  };

  const handleApply = () => {
    if (draft.size === 0 || draft.size === options.length) {
      onClear();
    } else {
      onApply(Array.from(draft));
    }
    setSearchQuery('');
    setIsOpen(false);
  };

  const handleClear = () => {
    onClear();
    setSearchQuery('');
    setIsOpen(false);
  };

  const isSearching = searchQuery.trim().length > 0;

  return (
    <div className="relative inline-flex items-center">
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleToggleOpen();
        }}
        title={isActive ? `${label} filter active (${selectedValues.length})` : `Filter ${label}`}
        aria-label={`Filter ${label}`}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={`p-1 rounded transition-colors cursor-pointer shrink-0 ${
          isActive
            ? 'text-[#C6A76A] bg-white/15 hover:bg-white/25'
            : 'text-white hover:bg-white/15'
        }`}
      >
        <Filter className="w-3.5 h-3.5" fill={isActive ? '#C6A76A' : 'none'} />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={popupRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: POPUP_WIDTH,
              maxHeight: coords.maxHeight,
            }}
            className="z-[90] flex flex-col bg-white border border-[#CFC7B8] rounded-md shadow-2xl text-left font-normal text-xs text-[#1E242B] overflow-hidden"
          >
            {/* Fixed header */}
            <div className="shrink-0 px-3 py-2 bg-[#F8F7F4] border-b border-[#E2DDD2] flex items-center justify-between">
              <span className="font-semibold text-[#0B192D] text-[11.5px]">Filter {label}</span>
              <span className="text-[11px] text-[#64748B] tabular-nums">
                {draft.size}/{options.length}
              </span>
            </div>

            {/* Fixed live search input (above Select All) */}
            <div className="shrink-0 px-2.5 py-2 bg-white border-b border-[#E2DDD2]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${label.toLowerCase()}…`}
                  aria-label={`Search ${label} options`}
                  className="w-full pl-7 pr-6 py-1.5 text-[11.5px] bg-[#F8F7F4] border border-[#CFC7B8] rounded text-[#1E242B] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#0B192D]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="p-0.5 text-[#64748B] hover:text-[#0B192D] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Fixed Select All row (applies to current search results) */}
            {visibleOptions.length > 0 && (
              <label className="shrink-0 px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-[#F5EFE1]/45 font-semibold text-[#0B192D] bg-white border-b border-[#E2DDD2]">
                <span className="flex items-center gap-2 min-w-0">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allVisibleChecked}
                    onChange={handleToggleSelectAll}
                    className="accent-[#0B192D] cursor-pointer shrink-0"
                  />
                  <span className="truncate">
                    {isSearching ? 'Select All Results' : 'Select All'}
                  </span>
                </span>
                {isSearching && (
                  <span className="text-[10.5px] font-normal text-[#64748B] tabular-nums shrink-0">
                    {visibleOptions.length}
                  </span>
                )}
              </label>
            )}

            {/* Vertically scrollable checkbox list */}
            {options.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-[#64748B]">
                No values available
              </div>
            ) : visibleOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-[#64748B]">
                No matches for &ldquo;{searchQuery.trim()}&rdquo;
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto grid-scroll divide-y divide-[#F1EEE7]">
                {visibleOptions.map((opt) => (
                  <label
                    key={opt}
                    className="px-3 py-1.5 flex items-center gap-2 cursor-pointer hover:bg-[#F5EFE1]/45"
                  >
                    <input
                      type="checkbox"
                      checked={draft.has(opt)}
                      onChange={() => handleToggleOption(opt)}
                      className="accent-[#0B192D] cursor-pointer shrink-0"
                    />
                    <span className="truncate font-mono text-[11.5px] text-[#1E242B]" title={opt}>
                      {opt}
                    </span>
                  </label>
                ))}
              </div>
            )}

            {/* Fixed Footer Buttons */}
            <div className="shrink-0 px-2.5 py-2 bg-[#F8F7F4] border-t border-[#E2DDD2] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleClear}
                className="px-2.5 py-1 text-[11px] font-medium text-[#4A5568] hover:text-[#0B192D] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer whitespace-nowrap"
              >
                Clear Filter
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#0B192D] hover:bg-[#142742] rounded transition-colors cursor-pointer whitespace-nowrap"
              >
                Apply Filter
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
