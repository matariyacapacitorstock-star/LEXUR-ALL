import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileJson,
  FolderUp,
  Loader2,
  Upload,
} from 'lucide-react';

export type ActiveView = 'products' | 'spreadsheet' | 'form';

interface TopBarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  onOpenImport: () => void;
  onDownloadWeb: () => void;
  onDownloadBackup: () => void;
  onSelectRestoreFile: (file: File) => void;
  isDownloadingWeb?: boolean;
}

export function TopBar({
  activeView,
  onNavigate,
  onOpenImport,
  onDownloadWeb,
  onDownloadBackup,
  onSelectRestoreFile,
  isDownloadingWeb = false,
}: TopBarProps) {
  const [isBackupMenuOpen, setIsBackupMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isBackupMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsBackupMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsBackupMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isBackupMenuOpen]);

  const handleRestoreChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      onSelectRestoreFile(file);
    }
  };

  return (
    <header className="h-14 shrink-0 bg-[#0B192D] border-b border-[#C6A76A]/35 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-6 relative z-30">
      {/* Zone 1: Single-line LEXUR brand wordmark */}
      <button
        type="button"
        onClick={() => onNavigate('products')}
        className="font-display text-xl sm:text-2xl font-bold tracking-[0.14em] text-[#C6A76A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A76A]/50 rounded-sm"
      >
        LEXUR
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav className="flex items-center gap-3 sm:gap-7 text-xs sm:text-sm font-medium overflow-x-auto min-w-0">
        <button
          type="button"
          onClick={() => onNavigate('products')}
          className={`relative h-14 px-1 flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer text-white ${
            activeView === 'products' ? 'font-bold' : 'font-medium hover:text-white'
          }`}
        >
          Products
          {activeView === 'products' && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#C6A76A]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('spreadsheet')}
          className={`relative h-14 px-1 flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer text-white ${
            activeView === 'spreadsheet' ? 'font-bold' : 'font-medium hover:text-white'
          }`}
        >
          Bulk Spreadsheet
          {activeView === 'spreadsheet' && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#C6A76A]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('form')}
          className={`relative h-14 px-1 flex items-center whitespace-nowrap shrink-0 transition-colors cursor-pointer text-white ${
            activeView === 'form' ? 'font-bold' : 'font-medium hover:text-white'
          }`}
        >
          Add Product
          {activeView === 'form' && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#C6A76A]" />
          )}
        </button>
      </nav>

      {/* Zone 3: Top-right toolbar actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onDownloadWeb}
          disabled={isDownloadingWeb}
          title="Download complete standalone offline HTML website with all existing stock data"
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-white bg-[#142742] hover:bg-[#1e3554] disabled:opacity-60 disabled:cursor-wait border border-[#C6A76A]/65 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A76A]/60"
        >
          {isDownloadingWeb ? (
            <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5 text-white" />
          )}
          <span className="hidden md:inline">Download Web</span>
          <span className="md:hidden">Web</span>
        </button>

        {/* Backup dropdown (Download Data Backup + Restore Backup) */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setIsBackupMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={isBackupMenuOpen}
            title="Download or restore data backup"
            className="inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold text-white bg-[#142742] hover:bg-[#1e3554] border border-white/30 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A76A]/60"
          >
            <span className="hidden lg:inline">Backup</span>
            <span className="lg:hidden sr-only">Backup</span>
            <FileJson className="w-3.5 h-3.5 text-white lg:hidden" />
            <ChevronDown className="w-3.5 h-3.5 text-white" />
          </button>

          {isBackupMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full mt-1.5 w-60 bg-white border border-[#CFC7B8] rounded-md shadow-xl overflow-hidden z-50 py-1"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsBackupMenuOpen(false);
                  onDownloadBackup();
                }}
                className="w-full px-3.5 py-2.5 text-left flex items-start gap-2.5 hover:bg-[#F5EFE1]/60 transition-colors cursor-pointer"
              >
                <FileJson className="w-4 h-4 text-[#0B192D] shrink-0 mt-0.5" />
                <span className="flex flex-col">
                  <span className="text-xs font-semibold text-[#0B192D]">
                    Download Data Backup
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    Save all LEXUR &amp; OEM data as JSON
                  </span>
                </span>
              </button>

              <div className="my-1 border-t border-[#EFEBE2]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsBackupMenuOpen(false);
                  restoreInputRef.current?.click();
                }}
                className="w-full px-3.5 py-2.5 text-left flex items-start gap-2.5 hover:bg-[#F5EFE1]/60 transition-colors cursor-pointer"
              >
                <FolderUp className="w-4 h-4 text-[#0B192D] shrink-0 mt-0.5" />
                <span className="flex flex-col">
                  <span className="text-xs font-semibold text-[#0B192D]">Restore Backup</span>
                  <span className="text-[11px] text-[#64748B]">
                    Load a saved JSON backup file
                  </span>
                </span>
              </button>
            </div>
          )}

          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleRestoreChange}
          />
        </div>

        <button
          type="button"
          onClick={onOpenImport}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold text-[#0B192D] bg-[#C6A76A] hover:bg-[#b59557] rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A76A]/60"
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Import Excel</span>
          <span className="sm:hidden">Import</span>
        </button>
      </div>
    </header>
  );
}
