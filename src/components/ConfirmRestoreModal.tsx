import { Upload, X } from 'lucide-react';

interface ConfirmRestoreModalProps {
  isOpen: boolean;
  fileName: string;
  lexurCount: number;
  oemCount: number;
  existingLexurCount: number;
  existingOemCount: number;
  exportedAt: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmRestoreModal({
  isOpen,
  fileName,
  lexurCount,
  oemCount,
  existingLexurCount,
  existingOemCount,
  exportedAt,
  onConfirm,
  onCancel,
}: ConfirmRestoreModalProps) {
  if (!isOpen) return null;

  const formattedDate = exportedAt
    ? (() => {
        const d = new Date(exportedAt);
        return Number.isNaN(d.getTime()) ? exportedAt : d.toLocaleString();
      })()
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="restore-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B192D]/60 backdrop-blur-[1px] p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md bg-white border border-[#CFC7B8] rounded-md shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-[#0B192D] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-white shrink-0" />
            <h2 id="restore-modal-title" className="text-sm font-semibold text-white">
              Restore Data Backup?
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="text-white hover:opacity-80 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs text-[#1E242B]">
          <p className="leading-relaxed">
            Restoring <span className="font-semibold text-[#0B192D]">{fileName}</span> will replace
            your currently saved LEXUR and OEM databases on this browser.
          </p>

          <div className="border border-[#E2DDD2] rounded bg-[#F8F7F4] p-3 space-y-1.5 tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-[#4A5568]">LEXUR records</span>
              <span>
                <span className="text-[#64748B]">{existingLexurCount}</span>
                <span className="mx-1.5 text-[#9E9381]">→</span>
                <span className="font-semibold text-[#0B192D]">{lexurCount}</span>
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#4A5568]">OEM records</span>
              <span>
                <span className="text-[#64748B]">{existingOemCount}</span>
                <span className="mx-1.5 text-[#9E9381]">→</span>
                <span className="font-semibold text-[#0B192D]">{oemCount}</span>
              </span>
            </div>
            {formattedDate && (
              <div className="flex items-center justify-between pt-1 border-t border-[#E2DDD2]">
                <span className="text-[#4A5568]">Backup date</span>
                <span className="text-[#1E242B] font-medium">{formattedDate}</span>
              </div>
            )}
          </div>

          <p className="text-[11px] text-[#64748B]">
            Legacy combined Can / Cap values (if any) are automatically split into Can Size and Cap
            Size.
          </p>
        </div>

        <div className="px-5 py-3 bg-[#F8F7F4] border-t border-[#E2DDD2] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-1.5 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-3.5 py-1.5 text-xs font-semibold text-[#0B192D] bg-[#C6A76A] hover:bg-[#b59557] rounded cursor-pointer"
          >
            Restore Backup
          </button>
        </div>
      </div>
    </div>
  );
}
