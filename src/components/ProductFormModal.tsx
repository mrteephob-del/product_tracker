import { useState, useEffect } from 'react';
import {
  X,
  Check,
  Calculator,
  Tag,
  Sparkles,
  ExternalLink,
  Plus,
  History,
  TrendingDown,
  TrendingUp,
  CopyPlus,
} from 'lucide-react';
import {
  COMMON_UNITS,
  DEFAULT_CATEGORIES,
  type CompetitorProduct,
  type Platform,
  type ProductDraft,
} from '../types/product';
import {
  calcDiscountPercent,
  calcPricePerUnit,
  formatBaht,
  formatPricePerUnit,
  formatSoldCount,
} from '../utils/format';
import { computeDraftDiff } from '../utils/history';
import { ProductThumbnail } from './ProductThumbnail';

interface ProductFormModalProps {
  draft: ProductDraft | null;
  matchedProduct?: CompetitorProduct | null;
  bannerMessage?: string;
  existingCategories: string[];
  onClose: () => void;
  onSwitchToNewRecord?: () => void;
  onSave: (draft: ProductDraft, recordSnapshot: boolean) => void;
}

const SOURCE_LABELS: Record<ProductDraft['source'], string> = {
  url: 'ดึงจากลิงก์อัตโนมัติ',
  bookmarklet: 'ดึง 1 คลิกจาก Bookmarklet',
  'text-ai': 'แกะจากข้อความด้วย AI',
  'text-parser': 'แกะจากข้อความ (Smart Parser)',
  'image-ai': 'แกะจากแคปหน้าจอด้วย AI',
  'image-manual': 'กรอกข้อมูลพร้อมรูปประกอบ',
  manual: 'กรอกข้อมูลด้วยตนเอง',
};

export function ProductFormModal({
  draft,
  matchedProduct,
  bannerMessage,
  existingCategories,
  onClose,
  onSwitchToNewRecord,
  onSave,
}: ProductFormModalProps) {
  const [form, setForm] = useState<ProductDraft | null>(draft);
  const [recordSnapshot, setRecordSnapshot] = useState(true);
  const [tagInput, setTagInput] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [showCustomCategory, setShowCustomCategory] = useState(false);

  useEffect(() => {
    setForm(draft);
    // Default to logging a snapshot whenever updating via matched clip, or off until metrics change on plain edit
    setRecordSnapshot(Boolean(matchedProduct || !draft?.id));
    setTagInput('');
    setCustomCategory('');
    setShowCustomCategory(false);
  }, [draft, matchedProduct]);

  if (!form) return null;

  const isEditing = Boolean(form.id);
  const isDuplicateUpdate = Boolean(matchedProduct && form.id === matchedProduct.id);
  const diffSummary = matchedProduct ? computeDraftDiff(matchedProduct, form) : null;
  const allCategories = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...existingCategories, ...(form.category ? [form.category] : [])])
  );

  const liveDiscount = calcDiscountPercent(form.normalPrice, form.promoPrice);
  const livePricePerUnit = calcPricePerUnit(
    form.promoPrice,
    form.normalPrice,
    form.sizeQuantity
  );

  function updateField<K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) {
    setForm((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };

      if (
        key === 'normalPrice' ||
        key === 'promoPrice' ||
        key === 'soldCount'
      ) {
        if (isEditing && !isDuplicateUpdate) {
          setRecordSnapshot(true);
        }
      }
      if (key === 'normalPrice' || key === 'promoPrice') {
        next.discountPercent = calcDiscountPercent(next.normalPrice, next.promoPrice);
      }
      if (
        key === 'normalPrice' ||
        key === 'promoPrice' ||
        key === 'sizeQuantity'
      ) {
        next.pricePerUnit = calcPricePerUnit(
          next.promoPrice,
          next.normalPrice,
          next.sizeQuantity
        );
      }
      if (key === 'sizeQuantity' || key === 'sizeUnit') {
        if (!prev.sizeText || prev.sizeText === `${prev.sizeQuantity ?? ''} ${prev.sizeUnit}`.trim()) {
          next.sizeText =
            next.sizeQuantity && next.sizeUnit
              ? `${next.sizeQuantity} ${next.sizeUnit}`
              : next.sizeText;
        }
      }
      return next;
    });
  }

  function parseNumericInput(val: string): number | null {
    if (val.trim() === '') return null;
    const n = parseFloat(val);
    return Number.isNaN(n) ? null : n;
  }

  function addTag() {
    const cleaned = tagInput.trim().replace(/^#/, '');
    if (!cleaned || !form) return;
    if (!form.tags.includes(cleaned)) {
      updateField('tags', [...form.tags, cleaned]);
    }
    setTagInput('');
  }

  function removeTag(tag: string) {
    if (!form) return;
    updateField(
      'tags',
      form.tags.filter((t) => t !== tag)
    );
  }

  function addSpecRow() {
    if (!form) return;
    updateField('specifications', [...form.specifications, { label: '', value: '' }]);
  }

  function updateSpecRow(idx: number, field: 'label' | 'value', val: string) {
    if (!form) return;
    const next = form.specifications.map((row, i) =>
      i === idx ? { ...row, [field]: val } : row
    );
    updateField('specifications', next);
  }

  function removeSpecRow(idx: number) {
    if (!form) return;
    updateField(
      'specifications',
      form.specifications.filter((_, i) => i !== idx)
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form || !form.productName.trim()) return;

    const finalCategory =
      showCustomCategory && customCategory.trim()
        ? customCategory.trim()
        : form.category || 'อื่นๆ';

    const finalSizeText =
      form.sizeText.trim() ||
      (form.sizeQuantity && form.sizeUnit
        ? `${form.sizeQuantity} ${form.sizeUnit}`
        : '');

    const cleanedSpecs = form.specifications
      .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
      .filter((s) => s.label && s.value);

    onSave(
      {
        ...form,
        productName: form.productName.trim(),
        shopName: form.shopName.trim(),
        specifications: cleanedSpecs,
        description: form.description.trim(),
        category: finalCategory,
        sizeText: finalSizeText,
        discountPercent: form.discountPercent || liveDiscount,
        pricePerUnit: livePricePerUnit,
      },
      recordSnapshot
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'แก้ไขข้อมูลสินค้า' : 'ตรวจสอบและแก้ไขข้อมูลก่อนบันทึก'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          form.screenshotPreview ? 'max-w-5xl' : 'max-w-3xl'
        } max-h-[92vh] bg-[#F8F5EF] rounded-3xl border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden animate-modal-in`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#EAE3D7] flex items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-semibold text-[#1C1917]">
                {isDuplicateUpdate
                  ? 'อัปเดตประวัติราคาล่าสุด (พบสินค้าเดิม)'
                  : isEditing
                    ? 'แก้ไขข้อมูลสินค้า'
                    : 'ตรวจสอบและแก้ไขข้อมูลก่อนบันทึก'}
              </h3>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F0E8] text-[#6B6359]">
                <Sparkles className="w-3 h-3 text-[#B85D3B]" />
                {SOURCE_LABELS[form.source]}
              </span>
            </div>
            {bannerMessage && (
              <p className="text-xs text-[#7D756B] mt-0.5">{bannerMessage}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#7D756B] hover:text-[#1F1D1A] hover:bg-[#F4EFE7] transition-colors"
            aria-label="ปิด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form
          id="product-preview-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 sm:p-6"
        >
          <div
            className={
              form.screenshotPreview
                ? 'grid grid-cols-1 lg:grid-cols-12 gap-6'
                : 'space-y-5'
            }
          >
            {/* Optional side-by-side Screenshot preview */}
            {form.screenshotPreview && (
              <div className="lg:col-span-5">
                <div className="sticky top-0 bg-white rounded-2xl border border-[#E6DFD4] p-3">
                  <div className="text-xs font-medium text-[#6B6359] mb-2">
                    รูปแคปหน้าจอสินค้าอ้างอิง
                  </div>
                  <img
                    src={form.screenshotPreview}
                    alt="Uploaded screenshot"
                    className="w-full max-h-[58vh] object-contain rounded-xl bg-[#FAF8F4] border border-[#EFEAE1]"
                  />
                </div>
              </div>
            )}

            {/* Main Form Fields */}
            <div className={form.screenshotPreview ? 'lg:col-span-7 space-y-5' : 'space-y-5'}>
              {/* Duplicate Update Diff Comparison Banner */}
              {isDuplicateUpdate && diffSummary && (
                <div className="rounded-2xl bg-[#EEF7F1] border border-[#CFE4D6] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#265D3D]">
                      <History className="w-4 h-4" aria-hidden="true" />
                      <span>
                        เทียบกับครั้งก่อน (ห่างกัน {diffSummary.elapsedDays === 0 ? 'ไม่ถึง 1 วัน' : `${diffSummary.elapsedDays} วัน`})
                      </span>
                    </div>
                    {onSwitchToNewRecord && (
                      <button
                        type="button"
                        onClick={onSwitchToNewRecord}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#265D3D] bg-white px-2.5 py-1 rounded-lg border border-[#C6DFCF] hover:bg-[#F7FBF8] transition-colors"
                      >
                        <CopyPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        บันทึกเป็นรายการ/ตัวเลือกใหม่แยกแทน
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="bg-white/90 rounded-xl p-3 border border-[#D8EADF]">
                      <div className="text-[11px] text-[#665E55]">ราคาขาย</div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap tabular-nums">
                        <span className="text-[#665E55]">{formatBaht(diffSummary.oldPrice)}</span>
                        <span className="text-[#665E55]">→</span>
                        <span className="font-bold text-[#1C1917]">{formatBaht(diffSummary.newPrice)}</span>
                        {diffSummary.priceDelta !== null && diffSummary.priceDelta !== 0 ? (
                          <span
                            className={`inline-flex items-center gap-0.5 font-semibold ${
                              diffSummary.priceDelta < 0 ? 'text-[#265D3D]' : 'text-[#9A4728]'
                            }`}
                          >
                            {diffSummary.priceDelta < 0 ? (
                              <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {diffSummary.priceDelta > 0 ? '+' : ''}
                            {formatBaht(diffSummary.priceDelta)}
                            {diffSummary.priceDeltaPercent !== null &&
                              ` (${diffSummary.priceDeltaPercent > 0 ? '+' : ''}${diffSummary.priceDeltaPercent}%)`}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#665E55]">(ราคาคงเดิม)</span>
                        )}
                      </div>
                    </div>

                    <div className="bg-white/90 rounded-xl p-3 border border-[#D8EADF]">
                      <div className="text-[11px] text-[#665E55]">ยอดขายสะสม</div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap tabular-nums">
                        <span className="text-[#665E55]">
                          {diffSummary.oldSold !== null ? formatSoldCount(diffSummary.oldSold) : '—'}
                        </span>
                        <span className="text-[#665E55]">→</span>
                        <span className="font-bold text-[#1C1917]">
                          {diffSummary.newSold !== null ? formatSoldCount(diffSummary.newSold) : '—'}
                        </span>
                        {diffSummary.soldDelta !== null && diffSummary.soldDelta > 0 && (
                          <span className="font-semibold text-[#265D3D]">
                            +{diffSummary.soldDelta.toLocaleString('th-TH')} ชิ้น
                          </span>
                        )}
                      </div>
                      {diffSummary.projectedMonthlySales !== null && (
                        <div className="text-[11px] font-medium text-[#265D3D] mt-0.5 tabular-nums">
                          อัตราการขาย ≈ {formatSoldCount(diffSummary.projectedMonthlySales)} ชิ้น/เดือน
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Section 1: Basic Info */}
              <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5 space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#8C8479]">
                  ข้อมูลสินค้า รูปภาพ และร้านค้า
                </div>

                {/* Product Image Preview & URL / Gallery Selector */}
                <div className="flex flex-col sm:flex-row items-start gap-3.5 p-3 rounded-2xl bg-[#FAF8F4] border border-[#EFEAE1]">
                  <ProductThumbnail
                    src={form.imageUrl}
                    alt={form.productName || 'Product image'}
                    size="lg"
                  />
                  <div className="flex-1 w-full min-w-0 space-y-2">
                    <label className="block text-xs font-medium text-[#423E38]">
                      รูปภาพสินค้า (URL)
                    </label>
                    <input
                      type="url"
                      value={form.imageUrl || ''}
                      onChange={(e) => updateField('imageUrl', e.target.value)}
                      placeholder="https://down-th.img.susercontent.com/file/..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E3DCD0] text-xs text-[#1F1D1A] placeholder:text-[#A59D92] focus:outline-none focus:border-[#B85D3B]"
                    />
                    {form.images && form.images.length > 1 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="text-[11px] text-[#837B70] mr-1">
                          เลือกภาพปก ({form.images.length} รูป):
                        </span>
                        {form.images.map((imgUrl, idx) => (
                          <button
                            key={imgUrl}
                            type="button"
                            onClick={() => updateField('imageUrl', imgUrl)}
                            className={`rounded-lg overflow-hidden border-2 transition-all ${form.imageUrl === imgUrl
                              ? 'border-[#B85D3B] ring-2 ring-[#B85D3B]/20'
                              : 'border-[#E6DFD4] opacity-75 hover:opacity-100'
                              }`}
                            title={`เลือกภาพที่ ${idx + 1} เป็นภาพปก`}
                          >
                            <img
                              src={imgUrl}
                              alt={`ตัวเลือกภาพ ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 object-cover bg-white"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                    ชื่อสินค้า <span className="text-[#C84B31]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={form.productName}
                    onChange={(e) => updateField('productName', e.target.value)}
                    placeholder="เช่น คอลลาเจนเปปไทด์ 100,000 มก. แพ็ค 10 ซอง"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                      แพลตฟอร์ม
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['shopee', 'tiktok'] as Platform[]).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => updateField('platform', p)}
                          className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-all ${form.platform === p
                            ? p === 'shopee'
                              ? 'bg-[#FFF3EE] text-[#CC4225] border-[#F0B8A6]'
                              : 'bg-[#26221E] text-white border-[#26221E]'
                            : 'bg-[#FCFBF8] text-[#6E675E] border-[#E3DCD0] hover:bg-[#F5F1EA]'
                            }`}
                        >
                          {p === 'shopee' ? 'Shopee' : 'TikTok Shop'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                      ชื่อร้านค้า
                    </label>
                    <input
                      type="text"
                      value={form.shopName}
                      onChange={(e) => updateField('shopName', e.target.value)}
                      placeholder="เช่น GlowLab Official Store"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                    ลิงก์สินค้า (URL)
                  </label>
                  <div className="relative">
                    <input
                      type="url"
                      value={form.productUrl}
                      onChange={(e) => updateField('productUrl', e.target.value)}
                      placeholder="https://shopee.co.th/..."
                      className="w-full px-3.5 pr-10 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                    />
                    {form.productUrl && (
                      <a
                        href={form.productUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8277] hover:text-[#1F1D1A]"
                        title="เปิดลิงก์สินค้า"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 2: Pricing & Promotions */}
              <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#8C8479]">
                    ราคา โปรโมชั่น และขนาดบรรจุ
                  </div>
                  {liveDiscount > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FDF1EC] text-[#B85D3B] tabular-nums">
                      ลด {liveDiscount}%
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                      ราคาปกติ (บาท)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={form.normalPrice ?? ''}
                      onChange={(e) =>
                        updateField('normalPrice', parseNumericInput(e.target.value))
                      }
                      placeholder="590"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] tabular-nums focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                      ราคาโปรโมชั่น (บาท)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={form.promoPrice ?? ''}
                      onChange={(e) =>
                        updateField('promoPrice', parseNumericInput(e.target.value))
                      }
                      placeholder="349"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm font-semibold text-[#1F1D1A] tabular-nums focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                      ส่วนลด (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="99"
                      value={form.discountPercent || ''}
                      onChange={(e) =>
                        updateField(
                          'discountPercent',
                          Math.max(0, Math.min(99, parseInt(e.target.value || '0', 10) || 0))
                        )
                      }
                      placeholder="คำนวณอัตโนมัติ"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] tabular-nums focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                    รายละเอียดโปรโมชั่นที่พบ
                  </label>
                  <input
                    type="text"
                    value={form.promoDetails}
                    onChange={(e) => updateField('promoDetails', e.target.value)}
                    placeholder="เช่น ส่งฟรี • Flash Sale • ซื้อ 2 แถม 1 • คูปองลดเพิ่ม 30฿"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                  />
                </div>

                {/* Size & Auto Price-Per-Unit */}
                <div className="pt-2 border-t border-[#F2ECE3] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                        จำนวน/ปริมาณ (ตัวเลข)
                      </label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={form.sizeQuantity ?? ''}
                        onChange={(e) =>
                          updateField('sizeQuantity', parseNumericInput(e.target.value))
                        }
                        placeholder="เช่น 10 หรือ 500"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm tabular-nums text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                        หน่วย (สำหรับหารต่อหน่วย)
                      </label>
                      <input
                        type="text"
                        value={form.sizeUnit}
                        onChange={(e) => updateField('sizeUnit', e.target.value)}
                        placeholder="ซอง, กรัม, มล., ชิ้น"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                        ขนาดบรรจุที่แสดง
                      </label>
                      <input
                        type="text"
                        value={form.sizeText}
                        onChange={(e) => updateField('sizeText', e.target.value)}
                        placeholder="เช่น 10 ซอง (100g)"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  {/* Quick unit chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#8A8277] mr-1">หน่วยยอดนิยม:</span>
                    {COMMON_UNITS.slice(0, 8).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => updateField('sizeUnit', u)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] border transition-colors ${form.sizeUnit === u
                          ? 'bg-[#26221E] text-white border-[#26221E]'
                          : 'bg-[#FAF8F4] text-[#6B6359] border-[#E7E0D5] hover:bg-[#EFEAE1]'
                          }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>

                  {/* Live Calculated Price-per-unit callout */}
                  <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#FAF5EE] border border-[#EDE1D0]">
                    <div className="flex items-center gap-2 text-xs text-[#6B5A48]">
                      <Calculator className="w-4 h-4 text-[#B85D3B]" />
                      <span>ราคาต่อหน่วย (คำนวณอัตโนมัติ)</span>
                    </div>
                    <div className="text-sm sm:text-base font-semibold text-[#B85D3B] tabular-nums">
                      {livePricePerUnit !== null
                        ? formatPricePerUnit(livePricePerUnit, form.sizeUnit || 'หน่วย')
                        : 'ระบุราคาและปริมาณเพื่อคำนวณ'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Rating, Sales, Category, Tags & Notes */}
              <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5 space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#8C8479]">
                  ยอดขาย รีวิว หมวดหมู่ และหมายเหตุ
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                      คะแนนรีวิว (0 - 5)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="5"
                      value={form.rating ?? ''}
                      onChange={(e) =>
                        updateField('rating', parseNumericInput(e.target.value))
                      }
                      placeholder="4.9"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm tabular-nums text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                      จำนวนที่ขายแล้ว (ชิ้น)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.soldCount ?? ''}
                      onChange={(e) =>
                        updateField('soldCount', parseNumericInput(e.target.value))
                      }
                      placeholder="12400"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm tabular-nums text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                      หมวดหมู่
                    </label>
                    {!showCustomCategory ? (
                      <select
                        value={form.category || 'อื่นๆ'}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setShowCustomCategory(true);
                          } else {
                            updateField('category', e.target.value);
                          }
                        }}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                      >
                        {allCategories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                        <option value="__custom__">+ เพิ่มหมวดหมู่ใหม่...</option>
                      </select>
                    ) : (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          autoFocus
                          value={customCategory}
                          onChange={(e) => setCustomCategory(e.target.value)}
                          placeholder="ชื่อหมวดหมู่ใหม่"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-[#B85D3B] text-sm text-[#1F1D1A] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCustomCategory(false)}
                          className="px-2.5 rounded-xl border border-[#E3DCD0] text-xs text-[#6B6359]"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Tags */}
                <div>
                  <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                    แท็ก (Tags)
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-[#9C9488] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            addTag();
                          }
                        }}
                        placeholder="พิมพ์แท็กแล้วกด Enter เช่น คู่แข่งหลัก, ไลฟ์สด, ส่งฟรี"
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={addTag}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium bg-[#F4EFE7] text-[#423E38] hover:bg-[#EAE3D7] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      เพิ่ม
                    </button>
                  </div>
                  {form.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {form.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-[#F5F1EA] text-[#4F4941] border border-[#E7E0D5]"
                        >
                          #{tag}
                          <button
                            type="button"
                            onClick={() => removeTag(tag)}
                            className="text-[#8C8479] hover:text-[#B85D3B]"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Product Specifications */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="block text-xs font-medium text-[#423E38]">
                      ข้อมูลจำเพาะของสินค้า (Specifications)
                      {form.specifications.length > 0 && (
                        <span className="ml-1.5 text-[11px] font-normal text-[#8C8479]">
                          ({form.specifications.length} รายการ)
                        </span>
                      )}
                    </label>
                    <button
                      type="button"
                      onClick={addSpecRow}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[#F4EFE7] text-[#423E38] hover:bg-[#EAE3D7] transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      เพิ่มหัวข้อ
                    </button>
                  </div>

                  {form.specifications.length === 0 ? (
                    <div className="px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-dashed border-[#E3DCD0] text-xs text-[#9C9488]">
                      ยังไม่มีข้อมูลจำเพาะ (เช่น ยี่ห้อ, การรับประกัน, ส่งจาก) — กด &ldquo;+ เพิ่มหัวข้อ&rdquo; หรือดึงผ่าน Bookmarklet
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {form.specifications.map((spec, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={spec.label}
                            onChange={(e) => updateSpecRow(idx, 'label', e.target.value)}
                            placeholder="หัวข้อ เช่น ยี่ห้อ, ส่งจาก"
                            className="w-2/5 px-3 py-2 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-xs font-medium text-[#423E38] focus:outline-none focus:border-[#B85D3B] focus:bg-white"
                          />
                          <input
                            type="text"
                            value={spec.value}
                            onChange={(e) => updateSpecRow(idx, 'value', e.target.value)}
                            placeholder="รายละเอียด เช่น APPLE, กรุงเทพมหานคร"
                            className="flex-1 px-3 py-2 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-xs text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => removeSpecRow(idx)}
                            className="p-1.5 rounded-lg text-[#9C9488] hover:text-[#C84B31] hover:bg-[#FDF2EF]"
                            title="ลบหัวข้อนี้"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Product Description */}
                <div>
                  <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                    รายละเอียดสินค้า (Product Description)
                  </label>
                  <textarea
                    rows={5}
                    value={form.description}
                    onChange={(e) => updateField('description', e.target.value)}
                    placeholder="รายละเอียดสินค้า จุดเด่น ส่วนประกอบ วิธีรับประทาน/วิธีใช้ วิธีเก็บรักษา ข้อควรระวัง..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] leading-relaxed focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all resize-y"
                  />
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                    หมายเหตุเพิ่มเติม (Notes)
                  </label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => updateField('notes', e.target.value)}
                    placeholder="บันทึกจุดเด่นคู่แข่ง แพ็กเกจจิ้ง กลยุทธ์ราคา หรือช่วงเวลาจัดโปร..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all resize-y"
                  />
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="px-5 sm:px-6 py-4 bg-white border-t border-[#EAE3D7] flex flex-wrap items-center justify-between gap-3">
          <div>
            {isEditing && (
              <label className="inline-flex items-center gap-2 text-xs text-[#44403C] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={recordSnapshot}
                  onChange={(e) => setRecordSnapshot(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#221F1C]"
                />
                <span>บันทึกเป็นจุดประวัติใหม่ (Snapshot) ในวันนี้</span>
              </label>
            )}
          </div>
          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium text-[#44403C] bg-[#F5F1EA] hover:bg-[#ECE5D9] transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              form="product-preview-form"
              className="inline-flex items-center gap-2 min-h-[40px] px-5 py-2 rounded-xl text-sm font-medium bg-[#221F1C] text-[#FAF8F4] hover:bg-[#35302B] transition-colors shadow-xs"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>
                {isDuplicateUpdate
                  ? 'อัปเดตและเก็บประวัติ'
                  : isEditing
                    ? 'บันทึกการแก้ไข'
                    : 'บันทึกข้อมูล'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
