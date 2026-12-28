import { useRef, type ChangeEvent } from 'react';
import { ImagePlus, Maximize2, RefreshCw, Trash2 } from 'lucide-react';

interface StickerPhotoSlotProps {
  label: string;
  src: string | null;
  onChange: (dataUrl: string | null) => void;
  onPreview: (src: string, label: string) => void;
  compact?: boolean;
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export function StickerPhotoSlot({
  label,
  src,
  onChange,
  onPreview,
  compact = false,
}: StickerPhotoSlotProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    try {
      const dataUrl = await readImageAsDataUrl(file);
      onChange(dataUrl);
    } catch {
      // Ignore read failures gracefully
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[#1E242B]">{label}</span>
        {src && (
          <button
            type="button"
            onClick={() => onPreview(src, label)}
            className="text-[11px] font-medium text-[#0B192D] hover:text-[#A98B50] inline-flex items-center gap-1 cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
            View Full Size
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected}
        className="hidden"
      />

      {src ? (
        <div
          className={`relative border border-[#CFC7B8] rounded-md bg-white overflow-hidden group ${
            compact ? 'h-36' : 'h-48'
          }`}
        >
          <img
            src={src}
            alt={label}
            onClick={() => onPreview(src, label)}
            className="w-full h-full object-contain p-1.5 cursor-zoom-in"
          />
          <div className="px-2.5 py-1.5 bg-[#0B192D]/90 absolute bottom-0 inset-x-0 flex items-center justify-end gap-2 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={() => onPreview(src, label)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white hover:text-[#C6A76A] cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
              View
            </button>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white hover:text-[#C6A76A] cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Replace
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white hover:text-red-200 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`w-full border border-dashed border-[#CFC7B8] hover:border-[#C6A76A] bg-[#F8F7F4] hover:bg-[#F5EFE1]/40 rounded-md flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
            compact ? 'h-32 px-3' : 'h-44 px-4'
          }`}
        >
          <ImagePlus className="w-5 h-5 text-[#64748B]" />
          <span className="text-xs font-medium text-[#1E242B]">Upload {label}</span>
          <span className="text-[11px] text-[#64748B]">PNG, JPG, or WebP</span>
        </button>
      )}
    </div>
  );
}
