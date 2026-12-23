import {
  CircleDollarSign,
  Percent,
  Sparkles,
  Layers,
  AlertCircle,
  TrendingUp,
  Clock,
} from 'lucide-react';
import type { CompetitorProduct } from '../types/product';
import { formatBaht, getEffectivePrice } from '../utils/format';
import { computeProductTrends } from '../utils/history';

interface SummaryStatsProps {
  allProducts: CompetitorProduct[];
  activeProducts: CompetitorProduct[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  onInspectProduct: (product: CompetitorProduct) => void;
  onOpenRefreshQueue: () => void;
}

function formatCompactBaht(value: number): string {
  if (value >= 1_000_000_000) return `฿${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `฿${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `฿${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return formatBaht(Math.round(value));
}

export function SummaryStats({
  allProducts,
  activeProducts,
  selectedCategory,
  onSelectCategory,
  onInspectProduct,
  onOpenRefreshQueue,
}: SummaryStatsProps) {
  if (allProducts.length === 0) return null;

  // 1. Est. Monthly Revenue (from velocity) + Est. Lifetime GMV
  const activeTrends = activeProducts.map((p) => ({
    product: p,
    trends: computeProductTrends(p),
  }));

  const monthlyRevItems = activeTrends
    .filter((x) => (x.trends.estMonthlyRevenue ?? 0) > 0)
    .sort(
      (a, b) =>
        (b.trends.estMonthlyRevenue ?? 0) - (a.trends.estMonthlyRevenue ?? 0)
    );
  const totalEstMonthlyRevenue = monthlyRevItems.reduce(
    (sum, x) => sum + (x.trends.estMonthlyRevenue ?? 0),
    0
  );
  const topMonthlyItem = monthlyRevItems[0] || null;

  const revenueItems = activeProducts
    .map((p) => {
      const price = getEffectivePrice(p.promoPrice, p.normalPrice);
      const rev = price && p.soldCount ? price * p.soldCount : 0;
      return { product: p, revenue: rev };
    })
    .filter((x) => x.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue);

  const totalEstRevenue = revenueItems.reduce((sum, x) => sum + x.revenue, 0);
  const topRevenueItem = revenueItems[0] || null;

  const staleCount = allProducts.filter((p) => computeProductTrends(p).isStale).length;

  // 2. Promo & Discount Playbook
  const discounted = activeProducts.filter((p) => p.discountPercent > 0);
  const avgDiscount =
    discounted.length > 0
      ? Math.round(
          discounted.reduce((s, p) => s + p.discountPercent, 0) / discounted.length
        )
      : 0;

  const promoSignals = [
    {
      label: 'ส่งฟรี',
      count: activeProducts.filter((p) => /ส่งฟรี|free/i.test(p.promoDetails)).length,
    },
    {
      label: 'คูปอง/โค้ด',
      count: activeProducts.filter((p) => /โค้ด|คูปอง|voucher/i.test(p.promoDetails)).length,
    },
    {
      label: 'Flash Sale',
      count: activeProducts.filter((p) => /flash/i.test(p.promoDetails)).length,
    },
    {
      label: 'ของแถม/เซ็ต',
      count: activeProducts.filter((p) => /แถม|ซื้อ\s*\d/i.test(p.promoDetails)).length,
    },
  ]
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  // 3. Actionable Opportunity Radar
  // Priority A: High-selling competitor with review weakness (rating < 4.7 and sold >= 50)
  const weakRatingSeller = [...activeProducts]
    .filter((p) => p.rating !== null && p.rating < 4.7 && (p.soldCount ?? 0) >= 50)
    .sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0))[0];

  // Priority B: Stale item (> 7 days since last price update)
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const staleItem = [...activeProducts]
    .filter((p) => Date.now() - new Date(p.updatedAt).getTime() > sevenDaysMs)
    .sort(
      (a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()
    )[0];

  // Priority C: Incomplete item (missing price or sold count or description)
  const incompleteItem = activeProducts.find(
    (p) =>
      getEffectivePrice(p.promoPrice, p.normalPrice) === null ||
      p.soldCount === null ||
      !p.shopName
  );

  // Priority D: Highest discount pressure competitor
  const deepestDiscount = [...discounted].sort(
    (a, b) => b.discountPercent - a.discountPercent
  )[0];

  // 4. Category Breakdown (interactive filter chips)
  const categoryMap = new Map<string, number>();
  for (const p of allProducts) {
    const cat = p.category || 'อื่นๆ';
    categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
  }
  const categoryList = Array.from(categoryMap.entries()).sort((a, b) => b[1] - a[1]);

  return (
    <section className="space-y-2.5">
      {selectedCategory !== 'all' && (
        <div className="flex items-center justify-between px-1 text-xs text-[#736C62]">
          <span>
            กำลังวิเคราะห์ข้อมูลเชิงลึกเฉพาะหมวด:{' '}
            <strong className="text-[#1F1D1A]">{selectedCategory}</strong> ({activeProducts.length}{' '}
            รายการ)
          </span>
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="text-[#B85D3B] hover:underline font-medium"
          >
            ดูภาพรวมทุกหมวด
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {/* Card 1: Est. Monthly Revenue / Lifetime GMV */}
        <div className="surface-card surface-card-hover rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[#665E55]">
                {totalEstMonthlyRevenue > 0
                  ? 'ประมาณการรายได้/เดือน'
                  : 'ประมาณการมูลค่าตลาด (GMV)'}
              </span>
              <span className="w-7 h-7 rounded-xl bg-[#EEF7F1] text-[#265D3D] flex items-center justify-center shrink-0" aria-hidden="true">
                <CircleDollarSign className="w-4 h-4" />
              </span>
            </div>
            <div className="text-[26px] leading-none font-bold tracking-tight text-[#1C1917] tabular-nums">
              {totalEstMonthlyRevenue > 0
                ? `${formatCompactBaht(totalEstMonthlyRevenue)}/ด.`
                : totalEstRevenue > 0
                  ? formatCompactBaht(totalEstRevenue)
                  : '—'}
            </div>
            {totalEstMonthlyRevenue > 0 && totalEstRevenue > 0 && (
              <div className="text-[11px] text-[#665E55] mt-1 tabular-nums">
                GMV สะสมรวม {formatCompactBaht(totalEstRevenue)} ({monthlyRevItems.length} รายการมีประวัติ)
              </div>
            )}
          </div>

          {topMonthlyItem ? (
            <button
              type="button"
              onClick={() => onInspectProduct(topMonthlyItem.product)}
              className="text-left group pt-2.5 border-t border-[#F3EFE8] rounded-md"
            >
              <div className="text-[11px] text-[#665E55] flex items-center justify-between">
                <span>ทำเงิน/เดือนสูงสุด</span>
                <span className="font-semibold text-[#265D3D] tabular-nums">
                  {formatCompactBaht(topMonthlyItem.trends.estMonthlyRevenue ?? 0)}/ด.
                </span>
              </div>
              <div className="text-xs font-medium text-[#292524] group-hover:text-[#9A4728] truncate mt-0.5 transition-colors">
                {topMonthlyItem.product.productName}
              </div>
            </button>
          ) : topRevenueItem ? (
            <button
              type="button"
              onClick={() => onInspectProduct(topRevenueItem.product)}
              className="text-left group pt-2.5 border-t border-[#F3EFE8] rounded-md"
            >
              <div className="text-[11px] text-[#665E55] flex items-center justify-between">
                <span>ตัวทำเงินสะสมสูงสุด</span>
                <span className="font-semibold text-[#265D3D] tabular-nums">
                  {formatCompactBaht(topRevenueItem.revenue)}
                </span>
              </div>
              <div className="text-xs font-medium text-[#292524] group-hover:text-[#9A4728] truncate mt-0.5 transition-colors">
                {topRevenueItem.product.productName}
              </div>
            </button>
          ) : (
            <div className="text-[11px] text-[#665E55] pt-2.5 border-t border-[#F3EFE8]">
              อัปเดตซ้ำเพื่อคำนวณรายได้/เดือน
            </div>
          )}
        </div>

        {/* Card 2: Promo & Discount Playbook */}
        <div className="surface-card surface-card-hover rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[#665E55]">กลยุทธ์ส่วนลดคู่แข่ง</span>
              <span className="w-7 h-7 rounded-xl bg-[#FDF2EA] text-[#9A4728] flex items-center justify-center shrink-0" aria-hidden="true">
                <Percent className="w-4 h-4" />
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[26px] leading-none font-bold tracking-tight text-[#1C1917] tabular-nums">
                {avgDiscount > 0 ? `-${avgDiscount}%` : '0%'}
              </span>
              <span className="text-xs text-[#665E55]">
                เฉลี่ย ({discounted.length}/{activeProducts.length} ลดราคา)
              </span>
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#F3EFE8] flex flex-wrap gap-1.5">
            {promoSignals.length > 0 ? (
              promoSignals.slice(0, 3).map((sig) => (
                <span
                  key={sig.label}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] bg-[#FAF4EC] text-[#6B4628] border border-[#EFE3D2]"
                >
                  {sig.label}
                  <span className="font-semibold tabular-nums">{sig.count}</span>
                </span>
              ))
            ) : (
              <span className="text-[11px] text-[#665E55]">
                ยังไม่มีแท็กโปรโมชั่น (ส่งฟรี / โค้ด / Flash Sale)
              </span>
            )}
          </div>
        </div>

        {/* Card 3: Actionable Opportunity Radar */}
        <div className="surface-card surface-card-hover rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[#665E55]">จุดสังเกตที่ต่อยอดได้</span>
              {weakRatingSeller ? (
                <span className="w-7 h-7 rounded-xl bg-[#FCF5E7] text-[#946212] flex items-center justify-center shrink-0" aria-hidden="true">
                  <Sparkles className="w-4 h-4" />
                </span>
              ) : incompleteItem || staleItem ? (
                <span className="w-7 h-7 rounded-xl bg-[#FDF2EA] text-[#9A4728] flex items-center justify-center shrink-0" aria-hidden="true">
                  <AlertCircle className="w-4 h-4" />
                </span>
              ) : (
                <span className="w-7 h-7 rounded-xl bg-[#EEF7F1] text-[#265D3D] flex items-center justify-center shrink-0" aria-hidden="true">
                  <TrendingUp className="w-4 h-4" />
                </span>
              )}
            </div>

            {weakRatingSeller ? (
              <>
                <div className="text-sm font-semibold text-[#1F1D1A]">
                  คู่แข่งขายดีแต่รีวิว {weakRatingSeller.rating?.toFixed(1)} ★
                </div>
                <p className="text-[11px] text-[#7D756B] mt-1 leading-relaxed">
                  โอกาสทำสินค้าคุณภาพดีกว่าเพื่อแย่งส่วนแบ่งตลาด
                </p>
              </>
            ) : staleItem ? (
              <>
                <div className="text-sm font-semibold text-[#1F1D1A]">
                  มีรายการไม่ได้อัปเดตเกิน 7 วัน
                </div>
                <p className="text-[11px] text-[#7D756B] mt-1 leading-relaxed">
                  ควรเช็กราคาโปรโมชั่นล่าสุดของคู่แข่งอีกครั้ง
                </p>
              </>
            ) : incompleteItem ? (
              <>
                <div className="text-sm font-semibold text-[#1F1D1A]">
                  ข้อมูลยังไม่ครบสำหรับวิเคราะห์
                </div>
                <p className="text-[11px] text-[#7D756B] mt-1 leading-relaxed">
                  เติมราคา/ยอดขาย/ชื่อร้าน เพื่อคำนวณ GMV แม่นยำขึ้น
                </p>
              </>
            ) : deepestDiscount ? (
              <>
                <div className="text-sm font-semibold text-[#1F1D1A]">
                  ลดราคาหนักสุด -{deepestDiscount.discountPercent}%
                </div>
                <p className="text-[11px] text-[#7D756B] mt-1 leading-relaxed">
                  คู่แข่งใช้ส่วนลดแรงเป็นตัวดึงทราฟฟิกหลัก
                </p>
              </>
            ) : (
              <>
                <div className="text-sm font-semibold text-[#1F1D1A]">
                  ข้อมูลครบถ้วนพร้อมเปรียบเทียบ
                </div>
                <p className="text-[11px] text-[#7D756B] mt-1 leading-relaxed">
                  ติ๊กเลือก 2–4 รายการในตารางเพื่อเทียบจุดแข็ง-จุดอ่อน
                </p>
              </>
            )}
          </div>

          <div className="pt-2 border-t border-[#F3EFE8] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenRefreshQueue}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9A4728] hover:text-[#7E371C] transition-colors"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {staleCount > 0
                  ? `คิวเช็กราคา (${staleCount} ตัวเกิน 7 วัน)`
                  : 'เปิดคิวเช็กราคารายสัปดาห์ →'}
              </span>
            </button>
            {(weakRatingSeller || incompleteItem || deepestDiscount) && !staleItem && (
              <button
                type="button"
                onClick={() =>
                  onInspectProduct(
                    (weakRatingSeller || incompleteItem || deepestDiscount)!
                  )
                }
                className="text-[11px] font-medium text-[#665E55] hover:text-[#1C1917] shrink-0"
              >
                ดูรายการ
              </button>
            )}
          </div>
        </div>

        {/* Card 4: Interactive Category Breakdown */}
        <div className="surface-card surface-card-hover rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#78716C]">เทียบเฉพาะหมวดหมู่</span>
            <span className="w-7 h-7 rounded-xl bg-[#F3EFE8] text-[#57534E] flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 my-1">
            <button
              type="button"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => onSelectCategory('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#221F1C] text-white'
                  : 'bg-[#F4F0E9] text-[#44403C] hover:bg-[#EAE3D7]'
              }`}
            >
              ทั้งหมด ({allProducts.length})
            </button>
            {categoryList.slice(0, 5).map(([cat, count]) => (
              <button
                key={cat}
                type="button"
                aria-pressed={selectedCategory === cat}
                onClick={() =>
                  onSelectCategory(selectedCategory === cat ? 'all' : cat)
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#9A4728] text-white'
                    : 'bg-[#FAF8F4] text-[#292524] border border-[#E5DDD0] hover:bg-[#F3EFE8]'
                }`}
              >
                {cat} ({count})
              </button>
            ))}
          </div>

          <div className="text-[11px] text-[#665E55] pt-1 border-t border-[#F3EFE8]">
            คลิกหมวดหมู่เพื่อเทียบคู่แข่งสินค้าประเภทเดียวกัน
          </div>
        </div>
      </div>
    </section>
  );
}
