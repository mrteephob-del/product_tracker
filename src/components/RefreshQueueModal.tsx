import { useState, useMemo } from 'react';
import { X, Clock, ExternalLink, Pencil, CheckCircle2 } from 'lucide-react';
import type { CompetitorProduct } from '../types/product';
import { formatBaht, formatDateThai, getEffectivePrice } from '../utils/format';
import { computeProductTrends } from '../utils/history';
import { PlatformBadge } from './PlatformBadge';
import { ProductThumbnail } from './ProductThumbnail';

interface RefreshQueueModalProps {
  open: boolean;
  products: CompetitorProduct[];
  onClose: () => void;
  onManualUpdate: (product: CompetitorProduct) => void;
}

export function RefreshQueueModal({
  open,
  products,
  onClose,
  onManualUpdate,
}: RefreshQueueModalProps) {
  const [onlyStale, setOnlyStale] = useState(false);

  const queueItems = useMemo(() => {
    const withAge = products
      .map((p) => ({
        product: p,
        trends: computeProductTrends(p),
      }))
      .sort(
        (a, b) =>
          new Date(a.product.updatedAt).getTime() -
          new Date(b.product.updatedAt).getTime()
      );
    return onlyStale ? withAge.filter((x) => x.trends.isStale) : withAge;
  }, [products, onlyStale]);

  if (!open) return null;

  const staleCount = products.filter((p) => computeProductTrends(p).isStale).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="คิวเช็กราคารายสัปดาห์"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] bg-[#F8F5EF] rounded-3xl border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#EAE3D7] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[#FCF5E7] text-[#946212] flex items-center justify-center shrink-0" aria-hidden="true">
              <Clock className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-[#1C1917]">
                คิวเช็กราคารายสัปดาห์
              </h3>
              <p className="text-xs text-[#665E55]">
                เรียงจากรายการที่อัปเดตเก่านานสุด — กดเปิดหน้าสินค้าแล้วคลิก Bookmarklet เพื่อบันทึกประวัติล่าสุด
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดคิวเช็กราคา"
            className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] p-2 rounded-xl text-[#665E55] hover:text-[#1C1917] hover:bg-[#F4EFE7]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-5 sm:px-6 pt-4 flex items-center justify-between gap-2">
          <div role="group" aria-label="กรองคิวเช็กราคา" className="inline-flex p-0.5 rounded-xl bg-[#EFEAE1] border border-[#E5DDD0]">
            <button
              type="button"
              aria-pressed={!onlyStale}
              onClick={() => setOnlyStale(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                !onlyStale
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#665E55] hover:text-[#1C1917]'
              }`}
            >
              ทั้งหมด ({products.length})
            </button>
            <button
              type="button"
              aria-pressed={onlyStale}
              onClick={() => setOnlyStale(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                onlyStale
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#665E55] hover:text-[#1C1917]'
              }`}
            >
              เกิน 7 วัน ({staleCount})
            </button>
          </div>

          <span className="text-xs text-[#665E55]">
            {staleCount === 0 ? 'ทุกรายการอัปเดตใหม่แล้ว' : `ควรเช็ก ${staleCount} รายการ`}
          </span>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-2.5">
          {queueItems.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#EAE3D7] py-12 px-6 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#265D3D] mx-auto mb-2.5" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#1C1917]">
                ไม่มีสินค้าที่ค้างเช็กราคาเกิน 7 วัน
              </p>
              <p className="text-xs text-[#665E55] mt-1">
                ข้อมูลคู่แข่งทุกรายการยังสดใหม่ สามารถกดดู “ทั้งหมด” เพื่ออัปเดตก่อนกำหนดได้
              </p>
            </div>
          ) : (
            queueItems.map(({ product, trends }) => (
              <div
                key={product.id}
                className="bg-white rounded-2xl border border-[#EAE3D7] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <ProductThumbnail
                    src={product.imageUrl}
                    alt={product.productName}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <PlatformBadge platform={product.platform} />
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                          trends.isStale
                            ? 'bg-[#FDF2EA] text-[#9A4728] border border-[#F0D5C2]'
                            : 'bg-[#F3EFE8] text-[#665E55]'
                        }`}
                      >
                        {trends.daysSinceLastUpdate === 0
                          ? 'อัปเดตวันนี้'
                          : `${trends.daysSinceLastUpdate} วันที่แล้ว (${formatDateThai(product.updatedAt)})`}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-[#1C1917] line-clamp-1 mt-1">
                      {product.productName}
                    </div>
                    <div className="text-xs text-[#665E55] tabular-nums mt-0.5">
                      ราคาล่าสุด {formatBaht(getEffectivePrice(product.promoPrice, product.normalPrice))} • เก็บแล้ว {trends.snapshotCount} ครั้ง
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {product.productUrl && (
                    <a
                      href={product.productUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-[#221F1C] text-[#FAF8F4] hover:bg-[#35302B] transition-colors"
                    >
                      <span>เปิดเช็ก</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onManualUpdate(product);
                    }}
                    className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white text-[#292524] border border-[#E5DDD0] hover:bg-[#FAF7F2] transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>กรอกเอง</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 bg-white border-t border-[#EAE3D7] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-5 py-2 rounded-xl text-sm font-medium bg-[#F4F0E9] text-[#292524] hover:bg-[#EAE3D7] transition-colors"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}
