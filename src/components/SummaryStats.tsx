import { Package, Tag, TrendingDown, Award } from 'lucide-react';
import type { CompetitorProduct } from '../types/product';
import {
  formatBaht,
  formatPricePerUnit,
  formatSoldCount,
  getEffectivePrice,
} from '../utils/format';

interface SummaryStatsProps {
  products: CompetitorProduct[];
}

export function SummaryStats({ products }: SummaryStatsProps) {
  const total = products.length;
  const shopeeCount = products.filter((p) => p.platform === 'shopee').length;
  const tiktokCount = products.filter((p) => p.platform === 'tiktok').length;

  const prices = products
    .map((p) => getEffectivePrice(p.promoPrice, p.normalPrice))
    .filter((v): v is number => v !== null);
  const avgPrice =
    prices.length > 0
      ? Math.round(prices.reduce((sum, n) => sum + n, 0) / prices.length)
      : null;

  const withUnitPrice = products.filter(
    (p) => p.pricePerUnit !== null && p.pricePerUnit > 0
  );
  const lowestUnit =
    withUnitPrice.length > 0
      ? withUnitPrice.reduce((best, cur) =>
          (cur.pricePerUnit ?? Infinity) < (best.pricePerUnit ?? Infinity) ? cur : best
        )
      : null;

  const withSold = products.filter((p) => p.soldCount !== null && p.soldCount > 0);
  const topSeller =
    withSold.length > 0
      ? withSold.reduce((best, cur) =>
          (cur.soldCount ?? 0) > (best.soldCount ?? 0) ? cur : best
        )
      : null;

  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* Total Products */}
      <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5">
        <div className="flex items-center justify-between text-[#837B70] mb-2">
          <span className="text-xs font-medium">สินค้าที่ติดตาม</span>
          <Package className="w-4 h-4 text-[#A49B8E]" />
        </div>
        <div className="text-2xl font-semibold text-[#1F1D1A] tabular-nums">
          {total} <span className="text-sm font-normal text-[#837B70]">รายการ</span>
        </div>
        <div className="text-[11px] text-[#8A8277] mt-1.5 flex items-center gap-2">
          <span>Shopee {shopeeCount}</span>
          <span className="text-[#D8CFC2]">•</span>
          <span>TikTok {tiktokCount}</span>
        </div>
      </div>

      {/* Avg Promo Price */}
      <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5">
        <div className="flex items-center justify-between text-[#837B70] mb-2">
          <span className="text-xs font-medium">ราคาขายเฉลี่ย</span>
          <Tag className="w-4 h-4 text-[#A49B8E]" />
        </div>
        <div className="text-2xl font-semibold text-[#1F1D1A] tabular-nums">
          {avgPrice !== null ? formatBaht(avgPrice) : '—'}
        </div>
        <div className="text-[11px] text-[#8A8277] mt-1.5 truncate">
          {prices.length > 0
            ? `ต่ำสุด ${formatBaht(Math.min(...prices))} — สูงสุด ${formatBaht(
                Math.max(...prices)
              )}`
            : 'ยังไม่มีข้อมูลราคา'}
        </div>
      </div>

      {/* Lowest Price per Unit */}
      <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5">
        <div className="flex items-center justify-between text-[#837B70] mb-2">
          <span className="text-xs font-medium">ราคาต่อหน่วยต่ำสุด</span>
          <TrendingDown className="w-4 h-4 text-[#B85D3B]" />
        </div>
        <div className="text-xl sm:text-2xl font-semibold text-[#B85D3B] tabular-nums truncate">
          {lowestUnit
            ? formatPricePerUnit(lowestUnit.pricePerUnit, lowestUnit.sizeUnit)
            : '—'}
        </div>
        <div className="text-[11px] text-[#8A8277] mt-1.5 truncate">
          {lowestUnit ? lowestUnit.productName : 'ระบุขนาดบรรจุเพื่อเปรียบเทียบ'}
        </div>
      </div>

      {/* Top Seller */}
      <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5">
        <div className="flex items-center justify-between text-[#837B70] mb-2">
          <span className="text-xs font-medium">ยอดขายสูงสุด</span>
          <Award className="w-4 h-4 text-[#C68B2C]" />
        </div>
        <div className="text-2xl font-semibold text-[#1F1D1A] tabular-nums">
          {topSeller ? `${formatSoldCount(topSeller.soldCount)} ชิ้น` : '—'}
        </div>
        <div className="text-[11px] text-[#8A8277] mt-1.5 truncate">
          {topSeller ? `${topSeller.shopName || topSeller.productName}` : 'ยังไม่มีข้อมูลยอดขาย'}
        </div>
      </div>
    </section>
  );
}
