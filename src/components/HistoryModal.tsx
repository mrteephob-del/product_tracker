import { useState, useMemo } from 'react';
import {
  X,
  TrendingDown,
  TrendingUp,
  ExternalLink,
  Trash2,
  Calendar,
  Activity,
  Pencil,
} from 'lucide-react';
import type { CompetitorProduct } from '../types/product';
import {
  formatBaht,
  formatDateThai,
  formatDateTimeThai,
  formatSoldCount,
  getEffectivePrice,
} from '../utils/format';
import { computeProductTrends } from '../utils/history';
import { PlatformBadge } from './PlatformBadge';
import { ProductThumbnail } from './ProductThumbnail';

interface HistoryModalProps {
  product: CompetitorProduct | null;
  onClose: () => void;
  onDeleteSnapshot: (productId: string, snapshotId: string) => void;
  onEditProduct: (product: CompetitorProduct) => void;
}

export function HistoryModal({
  product,
  onClose,
  onDeleteSnapshot,
  onEditProduct,
}: HistoryModalProps) {
  const [chartTab, setChartTab] = useState<'price' | 'sold'>('price');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const sortedSnapshots = useMemo(() => {
    if (!product) return [];
    return [...(product.history || [])].sort(
      (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
    );
  }, [product]);

  const trends = useMemo(
    () => (product ? computeProductTrends(product) : null),
    [product]
  );

  if (!product || !trends) return null;

  const chartPoints = sortedSnapshots
    .map((s) => ({
      snapshot: s,
      value:
        chartTab === 'price'
          ? getEffectivePrice(s.promoPrice, s.normalPrice)
          : s.soldCount,
    }))
    .filter((pt): pt is { snapshot: (typeof sortedSnapshots)[number]; value: number } => pt.value !== null);

  // SVG chart geometry
  const W = 600;
  const H = 190;
  const PAD_X = 48;
  const PAD_Y = 22;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_Y * 2;

  const values = chartPoints.map((p) => p.value);
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 100;
  const padRange = rawMax === rawMin ? Math.max(10, rawMax * 0.15) : (rawMax - rawMin) * 0.18;
  const minVal = Math.max(0, rawMin - padRange);
  const maxVal = rawMax + padRange;

  const coords = chartPoints.map((pt, i) => {
    const x =
      chartPoints.length === 1
        ? PAD_X + plotW / 2
        : PAD_X + (i / (chartPoints.length - 1)) * plotW;
    const ratio = maxVal === minVal ? 0.5 : (pt.value - minVal) / (maxVal - minVal);
    const y = PAD_Y + plotH - ratio * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(PAD_Y + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(PAD_Y + plotH).toFixed(1)} Z`
      : '';

  const strokeColor = chartTab === 'price' ? '#B85D3B' : '#265D3D';
  const fillColor = chartTab === 'price' ? '#B85D3B' : '#265D3D';

  const activePoint =
    hoveredIdx !== null && coords[hoveredIdx]
      ? coords[hoveredIdx]
      : coords[coords.length - 1] || null;

  const newestFirst = [...sortedSnapshots].reverse();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`ประวัติราคาและยอดขาย: ${product.productName}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-[#F8F5EF] rounded-3xl border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#EAE3D7] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <ProductThumbnail src={product.imageUrl} alt={product.productName} size="md" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <PlatformBadge platform={product.platform} />
                <span className="text-[11px] font-medium text-[#665E55]">
                  เก็บประวัติแล้ว {sortedSnapshots.length} ครั้ง
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-semibold text-[#1C1917] leading-snug line-clamp-2 mt-1">
                {product.productName}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างประวัติราคา"
            className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] p-2 rounded-xl text-[#665E55] hover:text-[#1C1917] hover:bg-[#F4EFE7] shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Trend KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white rounded-2xl border border-[#EAE3D7] p-4">
              <div className="text-[11px] font-medium text-[#665E55]">การเปลี่ยนแปลงราคาล่าสุด</div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-xl font-bold text-[#1C1917] tabular-nums">
                  {formatBaht(getEffectivePrice(product.promoPrice, product.normalPrice))}
                </span>
                {trends.priceDelta !== null && trends.priceDelta !== 0 ? (
                  <span
                    className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${
                      trends.priceDelta < 0 ? 'text-[#265D3D]' : 'text-[#9A4728]'
                    }`}
                  >
                    {trends.priceDelta < 0 ? (
                      <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {trends.priceDelta > 0 ? '+' : ''}
                    {formatBaht(trends.priceDelta)}
                    {trends.priceDeltaPercent !== null && ` (${trends.priceDeltaPercent > 0 ? '+' : ''}${trends.priceDeltaPercent}%)`}
                  </span>
                ) : (
                  <span className="text-xs text-[#665E55]">
                    {sortedSnapshots.length >= 2 ? 'ราคาคงเดิม' : 'ยังไม่มีจุดเทียบ'}
                  </span>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#EAE3D7] p-4">
              <div className="text-[11px] font-medium text-[#665E55]">อัตราการขายเฉลี่ย (Velocity)</div>
              <div className="mt-1.5 text-xl font-bold text-[#265D3D] tabular-nums">
                {trends.monthlyVelocity !== null
                  ? `~${formatSoldCount(trends.monthlyVelocity)} ชิ้น/เดือน`
                  : '—'}
              </div>
              <div className="text-[11px] text-[#665E55] mt-0.5 tabular-nums">
                {trends.dailyVelocity !== null && trends.elapsedDays !== null
                  ? `เฉลี่ย ${trends.dailyVelocity} ชิ้น/วัน (เก็บข้อมูล ${trends.elapsedDays} วัน)`
                  : 'อัปเดตซ้ำห่างกันอย่างน้อย 6 ชม. เพื่อคำนวณ'}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#EAE3D7] p-4">
              <div className="text-[11px] font-medium text-[#665E55]">ประมาณการรายได้/เดือน</div>
              <div className="mt-1.5 text-xl font-bold text-[#1C1917] tabular-nums">
                {trends.estMonthlyRevenue !== null
                  ? formatBaht(trends.estMonthlyRevenue)
                  : '—'}
              </div>
              <div className="text-[11px] text-[#665E55] mt-0.5">
                {trends.estMonthlyRevenue !== null
                  ? 'ราคาขายปัจจุบัน × ยอดขายเฉลี่ย/เดือน'
                  : 'รอข้อมูลยอดขาย ≥ 2 ช่วงเวลา'}
              </div>
            </div>
          </div>

          {/* Interactive SVG Chart Card */}
          <div className="bg-white rounded-2xl border border-[#EAE3D7] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="เลือกกราฟที่แสดง"
                className="inline-flex p-0.5 rounded-xl bg-[#F3EFE8] border border-[#EAE3D7]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartTab === 'price'}
                  onClick={() => {
                    setChartTab('price');
                    setHoveredIdx(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    chartTab === 'price'
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#665E55] hover:text-[#1C1917]'
                  }`}
                >
                  แนวโน้มราคา (บาท)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartTab === 'sold'}
                  onClick={() => {
                    setChartTab('sold');
                    setHoveredIdx(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    chartTab === 'sold'
                      ? 'bg-white text-[#1C1917] shadow-xs'
                      : 'text-[#665E55] hover:text-[#1C1917]'
                  }`}
                >
                  ยอดขายสะสม (ชิ้น)
                </button>
              </div>

              {activePoint && (
                <div className="text-xs text-[#665E55] tabular-nums flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{formatDateTimeThai(activePoint.snapshot.recordedAt)}</span>
                  <span className="font-semibold text-[#1C1917]">
                    {chartTab === 'price'
                      ? formatBaht(activePoint.value)
                      : `${activePoint.value.toLocaleString('th-TH')} ชิ้น`}
                  </span>
                </div>
              )}
            </div>

            {coords.length < 2 ? (
              <div className="py-10 px-4 text-center rounded-xl bg-[#FAF8F4] border border-dashed border-[#E5DDD0]">
                <Activity className="w-6 h-6 text-[#78716C] mx-auto mb-2" aria-hidden="true" />
                <p className="text-xs sm:text-sm font-medium text-[#1C1917]">
                  ยังมีข้อมูลประวัติ {coords.length} จุดเวลา
                </p>
                <p className="text-xs text-[#665E55] mt-1 max-w-md mx-auto">
                  กดเปิดหน้าสินค้าแล้วคลิก Bookmarklet “ส่งเข้า PriceLens” ซ้ำในวันหรือสัปดาห์ถัดไป ระบบจะสร้างเส้นกราฟและคำนวณอัตราการขาย/เดือนให้อัตโนมัติ
                </p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className="w-full h-auto min-w-[320px]"
                  role="img"
                  aria-label={
                    chartTab === 'price'
                      ? 'กราฟเส้นแสดงประวัติราคาสินค้าย้อนหลัง'
                      : 'กราฟเส้นแสดงประวัติยอดขายสะสมย้อนหลัง'
                  }
                >
                  {/* Horizontal Grid Lines */}
                  {[0, 0.5, 1].map((t) => {
                    const y = PAD_Y + plotH - t * plotH;
                    const labelVal = minVal + t * (maxVal - minVal);
                    return (
                      <g key={t}>
                        <line
                          x1={PAD_X}
                          y1={y}
                          x2={W - PAD_X}
                          y2={y}
                          stroke="#EFEAE1"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={PAD_X - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill="#665E55"
                        >
                          {chartTab === 'price'
                            ? `฿${Math.round(labelVal).toLocaleString('th-TH')}`
                            : formatSoldCount(Math.round(labelVal))}
                        </text>
                      </g>
                    );
                  })}

                  {/* Soft Area Fill */}
                  {areaPath && (
                    <path d={areaPath} fill={fillColor} fillOpacity="0.08" />
                  )}

                  {/* Trend Line */}
                  <path
                    d={linePath}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Interactive Data Nodes */}
                  {coords.map((c, idx) => {
                    const isFocused =
                      hoveredIdx === idx ||
                      (hoveredIdx === null && idx === coords.length - 1);
                    return (
                      <g
                        key={c.snapshot.id}
                        tabIndex={0}
                        role="button"
                        aria-label={`${formatDateThai(c.snapshot.recordedAt)}: ${
                          chartTab === 'price'
                            ? formatBaht(c.value)
                            : `${c.value.toLocaleString('th-TH')} ชิ้น`
                        }`}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onFocus={() => setHoveredIdx(idx)}
                        className="cursor-pointer focus:outline-none"
                      >
                        <circle cx={c.x} cy={c.y} r="12" fill="transparent" />
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r={isFocused ? 5.5 : 4}
                          fill="#FFFFFF"
                          stroke={strokeColor}
                          strokeWidth={isFocused ? 3 : 2.2}
                        />
                        {(idx === 0 ||
                          idx === coords.length - 1 ||
                          coords.length <= 6) && (
                          <text
                            x={c.x}
                            y={H - 4}
                            textAnchor="middle"
                            fontSize="10"
                            fill="#665E55"
                          >
                            {formatDateThai(c.snapshot.recordedAt)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          {/* Chronological Snapshot Log */}
          <div className="bg-white rounded-2xl border border-[#EAE3D7] overflow-hidden">
            <div className="px-4 py-3 bg-[#FAF8F4] border-b border-[#EFEAE1] text-xs font-semibold text-[#44403C]">
              บันทึกประวัติรายครั้ง (ล่าสุดอยู่บนสุด)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#F2ECE3] text-[11px] text-[#665E55]">
                    <th className="py-2.5 px-4">วัน-เวลาที่เก็บ</th>
                    <th className="py-2.5 px-3 text-right">ราคาขาย</th>
                    <th className="py-2.5 px-3 text-right">ราคาปกติ</th>
                    <th className="py-2.5 px-3 text-right">ยอดขายสะสม</th>
                    <th className="py-2.5 px-3">โปรโมชั่น</th>
                    <th className="py-2.5 px-3 text-right w-10">
                      <span className="sr-only">ลบ</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4EFE7]">
                  {newestFirst.map((snap, i) => {
                    const older = newestFirst[i + 1];
                    const snapPrice = getEffectivePrice(snap.promoPrice, snap.normalPrice);
                    const olderPrice = older
                      ? getEffectivePrice(older.promoPrice, older.normalPrice)
                      : null;
                    const diffP =
                      snapPrice !== null && olderPrice !== null
                        ? snapPrice - olderPrice
                        : null;
                    const diffS =
                      snap.soldCount !== null && older && older.soldCount !== null
                        ? snap.soldCount - older.soldCount
                        : null;

                    return (
                      <tr key={snap.id} className="hover:bg-[#FCFBF8]">
                        <td className="py-2.5 px-4 whitespace-nowrap text-[#44403C] tabular-nums">
                          {formatDateTimeThai(snap.recordedAt)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap tabular-nums">
                          <span className="font-semibold text-[#1C1917]">
                            {formatBaht(snapPrice)}
                          </span>
                          {diffP !== null && diffP !== 0 && (
                            <span
                              className={`ml-1.5 text-[11px] font-medium ${
                                diffP < 0 ? 'text-[#265D3D]' : 'text-[#9A4728]'
                              }`}
                            >
                              ({diffP > 0 ? '+' : ''}
                              {formatBaht(diffP)})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap text-[#665E55] tabular-nums">
                          {formatBaht(snap.normalPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap tabular-nums">
                          <span className="text-[#1C1917]">
                            {snap.soldCount !== null
                              ? snap.soldCount.toLocaleString('th-TH')
                              : '—'}
                          </span>
                          {diffS !== null && diffS > 0 && (
                            <span className="ml-1.5 text-[11px] font-medium text-[#265D3D]">
                              (+{diffS.toLocaleString('th-TH')})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[#665E55] max-w-[180px] truncate">
                          {snap.promoDetails || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {sortedSnapshots.length > 1 && (
                            <button
                              type="button"
                              onClick={() => onDeleteSnapshot(product.id, snap.id)}
                              aria-label="ลบจุดประวัตินี้"
                              title="ลบจุดประวัตินี้"
                              className="p-1.5 rounded-lg text-[#665E55] hover:text-[#B83B22] hover:bg-[#FDF2EF]"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 sm:px-6 py-4 bg-white border-t border-[#EAE3D7] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {product.productUrl && (
              <a
                href={product.productUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-2 rounded-xl text-xs font-medium bg-[#FBF2EA] text-[#8E3F22] border border-[#EED7C3] hover:bg-[#F5E6D7] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                เปิดหน้าสินค้าเพื่อกดอัปเดต
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditProduct(product);
              }}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-medium bg-white text-[#292524] border border-[#E5DDD0] hover:bg-[#FAF7F2] transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              อัปเดตราคาเอง
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-5 py-2 rounded-xl text-sm font-medium bg-[#221F1C] text-[#FAF8F4] hover:bg-[#35302B] transition-colors"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}
