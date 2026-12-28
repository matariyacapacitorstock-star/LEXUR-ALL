import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Plus, Save } from 'lucide-react';
import {
  ProductFields,
  ProductRecord,
  SectionId,
  WIRE_UNITS,
  formatWeightDisplay,
  hasUnroundedWeightPrecision,
} from '../types/product';
import { StickerPhotoSlot } from './StickerPhotoSlot';

interface ProductFormViewProps {
  section: SectionId;
  editingRecord: ProductRecord | null;
  existingCategories: string[];
  onSave: (fields: ProductFields, existingId: string | null) => void;
  onCancel: () => void;
  onPreviewPhoto: (src: string, title: string) => void;
}

const EMPTY_FIELDS: ProductFields = {
  mfd: '',
  code: '',
  canSize: '',
  capSize: '',
  withoutChemicalWeight: '',
  chemicalWeight: '',
  totalWeight: '',
  shortWire: '',
  longWire: '',
  sleeve: '',
  micron: '',
  wireSize: '',
  canOutSleeve: '',
  canOutWire: '',
  filmSize: '',
  category: '',
  longWireUnit: 'mm',
  shortWireUnit: 'mm',
  stickerPhoto1: null,
  stickerPhoto2: null,
};

export function ProductFormView({
  section,
  editingRecord,
  existingCategories,
  onSave,
  onCancel,
  onPreviewPhoto,
}: ProductFormViewProps) {
  const [form, setForm] = useState<ProductFields>(EMPTY_FIELDS);
  const [customCategoryMode, setCustomCategoryMode] = useState(false);

  useEffect(() => {
    if (editingRecord) {
      setForm({
        mfd: editingRecord.mfd ?? '',
        code: editingRecord.code ?? '',
        canSize: editingRecord.canSize ?? '',
        capSize: editingRecord.capSize ?? '',
        withoutChemicalWeight: editingRecord.withoutChemicalWeight ?? '',
        chemicalWeight: editingRecord.chemicalWeight ?? '',
        totalWeight: editingRecord.totalWeight ?? '',
        shortWire: editingRecord.shortWire ?? '',
        longWire: editingRecord.longWire ?? '',
        sleeve: editingRecord.sleeve ?? '',
        micron: editingRecord.micron ?? '',
        wireSize: editingRecord.wireSize ?? '',
        canOutSleeve: editingRecord.canOutSleeve ?? '',
        canOutWire: editingRecord.canOutWire ?? '',
        filmSize: editingRecord.filmSize ?? '',
        category: editingRecord.category ?? '',
        longWireUnit: editingRecord.longWireUnit || 'mm',
        shortWireUnit: editingRecord.shortWireUnit || 'mm',
        stickerPhoto1: editingRecord.stickerPhoto1 ?? null,
        stickerPhoto2: editingRecord.stickerPhoto2 ?? null,
      });
      setCustomCategoryMode(
        Boolean(
          editingRecord.category && !existingCategories.includes(editingRecord.category)
        )
      );
    } else {
      setForm(EMPTY_FIELDS);
      setCustomCategoryMode(existingCategories.length === 0);
    }
  }, [editingRecord, existingCategories]);

  const updateField = <K extends keyof ProductFields>(key: K, value: ProductFields[K]) => {
    // Store raw values verbatim — zero automatic recalculation of weights
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave(form, editingRecord?.id ?? null);
  };

  const sectionLabel = section === 'lexur' ? 'LEXUR' : 'OEM';

  const weightPreview = (val: string) => {
    const formatted = formatWeightDisplay(val);
    if (!formatted) return null;
    const differs = hasUnroundedWeightPrecision(val);
    return (
      <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
        {differs ? `Displays ${formatted} (stored exact)` : `Displays ${formatted}`}
      </span>
    );
  };

  const inputClass =
    'w-full px-3 py-2 text-xs text-[#1E242B] bg-white border border-[#CFC7B8] rounded focus:outline-none focus:border-[#0B192D] focus:ring-2 focus:ring-[#C6A76A]/35 transition-shadow';
  const numericInputClass = `${inputClass} font-mono tabular-nums text-right`;
  const labelClass = 'block text-xs font-semibold text-[#1E242B] mb-1';

  return (
    <div className="flex-1 overflow-y-auto bg-[#F8F7F4]">
      <form
        onSubmit={handleSubmit}
        className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5"
      >
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2DDD2]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onCancel}
              aria-label="Back to products"
              className="p-1.5 text-[#4A5568] hover:text-[#0B192D] hover:bg-white border border-[#E2DDD2] rounded transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[#A98B50] tracking-wide">
                {sectionLabel} Section · {editingRecord ? 'Edit Specification' : 'New Specification'}
              </div>
              <h1 className="text-lg font-semibold text-[#0B192D] truncate">
                {editingRecord
                  ? `Edit Product${editingRecord.code ? ` — ${editingRecord.code}` : ''}`
                  : 'Add New Product'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B192D] hover:bg-[#142742] border border-[#C6A76A]/50 rounded transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-white" />
              Save Product
            </button>
          </div>
        </div>

        {/* Section 1: Core Identification & Dimensions */}
        <section className="bg-white border border-[#E2DDD2] rounded-md p-5 space-y-4">
          <h2 className="text-xs font-semibold text-[#0B192D] pb-2 border-b border-[#E2DDD2]">
            Core Identification & Dimensions
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-4">
            <div>
              <label htmlFor="form-code" className={labelClass}>
                Product Code
              </label>
              <input
                id="form-code"
                type="text"
                value={form.code}
                onChange={(e) => updateField('code', e.target.value)}
                placeholder="e.g. LXR-125"
                className={inputClass}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="form-category" className="text-xs font-semibold text-[#1E242B]">
                  Category
                </label>
                {existingCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCustomCategoryMode((prev) => !prev)}
                    className="text-[11px] font-medium text-[#A98B50] hover:text-[#0B192D] inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    {customCategoryMode ? 'Choose existing' : 'New category'}
                  </button>
                )}
              </div>
              {customCategoryMode || existingCategories.length === 0 ? (
                <input
                  id="form-category"
                  type="text"
                  value={form.category}
                  onChange={(e) => updateField('category', e.target.value)}
                  placeholder="Enter category name"
                  className={inputClass}
                />
              ) : (
                <select
                  id="form-category"
                  value={form.category}
                  onChange={(e) => updateField('category', e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select category…</option>
                  {existingCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label htmlFor="form-filmSize" className={labelClass}>
                Film Size (mm)
              </label>
              <input
                id="form-filmSize"
                type="text"
                value={form.filmSize}
                onChange={(e) => updateField('filmSize', e.target.value)}
                placeholder="e.g. 5.5X30, 5X37.5, 4X75"
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="form-mfd" className={labelClass}>
                MFD (µF)
              </label>
              <input
                id="form-mfd"
                type="text"
                value={form.mfd}
                onChange={(e) => updateField('mfd', e.target.value)}
                placeholder="e.g. 12.5 or 40-60"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="form-micron" className={labelClass}>
                Micron (µm)
              </label>
              <input
                id="form-micron"
                type="text"
                value={form.micron}
                onChange={(e) => updateField('micron', e.target.value)}
                placeholder="e.g. 5.5X30 or 6.0"
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="form-canSize" className={labelClass}>
                Can Size
              </label>
              <input
                id="form-canSize"
                type="text"
                value={form.canSize}
                onChange={(e) => updateField('canSize', e.target.value)}
                placeholder="e.g. 30X50"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="form-capSize" className={labelClass}>
                Cap Size
              </label>
              <input
                id="form-capSize"
                type="text"
                value={form.capSize}
                onChange={(e) => updateField('capSize', e.target.value)}
                placeholder="e.g. 25X42"
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* Section 2: Weight Specifications (Independent, No Auto-Recalculation) */}
        <section className="bg-white border border-[#E2DDD2] rounded-md p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[#E2DDD2]">
            <h2 className="text-xs font-semibold text-[#0B192D]">Weight Specifications (g)</h2>
            <span className="text-[11px] text-[#64748B]">
              Stored independently · Displayed to 2 decimal places · No automatic recalculation
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="form-withoutChemicalWeight"
                  className="text-xs font-semibold text-[#1E242B]"
                >
                  Without Chemical Weight (g)
                </label>
              </div>
              <input
                id="form-withoutChemicalWeight"
                type="text"
                value={form.withoutChemicalWeight}
                onChange={(e) => updateField('withoutChemicalWeight', e.target.value)}
                placeholder="0.00"
                className={numericInputClass}
              />
              <div className="mt-1 min-h-[16px] text-right">
                {weightPreview(form.withoutChemicalWeight)}
              </div>
            </div>

            <div>
              <label
                htmlFor="form-chemicalWeight"
                className="block text-xs font-semibold text-[#1E242B] mb-1"
              >
                With Chemical Weight (g)
              </label>
              <input
                id="form-chemicalWeight"
                type="text"
                value={form.chemicalWeight}
                onChange={(e) => updateField('chemicalWeight', e.target.value)}
                placeholder="0.00"
                className={numericInputClass}
              />
              <div className="mt-1 min-h-[16px] text-right">
                {weightPreview(form.chemicalWeight)}
              </div>
            </div>

            <div>
              <label
                htmlFor="form-totalWeight"
                className="block text-xs font-semibold text-[#1E242B] mb-1"
              >
                Total Weight (g)
              </label>
              <input
                id="form-totalWeight"
                type="text"
                value={form.totalWeight}
                onChange={(e) => updateField('totalWeight', e.target.value)}
                placeholder="0.00"
                className={numericInputClass}
              />
              <div className="mt-1 min-h-[16px] text-right">
                {weightPreview(form.totalWeight)}
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Wires, Sleeve & Outer Finishing */}
        <section className="bg-white border border-[#E2DDD2] rounded-md p-5 space-y-4">
          <h2 className="text-xs font-semibold text-[#0B192D] pb-2 border-b border-[#E2DDD2]">
            Wires, Sleeve & Outer Finishing
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-4">
            <div>
              <label htmlFor="form-longWire" className={labelClass}>
                Long Wire
              </label>
              <div className="flex items-stretch gap-1.5">
                <input
                  id="form-longWire"
                  type="text"
                  value={form.longWire}
                  onChange={(e) => updateField('longWire', e.target.value)}
                  placeholder="e.g. 180"
                  className={inputClass}
                />
                <select
                  aria-label="Long Wire unit"
                  value={form.longWireUnit}
                  onChange={(e) => updateField('longWireUnit', e.target.value)}
                  className="px-2.5 py-2 text-xs text-[#1E242B] bg-[#F8F7F4] border border-[#CFC7B8] rounded focus:outline-none focus:border-[#0B192D] shrink-0"
                >
                  {WIRE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="form-shortWire" className={labelClass}>
                Short Wire
              </label>
              <div className="flex items-stretch gap-1.5">
                <input
                  id="form-shortWire"
                  type="text"
                  value={form.shortWire}
                  onChange={(e) => updateField('shortWire', e.target.value)}
                  placeholder="e.g. 120"
                  className={inputClass}
                />
                <select
                  aria-label="Short Wire unit"
                  value={form.shortWireUnit}
                  onChange={(e) => updateField('shortWireUnit', e.target.value)}
                  className="px-2.5 py-2 text-xs text-[#1E242B] bg-[#F8F7F4] border border-[#CFC7B8] rounded focus:outline-none focus:border-[#0B192D] shrink-0"
                >
                  {WIRE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="form-wireSize" className={labelClass}>
                Wire Size
              </label>
              <input
                id="form-wireSize"
                type="text"
                value={form.wireSize}
                onChange={(e) => updateField('wireSize', e.target.value)}
                placeholder="e.g. 0.5 BIG, 0.75 SQ"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="form-sleeve" className={labelClass}>
                Sleeve
              </label>
              <input
                id="form-sleeve"
                type="text"
                value={form.sleeve}
                onChange={(e) => updateField('sleeve', e.target.value)}
                placeholder="e.g. 4mm PVC"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="form-canOutSleeve" className={labelClass}>
                Can Out Sleeve
              </label>
              <input
                id="form-canOutSleeve"
                type="text"
                value={form.canOutSleeve}
                onChange={(e) => updateField('canOutSleeve', e.target.value)}
                placeholder="e.g. 32mm Heat"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="form-canOutWire" className={labelClass}>
                Can Out Wire
              </label>
              <input
                id="form-canOutWire"
                type="text"
                value={form.canOutWire}
                onChange={(e) => updateField('canOutWire', e.target.value)}
                placeholder="e.g. 150mm"
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* Section 4: Sticker Photos */}
        <section className="bg-white border border-[#E2DDD2] rounded-md p-5 space-y-4">
          <h2 className="text-xs font-semibold text-[#0B192D] pb-2 border-b border-[#E2DDD2]">
            Sticker Photos
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <StickerPhotoSlot
              label="Sticker Photo 1"
              src={form.stickerPhoto1}
              onChange={(dataUrl) => updateField('stickerPhoto1', dataUrl)}
              onPreview={onPreviewPhoto}
            />
            <StickerPhotoSlot
              label="Sticker Photo 2"
              src={form.stickerPhoto2}
              onChange={(dataUrl) => updateField('stickerPhoto2', dataUrl)}
              onPreview={onPreviewPhoto}
            />
          </div>
        </section>

        {/* Bottom Action Bar */}
        <div className="flex items-center justify-end gap-2.5 pt-1 pb-6">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2.5 text-xs font-medium text-[#1E242B] bg-white border border-[#CFC7B8] hover:bg-[#F1EEE7] rounded transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0B192D] hover:bg-[#142742] border border-[#C6A76A]/50 rounded transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-white" />
            Save Product
          </button>
        </div>
      </form>
    </div>
  );
}
