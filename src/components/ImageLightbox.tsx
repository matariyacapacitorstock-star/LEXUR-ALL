import { useEffect } from 'react';
import { Download, X } from 'lucide-react';

interface ImageLightboxProps {
  src: string | null;
  title: string;
  onClose: () => void;
}

export function ImageLightbox({ src, title, onClose }: ImageLightboxProps) {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#0B192D]/90 flex flex-col p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between gap-4 pb-3 border-b border-white/15 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-sm font-semibold text-white truncate">{title}</span>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={src}
            download={`${title.replace(/[^a-z0-9]+/gi, '_')}.png`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B192D] bg-[#C6A76A] hover:bg-[#b59457] rounded transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close full-size image"
            className="p-1.5 text-white hover:bg-white/10 rounded transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center min-h-0 pt-4">
        <img
          src={src}
          alt={title}
          onClick={(e) => e.stopPropagation()}
          className="max-w-full max-h-full object-contain rounded border border-[#C6A76A]/40 shadow-2xl bg-white"
        />
      </div>
    </div>
  );
}
