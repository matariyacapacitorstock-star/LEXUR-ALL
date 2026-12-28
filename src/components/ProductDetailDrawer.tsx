import { useEffect } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import {
  ProductRecord,
  formatCodeAndMfd,
  formatWeightDisplay,
  hasUnroundedWeightPrecision,
} from '../types/product';
import { StickerPhotoSlot } from './StickerPhotoSlot';

interface ProductDetailDrawerProps {
  record: ProductRecord | null;
  onClose: () => void;
  onEdit: (record: ProductRecord) => void;
  onRequestDelete: (record: ProductRecord) => void;
  onUpdatePhoto: (id: string, slot: 'stickerPhoto1' | 'stickerPhoto2', dataUrl: string | null) => void;
  onPreviewPhoto: (src: string, title: string) => void;
}

function SpecItem({
  label,
  value,
  mono = false,
  note,
}: {
  label: string;
  value: string;
  mono?: boolean;
  note?: string | null;
}) {
  return (
    <div className="py-2 border-b border-[#EFEBE2] last:border-b-0 flex items-baseline justify-between gap-4">
      <span className="text-xs text-[#64748B] shrink-0">{label}</span>
      <div className="text-right min-w-0">
        <div
          className={`text-xs font-medium text-[#1E242B] break-words ${
            mono ? 'font-mono tabular-nums' : ''
          }`}
        >
          {value || <span className="text-[#B8B0A0]">—</span>}
        </div>
        {note && <div className="text-[10.5px] font-mono text-[#64748B]">{note}</div>}
      </div>
    </div>
  );
}

export function ProductDetailDrawer({
  record,
  onClose,
  onEdit,
  onRequestDelete,
  onUpdatePhoto,
  onPreviewPhoto,
}: ProductDetailDrawerProps) {
  useEffect(() => {
    if (!record) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [record, onClose]);

  if (!record) return null;

  const sectionLabel = record.section === 'lexur' ? 'LEXUR' : 'OEM';
  const title = formatCodeAndMfd(record.code, record.mfd);

  const wireDisplay = (val: string, unit: string) => {
    const trimmed = val.trim();
    if (!trimmed) return '';
    return unit ? `${trimmed} ${unit}` : trimmed;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-[#0B192D]/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className="relative w-full max-w-lg bg-white border-l border-[#CFC7B8] h-full flex flex-col shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Product specification details"
      >
        {/* Midnight Navy Header */}
        <div className="px-6 py-4 bg-[#0B192D] border-b border-[#C6A76A]/40 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-white tracking-wide">
              {sectionLabel} Specification
              {record.category ? ` · ${record.category}` : ''}
            </div>
            <h2 className="text-base font-bold text-white truncate mt-0.5">{title}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close specification view"
            className="p-1.5 text-white hover:bg-white/10 rounded transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 bg-[#F8F7F4]">
          {/* Weight Summary Strip (formatted 0.00, zero auto-recalculation) */}
          <div className="grid grid-cols-3 bg-white border border-[#E2DDD2] rounded-md divide-x divide-[#E2DDD2]">
            <div className="px-3 py-2.5 min-w-0">
              <div className="text-[10.5px] text-[#64748B] truncate">Without Che Wt.</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-[#0B192D] mt-0.5">
                {formatWeightDisplay(record.withoutChemicalWeight) || '—'}
              </div>
            </div>
            <div className="px-3 py-2.5 min-w-0">
              <div className="text-[10.5px] text-[#64748B] truncate">Che Wt.</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-[#0B192D] mt-0.5">
                {formatWeightDisplay(record.chemicalWeight) || '—'}
              </div>
            </div>
            <div className="px-3 py-2.5 min-w-0">
              <div className="text-[10.5px] text-[#64748B] truncate">Total Wt.</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-[#0B192D] mt-0.5">
                {formatWeightDisplay(record.totalWeight) || '—'}
              </div>
            </div>
          </div>

          {/* Identification & Film */}
          <section className="bg-white border border-[#E2DDD2] rounded-md px-4 py-3">
            <h3 className="text-xs font-semibold text-[#0B192D] pb-1.5 border-b border-[#E2DDD2]">
              Identification & Film
            </h3>
            <SpecItem label="Product Code" value={record.code} mono />
            <SpecItem label="Category" value={record.category} />
            <SpecItem label="Film Size (mm)" value={record.filmSize} mono />
            <SpecItem label="MFD (µF)" value={record.mfd} mono />
            <SpecItem label="Micron (µm)" value={record.micron} mono />
            <SpecItem label="Can Size" value={record.canSize} />
            <SpecItem label="Cap Size" value={record.capSize} />
          </section>

          {/* Weights Detail */}
          <section className="bg-white border border-[#E2DDD2] rounded-md px-4 py-3">
            <h3 className="text-xs font-semibold text-[#0B192D] pb-1.5 border-b border-[#E2DDD2]">
              Weight Specifications (g)
            </h3>
            <SpecItem
              label="Without Chemical Weight"
              value={formatWeightDisplay(record.withoutChemicalWeight)}
              mono
              note={
                hasUnroundedWeightPrecision(record.withoutChemicalWeight)
                  ? `Stored exact: ${record.withoutChemicalWeight}`
                  : null
              }
            />
            <SpecItem
              label="With Chemical Weight"
              value={formatWeightDisplay(record.chemicalWeight)}
              mono
              note={
                hasUnroundedWeightPrecision(record.chemicalWeight)
                  ? `Stored exact: ${record.chemicalWeight}`
                  : null
              }
            />
            <SpecItem
              label="Total Weight"
              value={formatWeightDisplay(record.totalWeight)}
              mono
              note={
                hasUnroundedWeightPrecision(record.totalWeight)
                  ? `Stored exact: ${record.totalWeight}`
                  : null
              }
            />
          </section>

          {/* Wires & Finishing */}
          <section className="bg-white border border-[#E2DDD2] rounded-md px-4 py-3">
            <h3 className="text-xs font-semibold text-[#0B192D] pb-1.5 border-b border-[#E2DDD2]">
              Wires, Sleeve & Outer Finishing
            </h3>
            <SpecItem
              label="Long Wire"
              value={wireDisplay(record.longWire, record.longWireUnit)}
              mono
            />
            <SpecItem
              label="Short Wire"
              value={wireDisplay(record.shortWire, record.shortWireUnit)}
              mono
            />
            <SpecItem label="Wire Size" value={record.wireSize} />
            <SpecItem label="Sleeve" value={record.sleeve} />
            <SpecItem label="Can Out Sleeve" value={record.canOutSleeve} />
            <SpecItem label="Can Out Wire" value={record.canOutWire} />
          </section>

          {/* Sticker Photos */}
          <section className="bg-white border border-[#E2DDD2] rounded-md p-4 space-y-3">
            <h3 className="text-xs font-semibold text-[#0B192D] pb-1.5 border-b border-[#E2DDD2]">
              Sticker Photos
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <StickerPhotoSlot
                label="Sticker Photo 1"
                src={record.stickerPhoto1}
                onChange={(url) => onUpdatePhoto(record.id, 'stickerPhoto1', url)}
                onPreview={onPreviewPhoto}
                compact
              />
              <StickerPhotoSlot
                label="Sticker Photo 2"
                src={record.stickerPhoto2}
                onChange={(url) => onUpdatePhoto(record.id, 'stickerPhoto2', url)}
                onPreview={onPreviewPhoto}
                compact
              />
            </div>
          </section>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-white border-t border-[#E2DDD2] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onRequestDelete(record)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>

          <button
            type="button"
            onClick={() => onEdit(record)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#0B192D] hover:bg-[#142742] border border-[#C6A76A]/50 rounded transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 text-white" />
            Edit Product
          </button>
        </div>
      </aside>
    </div>
  );
}
