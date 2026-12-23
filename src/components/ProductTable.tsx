import { useState, useMemo } from 'react';
import {
  Search,
  ArrowUpDown,
  ExternalLink,
  Pencil,
  Trash2,
  Star,
  Store,
  Scale,
  LayoutList,
  LayoutGrid,
  X,
  StickyNote,
  FileText,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Bookmark,
  Plus,
  LineChart,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type {
  CompetitorProduct,
  Platform,
  SortDirection,
  SortField,
} from '../types/product';
import {
  formatBaht,
  formatDateThai,
  formatPricePerUnit,
  formatSoldCount,
  getEffectivePrice,
} from '../utils/format';
import { computeProductTrends } from '../utils/history';
import { PlatformBadge } from './PlatformBadge';
import { ProductThumbnail } from './ProductThumbnail';

interface ProductTableProps {
  products: CompetitorProduct[];
  categoryFilter: string;
  onCategoryFilterChange: (category: string) => void;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onClearSelection: () => void;
  onOpenCompare: () => void;
  onOpenHistory: (product: CompetitorProduct) => void;
  onEdit: (product: CompetitorProduct) => void;
  onDelete: (id: string) => void;
  onOpenBookmarklet?: () => void;
  onManualAdd?: () => void;
}

const SORT_OPTIONS: { value: `${SortField}:${SortDirection}`; label: string }[] = [
  { value: 'updatedAt:desc', label: 'อัปเดตล่าสุด' },
  { value: 'monthlySales:desc', label: 'ยอดขาย/เดือน (Velocity): มาก → น้อย' },
  { value: 'estRevenue:desc', label: 'ประมาณการรายได้ (GMV): มาก → น้อย' },
  { value: 'promoPrice:asc', label: 'ราคาโปรฯ: ต่ำ → สูง' },
  { value: 'promoPrice:desc', label: 'ราคาโปรฯ: สูง → ต่ำ' },
  { value: 'pricePerUnit:asc', label: 'ราคาต่อหน่วย: ต่ำ → สูง' },
  { value: 'pricePerUnit:desc', label: 'ราคาต่อหน่วย: สูง → ต่ำ' },
  { value: 'soldCount:desc', label: 'ยอดขายสะสม: มาก → น้อย' },
  { value: 'rating:desc', label: 'คะแนนรีวิว: สูง → ต่ำ' },
  { value: 'discountPercent:desc', label: 'ส่วนลด (%): มาก → น้อย' },
];

function formatCompactRevenue(price: number | null, soldCount: number | null): string | null {
  if (!price || !soldCount || price <= 0 || soldCount <= 0) return null;
  const rev = price * soldCount;
  if (rev >= 1_000_000_000) return `~฿${(rev / 1_000_000_000).toFixed(2)}B`;
  if (rev >= 1_000_000) return `~฿${(rev / 1_000_000).toFixed(2)}M`;
  if (rev >= 10_000) return `~฿${(rev / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return `~${formatBaht(Math.round(rev))}`;
}

export function ProductTable({
  products,
  categoryFilter,
  onCategoryFilterChange,
  selectedIds,
  onToggleSelect,
  onClearSelection,
  onOpenCompare,
  onOpenHistory,
  onEdit,
  onDelete,
  onOpenBookmarklet,
  onManualAdd,
}: ProductTableProps) {
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>('all');
  const [sortOption, setSortOption] =
    useState<`${SortField}:${SortDirection}`>('updatedAt:desc');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedDescIds, setExpandedDescIds] = useState<string[]>([]);
  const [copiedDescId, setCopiedDescId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{
    title: string;
    images: string[];
    activeIdx: number;
  } | null>(null);

  function openLightbox(p: CompetitorProduct) {
    const imgs =
      p.images && p.images.length > 0
        ? Array.from(new Set([p.imageUrl, ...p.images].filter((v): v is string => Boolean(v))))
        : p.imageUrl
          ? [p.imageUrl]
          : [];
    if (imgs.length === 0) return;
    setLightbox({ title: p.productName, images: imgs, activeIdx: 0 });
  }

  function toggleDesc(id: string) {
    setExpandedDescIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function copyDesc(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDescId(id);
      setTimeout(() => setCopiedDescId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // ignore
    }
  }

  const categories = useMemo(() => {
    return Array.from(
      new Set(products.map((p) => p.category).filter(Boolean))
    ).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const [field, dir] = sortOption.split(':') as [SortField, SortDirection];
    const mult = dir === 'asc' ? 1 : -1;

    return products
      .filter((p) => {
        if (platformFilter !== 'all' && p.platform !== platformFilter) return false;
        if (categoryFilter !== 'all' && (p.category || 'อื่นๆ') !== categoryFilter) return false;
        if (!q) return true;
        const haystack = [
          p.productName,
          p.shopName,
          p.description,
          ...(p.specifications || []).flatMap((s) => [s.label, s.value]),
          p.category,
          p.promoDetails,
          p.sizeText,
          p.notes,
          ...p.tags,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (field === 'updatedAt') {
          return (
            (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()) * mult
          );
        }
        const getVal = (item: CompetitorProduct): number | null => {
          if (field === 'promoPrice')
            return getEffectivePrice(item.promoPrice, item.normalPrice);
          if (field === 'pricePerUnit') return item.pricePerUnit;
          if (field === 'soldCount') return item.soldCount;
          if (field === 'monthlySales') {
            return computeProductTrends(item).monthlyVelocity;
          }
          if (field === 'estRevenue') {
            const p = getEffectivePrice(item.promoPrice, item.normalPrice);
            return p && item.soldCount ? p * item.soldCount : null;
          }
          if (field === 'rating') return item.rating;
          if (field === 'discountPercent') return item.discountPercent;
          return null;
        };
        const va = getVal(a);
        const vb = getVal(b);
        if (va === null && vb === null) return 0;
        if (va === null) return 1; // push nulls to bottom
        if (vb === null) return -1;
        return (va - vb) * mult;
      });
  }, [products, search, platformFilter, categoryFilter, sortOption]);

  const hasActiveFilters =
    Boolean(search.trim()) || platformFilter !== 'all' || categoryFilter !== 'all';

  const [activeSortField, activeSortDir] = sortOption.split(':') as [
    SortField,
    SortDirection,
  ];

  function toggleColumnSort(field: SortField, defaultDir: SortDirection) {
    if (activeSortField === field) {
      setSortOption(`${field}:${activeSortDir === 'asc' ? 'desc' : 'asc'}`);
    } else {
      setSortOption(`${field}:${defaultDir}`);
    }
  }

  // Highlight best value (lowest pricePerUnit) when >=2 filtered products share a comparable unit
  const bestValueId = useMemo(() => {
    const withUnit = filteredProducts.filter(
      (p) => p.pricePerUnit !== null && p.pricePerUnit > 0 && p.sizeUnit
    );
    if (withUnit.length < 2) return null;
    const units = new Set(withUnit.map((p) => p.sizeUnit.trim().toLowerCase()));
    if (units.size !== 1) return null; // only badge when apples-to-apples same unit!
    return withUnit.reduce((best, cur) =>
      (cur.pricePerUnit ?? Infinity) < (best.pricePerUnit ?? Infinity) ? cur : best
    ).id;
  }, [filteredProducts]);

  function handleConfirmDelete(id: string) {
    onDelete(id);
    setConfirmDeleteId(null);
  }

  return (
    <section className="surface-card rounded-3xl overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 sm:p-5 border-b border-[#EFEAE1] space-y-3.5 bg-[#FDFCF9]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#9C9488] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า, ร้านค้า, โปรโมชั่น, แท็ก..."
              className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E4DDD2] text-sm text-[#1F1D1A] placeholder:text-[#A59D92] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#665E55] hover:text-[#1C1917] p-1 rounded-md"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Filters & Sort */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Platform Filter Pills */}
            <div role="group" aria-label="กรองตามแพลตฟอร์ม" className="inline-flex p-0.5 rounded-xl bg-[#F4F0E9] border border-[#EAE3D7]">
              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'shopee', label: 'Shopee' },
                  { id: 'tiktok', label: 'TikTok' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={platformFilter === opt.id}
                  onClick={() => setPlatformFilter(opt.id)}
                  className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    platformFilter === opt.id
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#665E55] hover:text-[#1C1917]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Category Dropdown */}
            <select
              value={categoryFilter}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FCFBF8] border border-[#E4DDD2] text-xs font-medium text-[#423E38] focus:outline-none focus:border-[#B85D3B]"
              aria-label="กรองตามหมวดหมู่"
            >
              <option value="all">ทุกหมวดหมู่</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {/* Sort Dropdown */}
            <div className="relative inline-flex items-center">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#8A8277] absolute left-3 pointer-events-none" />
              <select
                value={sortOption}
                onChange={(e) =>
                  setSortOption(e.target.value as `${SortField}:${SortDirection}`)
                }
                className="pl-8 pr-3 py-2 rounded-xl bg-[#FCFBF8] border border-[#E4DDD2] text-xs font-medium text-[#423E38] focus:outline-none focus:border-[#B85D3B]"
                aria-label="เรียงลำดับ"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* View Toggle (Desktop) */}
            <div role="group" aria-label="สลับมุมมองตารางหรือการ์ด" className="hidden md:inline-flex p-0.5 rounded-xl bg-[#F4F0E9] border border-[#EAE3D7]">
              <button
                type="button"
                aria-pressed={viewMode === 'table'}
                aria-label="มุมมองตาราง"
                onClick={() => setViewMode('table')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#665E55] hover:text-[#1C1917]'
                }`}
                title="มุมมองตาราง"
              >
                <LayoutList className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'cards'}
                aria-label="มุมมองการ์ด"
                onClick={() => setViewMode('cards')}
                className={`p-2 rounded-lg transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#665E55] hover:text-[#1C1917]'
                }`}
                title="มุมมองการ์ด"
              >
                <LayoutGrid className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Comparison Selection Bar OR Result Count */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-[#837B70]">
            แสดง <span className="font-semibold text-[#1F1D1A]">{filteredProducts.length}</span>{' '}
            จากทั้งหมด {products.length} รายการ
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPlatformFilter('all');
                  onCategoryFilterChange('all');
                }}
                className="ml-2 text-[#B85D3B] hover:underline font-medium"
              >
                ล้างตัวกรอง
              </button>
            )}
          </div>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 bg-[#FAF3EB] border border-[#EDD8C0] px-3 py-1.5 rounded-xl">
              <span className="text-[#6B4E2E] font-medium">
                เลือกไว้ {selectedIds.length} รายการ
              </span>
              <button
                type="button"
                disabled={selectedIds.length < 2}
                onClick={onOpenCompare}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#26221E] text-white font-medium hover:bg-[#3A342E] disabled:opacity-40 transition-colors"
              >
                <Scale className="w-3.5 h-3.5" />
                เปรียบเทียบเลย
              </button>
              <button
                type="button"
                onClick={onClearSelection}
                className="text-[#8C7560] hover:text-[#1F1D1A] p-0.5"
                title="ยกเลิกการเลือก"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredProducts.length === 0 ? (
        <div className="py-16 sm:py-20 px-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#F5F1EA] border border-[#EAE3D7] text-[#9C9488] flex items-center justify-center mx-auto mb-4">
            <Search className="w-6 h-6" />
          </div>
          <p className="text-base font-semibold text-[#1C1917]">
            {products.length === 0
              ? 'เริ่มเก็บข้อมูลสินค้าคู่แข่งชิ้นแรกของคุณ'
              : 'ไม่พบสินค้าที่ตรงกับคำค้นหาหรือตัวกรอง'}
          </p>
          <p className="text-xs sm:text-sm text-[#78716C] mt-1.5 max-w-md mx-auto leading-relaxed">
            {products.length === 0
              ? 'ใช้ปุ่มดึง 1 คลิกจากหน้า Shopee / TikTok Shop หรือวางข้อความดิบด้านบนเพื่อสร้างตารางเปรียบเทียบทันที'
              : 'ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองเพื่อดูสินค้าทั้งหมด'}
          </p>
          {products.length === 0 && (onOpenBookmarklet || onManualAdd) && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {onOpenBookmarklet && (
                <button
                  type="button"
                  onClick={onOpenBookmarklet}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-[#B85D3B] text-white hover:bg-[#9E4B2D] active:scale-[0.98] transition-all shadow-xs"
                >
                  <Bookmark className="w-4 h-4" />
                  ติดตั้งปุ่มดึง 1 คลิก
                </button>
              )}
              {onManualAdd && (
                <button
                  type="button"
                  onClick={onManualAdd}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-white text-[#292524] border border-[#E5DDD0] hover:bg-[#FAF7F2] active:scale-[0.98] transition-all"
                >
                  <Plus className="w-4 h-4" />
                  เพิ่มสินค้าด้วยตนเอง
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* DESKTOP TABLE VIEW */}
          {viewMode === 'table' && (
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF8F4] border-b border-[#EFEAE1] text-[11px] font-semibold uppercase tracking-wider text-[#665E55]">
                    <th className="py-3.5 pl-5 pr-2 w-10">
                      <span className="sr-only">เลือก</span>
                    </th>
                    <th className="py-3.5 px-3 min-w-[260px]">สินค้า &amp; ร้านค้า</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">แพลตฟอร์ม</th>
                    <th className="py-3.5 px-3 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('promoPrice', 'asc')}
                        className={`inline-flex items-center gap-1 hover:text-[#1C1917] transition-colors ${
                          activeSortField === 'promoPrice' ? 'text-[#9A4728]' : ''
                        }`}
                      >
                        <span>ราคา &amp; โปรโมชั่น</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-3.5 px-3 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('pricePerUnit', 'asc')}
                        className={`inline-flex items-center gap-1 hover:text-[#1C1917] transition-colors ${
                          activeSortField === 'pricePerUnit' ? 'text-[#9A4728]' : ''
                        }`}
                      >
                        <span>ขนาด / ราคาต่อหน่วย</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-3.5 px-3 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('soldCount', 'desc')}
                        className={`inline-flex items-center gap-1 hover:text-[#1C1917] transition-colors ${
                          activeSortField === 'soldCount' ? 'text-[#9A4728]' : ''
                        }`}
                      >
                        <span>รีวิว &amp; ยอดขาย</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-3.5 pl-3 pr-5 whitespace-nowrap text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2ECE3] text-sm">
                  {filteredProducts.map((p) => {
                    const effectivePrice = getEffectivePrice(p.promoPrice, p.normalPrice);
                    const hasDiscount =
                      p.normalPrice &&
                      effectivePrice &&
                      p.normalPrice > effectivePrice;
                    const isSelected = selectedIds.includes(p.id);
                    const trends = computeProductTrends(p);

                    return (
                      <tr
                        key={p.id}
                        className={`group transition-colors ${
                          isSelected ? 'bg-[#FCF7F1]' : 'hover:bg-[#FCFBF8]'
                        }`}
                      >
                        {/* Checkbox */}
                        <td className="py-4 pl-5 pr-2 align-top">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => onToggleSelect(p.id)}
                            disabled={!isSelected && selectedIds.length >= 4}
                            className="mt-1 w-4 h-4 rounded border-[#D4CBBF] accent-[#26221E] cursor-pointer"
                            title="เลือกเพื่อเปรียบเทียบ (สูงสุด 4 รายการ)"
                          />
                        </td>

                        {/* Product & Shop */}
                        <td className="py-4 px-3 align-top max-w-[380px]">
                          <div className="flex items-start gap-3">
                            <ProductThumbnail
                              src={p.imageUrl}
                              alt={p.productName}
                              size="sm"
                              onClick={p.imageUrl ? () => openLightbox(p) : undefined}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-[#1F1D1A] leading-snug line-clamp-2">
                                {p.productName}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5 text-xs text-[#7D756B]">
                                {p.shopName && (
                                  <span className="inline-flex items-center gap-1">
                                    <Store className="w-3.5 h-3.5 text-[#A49B8E]" />
                                    {p.shopName}
                                  </span>
                                )}
                                {p.category && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#F4F0E9] text-[#5E574E] text-[11px]">
                                    {p.category}
                                  </span>
                                )}
                                {p.productUrl && (
                                  <a
                                    href={p.productUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-[#B85D3B] hover:underline"
                                  >
                                    เปิดลิงก์
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>

                              {/* Tags, Specs, Description & Notes preview */}
                              {(p.tags.length > 0 ||
                                (p.specifications && p.specifications.length > 0) ||
                                p.description ||
                                p.notes) && (
                                <div className="mt-2 space-y-1.5">
                                  {p.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {p.tags.map((t) => (
                                        <span
                                          key={t}
                                          className="text-[11px] px-2 py-0.5 rounded-full bg-[#FAF8F4] text-[#7D756B] border border-[#ECE5D9]"
                                        >
                                          #{t}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                  {((p.specifications && p.specifications.length > 0) ||
                                    p.description) && (
                                    <div>
                                      <button
                                        type="button"
                                        onClick={() => toggleDesc(p.id)}
                                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B6359] hover:text-[#B85D3B] transition-colors"
                                      >
                                        <FileText className="w-3 h-3" />
                                        <span>
                                          {expandedDescIds.includes(p.id)
                                            ? 'ซ่อนข้อมูลจำเพาะ & รายละเอียด'
                                            : p.specifications?.length && p.description
                                              ? `ดูข้อมูลจำเพาะ (${p.specifications.length}) & รายละเอียด`
                                              : p.specifications?.length
                                                ? `ดูข้อมูลจำเพาะของสินค้า (${p.specifications.length})`
                                                : 'ดูรายละเอียดสินค้า'}
                                        </span>
                                        {expandedDescIds.includes(p.id) ? (
                                          <ChevronUp className="w-3 h-3" />
                                        ) : (
                                          <ChevronDown className="w-3 h-3" />
                                        )}
                                      </button>
                                      {expandedDescIds.includes(p.id) && (
                                        <div className="mt-1.5 p-3 rounded-xl bg-[#FAF8F4] border border-[#EAE3D7] text-xs text-[#423E38] space-y-3 max-h-64 overflow-y-auto">
                                          {p.specifications && p.specifications.length > 0 && (
                                            <div>
                                              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C8479] mb-1.5">
                                                ข้อมูลจำเพาะของสินค้า
                                              </div>
                                              <dl className="grid grid-cols-1 gap-1">
                                                {p.specifications.map((s, idx) => (
                                                  <div
                                                    key={idx}
                                                    className="grid grid-cols-12 gap-2 py-1 border-b border-[#EFEAE1] last:border-b-0"
                                                  >
                                                    <dt className="col-span-5 text-[11px] text-[#837B70] truncate" title={s.label}>
                                                      {s.label}
                                                    </dt>
                                                    <dd className="col-span-7 text-[11px] text-[#1F1D1A] font-medium break-words">
                                                      {s.value}
                                                    </dd>
                                                  </div>
                                                ))}
                                              </dl>
                                            </div>
                                          )}

                                          {p.description && (
                                            <div className={p.specifications?.length ? 'pt-2 border-t border-[#E6DFD4]' : ''}>
                                              <div className="flex items-center justify-between gap-2 mb-1">
                                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C8479]">
                                                  รายละเอียดสินค้า
                                                </span>
                                                <button
                                                  type="button"
                                                  onClick={() => copyDesc(p.id, p.description)}
                                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#E6DFD4] text-[10px] text-[#6B6359] hover:text-[#1F1D1A]"
                                                  title="คัดลอกรายละเอียดสินค้า"
                                                >
                                                  {copiedDescId === p.id ? (
                                                    <>
                                                      <Check className="w-3 h-3 text-[#2F6A47]" />
                                                      คัดลอกแล้ว
                                                    </>
                                                  ) : (
                                                    <>
                                                      <Copy className="w-3 h-3" />
                                                      คัดลอก
                                                    </>
                                                  )}
                                                </button>
                                              </div>
                                              <div className="leading-relaxed whitespace-pre-line">
                                                {p.description}
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  {p.notes && (
                                    <p className="text-[11px] text-[#8A8277] flex items-start gap-1 line-clamp-1">
                                      <StickyNote className="w-3 h-3 shrink-0 mt-0.5 text-[#B5ABA0]" />
                                      <span>{p.notes}</span>
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Platform */}
                        <td className="py-4 px-3 align-top">
                          <PlatformBadge platform={p.platform} />
                          <div className="text-[11px] text-[#9C9488] mt-1.5">
                            {formatDateThai(p.updatedAt)}
                          </div>
                        </td>

                        {/* Pricing */}
                        <td className="py-4 px-3 align-top text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {p.discountPercent > 0 && (
                              <span className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#FDF1EC] text-[#9A4728] tabular-nums">
                                -{p.discountPercent}%
                              </span>
                            )}
                            <span className="text-base font-semibold text-[#1C1917] tabular-nums">
                              {formatBaht(effectivePrice)}
                            </span>
                          </div>
                          {hasDiscount && (
                            <div className="text-xs text-[#665E55] line-through tabular-nums mt-0.5">
                              {formatBaht(p.normalPrice)}
                            </div>
                          )}
                          {trends.priceDelta !== null && trends.priceDelta !== 0 && (
                            <div
                              className={`inline-flex items-center gap-0.5 mt-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums ${
                                trends.priceDelta < 0
                                  ? 'bg-[#EEF7F1] text-[#265D3D]'
                                  : 'bg-[#FDF2EA] text-[#9A4728]'
                              }`}
                              title="เปลี่ยนแปลงจากราคาที่บันทึกครั้งก่อน"
                            >
                              {trends.priceDelta < 0 ? (
                                <TrendingDown className="w-3 h-3" aria-hidden="true" />
                              ) : (
                                <TrendingUp className="w-3 h-3" aria-hidden="true" />
                              )}
                              {trends.priceDelta > 0 ? '+' : ''}
                              {formatBaht(trends.priceDelta)}
                            </div>
                          )}
                          {p.promoDetails && (
                            <div className="text-[11px] text-[#665E55] mt-1 max-w-[200px] ml-auto leading-relaxed">
                              {p.promoDetails}
                            </div>
                          )}
                        </td>

                        {/* Size & Price per unit */}
                        <td className="py-4 px-3 align-top text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {bestValueId === p.id && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#EEF7F1] text-[#265D3D] border border-[#CFE4D6]">
                                คุ้มสุด/หน่วย
                              </span>
                            )}
                            <span className="text-sm font-semibold text-[#9A4728] tabular-nums">
                              {formatPricePerUnit(p.pricePerUnit, p.sizeUnit)}
                            </span>
                          </div>
                          <div className="text-xs text-[#665E55] mt-0.5">
                            {p.sizeText || '—'}
                          </div>
                        </td>

                        {/* Rating & Sold */}
                        <td className="py-4 px-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1 text-sm font-medium text-[#1F1D1A] tabular-nums">
                            {p.rating !== null ? (
                              <>
                                <Star className="w-3.5 h-3.5 fill-[#E1A834] text-[#E1A834]" />
                                <span>{p.rating.toFixed(1)}</span>
                              </>
                            ) : (
                              <span className="text-[#A59D92]">—</span>
                            )}
                          </div>
                          <div className="text-xs text-[#665E55] tabular-nums mt-0.5">
                            {p.soldCount !== null
                              ? `ขายแล้ว ${formatSoldCount(p.soldCount)}`
                              : 'ไม่ระบุยอดขาย'}
                          </div>
                          {trends.monthlyVelocity !== null && trends.monthlyVelocity > 0 ? (
                            <div
                              className="inline-flex items-center justify-end mt-1 px-1.5 py-0.5 rounded-md bg-[#EEF7F1] text-[10px] font-semibold text-[#265D3D] tabular-nums"
                              title={`อัตราการขายเฉลี่ย ${trends.dailyVelocity} ชิ้น/วัน`}
                            >
                              ~{formatSoldCount(trends.monthlyVelocity)} ชิ้น/เดือน
                            </div>
                          ) : (
                            formatCompactRevenue(effectivePrice, p.soldCount) && (
                              <div
                                className="text-[11px] font-medium text-[#265D3D] tabular-nums mt-0.5"
                                title="ประมาณการรายได้สะสม (ราคาขาย × ยอดขาย)"
                              >
                                GMV {formatCompactRevenue(effectivePrice, p.soldCount)}
                              </div>
                            )
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-4 pl-3 pr-5 align-top text-right whitespace-nowrap">
                          {confirmDeleteId === p.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleConfirmDelete(p.id)}
                                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#C84B31] text-white hover:bg-[#AA3B24]"
                              >
                                ลบเลย
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-lg text-xs text-[#6B6359] hover:bg-[#F3EFE8]"
                              >
                                ยกเลิก
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => onOpenHistory(p)}
                                aria-label={`ดูประวัติราคาและกราฟของ ${p.productName}`}
                                className="relative inline-flex items-center justify-center min-w-[38px] min-h-[38px] p-2 rounded-xl text-[#665E55] hover:text-[#265D3D] hover:bg-[#EEF7F1] transition-colors"
                                title={`ดูประวัติราคา & ยอดขาย (${trends.snapshotCount} ครั้ง)`}
                              >
                                <LineChart className="w-4 h-4" aria-hidden="true" />
                                {trends.snapshotCount >= 2 && (
                                  <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#265D3D] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                                    {trends.snapshotCount}
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onEdit(p)}
                                aria-label={`แก้ไข ${p.productName}`}
                                className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] p-2 rounded-xl text-[#665E55] hover:text-[#1C1917] hover:bg-[#F3EFE8] transition-colors"
                                title="แก้ไขข้อมูล"
                              >
                                <Pencil className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(p.id)}
                                aria-label={`ลบ ${p.productName}`}
                                className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] p-2 rounded-xl text-[#665E55] hover:text-[#B83B22] hover:bg-[#FDF2EF] transition-colors"
                                title="ลบรายการ"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* CARD VIEW (Always shown on mobile, or on desktop when Cards view selected) */}
          <div
            className={`p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 ${
              viewMode === 'table' ? 'md:hidden' : ''
            }`}
          >
            {filteredProducts.map((p) => {
              const effectivePrice = getEffectivePrice(p.promoPrice, p.normalPrice);
              const hasDiscount =
                p.normalPrice && effectivePrice && p.normalPrice > effectivePrice;
              const isSelected = selectedIds.includes(p.id);

              return (
                <article
                  key={p.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3.5 transition-all ${
                    isSelected
                      ? 'bg-[#FCF7F1] border-[#DFB99B]'
                      : 'bg-[#FCFBF8] border-[#EAE3D7] hover:border-[#D8CEC0]'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelect(p.id)}
                          disabled={!isSelected && selectedIds.length >= 4}
                          className="w-4 h-4 rounded border-[#D4CBBF] accent-[#26221E] cursor-pointer"
                        />
                        <PlatformBadge platform={p.platform} />
                      </div>
                      {p.category && (
                        <span className="px-2 py-0.5 rounded-md bg-[#EFEAE1] text-[#5E574E] text-[11px] font-medium">
                          {p.category}
                        </span>
                      )}
                    </div>

                    <div className="flex items-start gap-3">
                      <ProductThumbnail
                        src={p.imageUrl}
                        alt={p.productName}
                        size="md"
                        onClick={p.imageUrl ? () => openLightbox(p) : undefined}
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-[#1F1D1A] leading-snug line-clamp-2">
                          {p.productName}
                        </h3>
                        {p.shopName && (
                          <div className="text-xs text-[#7D756B] mt-1 flex items-center gap-1">
                            <Store className="w-3.5 h-3.5 text-[#A49B8E] shrink-0" />
                            <span className="truncate">{p.shopName}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Price & Unit Box */}
                    <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-white border border-[#EFEAE1]">
                      <div>
                        <div className="text-[11px] text-[#8C8479]">ราคาโปรโมชั่น</div>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <span className="text-base font-bold text-[#1F1D1A] tabular-nums">
                            {formatBaht(effectivePrice)}
                          </span>
                          {p.discountPercent > 0 && (
                            <span className="text-[11px] font-semibold text-[#B85D3B]">
                              -{p.discountPercent}%
                            </span>
                          )}
                        </div>
                        {hasDiscount && (
                          <div className="text-[11px] text-[#A59D92] line-through tabular-nums">
                            {formatBaht(p.normalPrice)}
                          </div>
                        )}
                      </div>
                      <div className="border-l border-[#F2ECE3] pl-2.5">
                        <div className="text-[11px] text-[#8C8479]">ราคาต่อหน่วย</div>
                        <div className="text-sm font-semibold text-[#B85D3B] tabular-nums mt-0.5">
                          {formatPricePerUnit(p.pricePerUnit, p.sizeUnit)}
                        </div>
                        <div className="text-[11px] text-[#7D756B] truncate">
                          {p.sizeText || '—'}
                        </div>
                      </div>
                    </div>

                    {p.promoDetails && (
                      <p className="text-xs text-[#6B6359] bg-[#F5F1EA]/70 px-2.5 py-1.5 rounded-lg">
                        {p.promoDetails}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-xs text-[#736C62]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#E1A834] text-[#E1A834]" />
                        {p.rating !== null ? p.rating.toFixed(1) : '—'}
                      </span>
                      <span className="tabular-nums">
                        {p.soldCount !== null
                          ? `ขายแล้ว ${formatSoldCount(p.soldCount)}`
                          : 'ไม่ระบุยอดขาย'}
                      </span>
                    </div>

                    {((p.specifications && p.specifications.length > 0) || p.description) && (
                      <div>
                        <button
                          type="button"
                          onClick={() => toggleDesc(p.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B6359] hover:text-[#B85D3B]"
                        >
                          <FileText className="w-3 h-3" />
                          <span>
                            {expandedDescIds.includes(p.id)
                              ? 'ซ่อนข้อมูลจำเพาะ & รายละเอียด'
                              : p.specifications?.length && p.description
                                ? `ดูข้อมูลจำเพาะ (${p.specifications.length}) & รายละเอียด`
                                : p.specifications?.length
                                  ? `ดูข้อมูลจำเพาะ (${p.specifications.length})`
                                  : 'ดูรายละเอียดสินค้า'}
                          </span>
                          {expandedDescIds.includes(p.id) ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                        {expandedDescIds.includes(p.id) && (
                          <div className="mt-1.5 p-2.5 rounded-xl bg-white border border-[#EAE3D7] text-[11px] text-[#423E38] space-y-2.5 max-h-52 overflow-y-auto">
                            {p.specifications && p.specifications.length > 0 && (
                              <dl className="space-y-1">
                                {p.specifications.map((s, idx) => (
                                  <div
                                    key={idx}
                                    className="flex justify-between gap-2 py-0.5 border-b border-[#F2ECE3] last:border-b-0"
                                  >
                                    <dt className="text-[#837B70] shrink-0">{s.label}</dt>
                                    <dd className="text-[#1F1D1A] font-medium text-right break-words">
                                      {s.value}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            )}
                            {p.description && (
                              <div className={`leading-relaxed whitespace-pre-line ${p.specifications?.length ? 'pt-2 border-t border-[#EFEAE1]' : ''}`}>
                                {p.description}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {p.notes && (
                      <p className="text-[11px] text-[#837B70] line-clamp-2 italic">
                        “{p.notes}”
                      </p>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="pt-2.5 border-t border-[#EFEAE1] flex items-center justify-between gap-2">
                    {p.productUrl ? (
                      <a
                        href={p.productUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#B85D3B] hover:underline"
                      >
                        เปิดหน้าสินค้า
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-[#A59D92]">
                        {formatDateThai(p.updatedAt)}
                      </span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenHistory(p)}
                        aria-label={`ดูประวัติราคาของ ${p.productName}`}
                        className="p-2 rounded-lg text-[#665E55] hover:text-[#265D3D] hover:bg-[#EEF7F1]"
                        title="ดูประวัติราคา & กราฟ"
                      >
                        <LineChart className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(p)}
                        aria-label={`แก้ไข ${p.productName}`}
                        className="p-2 rounded-lg text-[#665E55] hover:text-[#1C1917] hover:bg-[#EFEAE1]"
                        title="แก้ไข"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      {confirmDeleteId === p.id ? (
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(p.id)}
                          className="px-2 py-1 rounded-lg text-xs font-medium bg-[#C84B31] text-white"
                        >
                          ยืนยันลบ
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="p-1.5 rounded-lg text-[#9C9488] hover:text-[#C84B31] hover:bg-[#FDF2EF]"
                          title="ลบ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
      {/* Floating Bottom Compare Dock when 1+ items selected */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 w-full max-w-md pointer-events-none">
          <div className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[#221F1C]/95 backdrop-blur-md text-[#FAF8F4] shadow-2xl border border-[#3B3630] animate-toast-in">
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#B85D3B] text-white text-xs font-bold tabular-nums">
                {selectedIds.length}
              </span>
              <span className="text-[#E7E0D5]">
                {selectedIds.length < 2
                  ? 'เลือกอีก 1 รายการเพื่อเทียบ'
                  : 'รายการพร้อมเปรียบเทียบ'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={selectedIds.length < 2}
                onClick={onOpenCompare}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#FAF8F4] text-[#1C1917] hover:bg-white disabled:opacity-40 transition-colors"
              >
                <Scale className="w-3.5 h-3.5" />
                เปรียบเทียบ
              </button>
              <button
                type="button"
                onClick={onClearSelection}
                className="p-1.5 rounded-lg text-[#A8A29E] hover:text-white hover:bg-white/10 transition-colors"
                title="ยกเลิกการเลือก"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Gallery Lightbox */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`รูปภาพสินค้า: ${lightbox.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/70 backdrop-blur-xs"
          onClick={() => setLightbox(null)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-3xl border border-[#E5DDD0] shadow-2xl overflow-hidden animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#EFEAE1] flex items-center justify-between gap-3">
              <div className="text-xs sm:text-sm font-medium text-[#1C1917] truncate">
                {lightbox.title}
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="ปิดรูปภาพขนาดใหญ่"
                className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] p-1.5 rounded-xl text-[#665E55] hover:text-[#1C1917] hover:bg-[#F4EFE7]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 bg-[#FAF8F4] flex items-center justify-center">
              <img
                src={lightbox.images[lightbox.activeIdx]}
                alt={lightbox.title}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] w-auto object-contain rounded-2xl bg-white border border-[#EAE3D7]"
              />
            </div>
            {lightbox.images.length > 1 && (
              <div className="px-4 py-3 bg-white border-t border-[#EFEAE1] flex items-center justify-center gap-2 flex-wrap">
                {lightbox.images.map((imgUrl, idx) => (
                  <button
                    key={imgUrl}
                    type="button"
                    onClick={() =>
                      setLightbox((cur) => (cur ? { ...cur, activeIdx: idx } : null))
                    }
                    className={`rounded-xl overflow-hidden border-2 transition-all ${
                      lightbox.activeIdx === idx
                        ? 'border-[#B85D3B]'
                        : 'border-[#E6DFD4] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`รูปที่ ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 object-cover bg-white"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
