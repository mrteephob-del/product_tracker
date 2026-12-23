import { X, Star, ExternalLink, Trophy } from 'lucide-react';
import type { CompetitorProduct } from '../types/product';
import {
  formatBaht,
  formatPricePerUnit,
  formatSoldCount,
  getEffectivePrice,
} from '../utils/format';
import { PlatformBadge } from './PlatformBadge';
import { ProductThumbnail } from './ProductThumbnail';

interface CompareModalProps {
  products: CompetitorProduct[];
  onClose: () => void;
}

export function CompareModal({ products, onClose }: CompareModalProps) {
  if (products.length < 2) return null;

  const prices = products
    .map((p) => getEffectivePrice(p.promoPrice, p.normalPrice))
    .filter((v): v is number => v !== null);
  const minPrice = prices.length ? Math.min(...prices) : null;

  const unitPrices = products
    .map((p) => p.pricePerUnit)
    .filter((v): v is number => v !== null && v > 0);
  const minUnitPrice = unitPrices.length ? Math.min(...unitPrices) : null;

  const soldCounts = products
    .map((p) => p.soldCount)
    .filter((v): v is number => v !== null);
  const maxSold = soldCounts.length ? Math.max(...soldCounts) : null;

  const ratings = products
    .map((p) => p.rating)
    .filter((v): v is number => v !== null);
  const maxRating = ratings.length ? Math.max(...ratings) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="เปรียบเทียบสินค้าคู่แข่ง"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] bg-[#F8F5EF] rounded-3xl border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#EAE3D7] flex items-center justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-[#1F1D1A]">
              เปรียบเทียบสินค้าคู่แข่ง ({products.length} รายการ)
            </h3>
            <p className="text-xs text-[#7D756B] mt-0.5">
              ไฮไลต์สีเขียวอ่อนแสดงค่าที่คุ้มค่าหรือโดดเด่นที่สุดในกลุ่มที่เลือก
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#7D756B] hover:text-[#1F1D1A] hover:bg-[#F4EFE7]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5 sm:p-6">
          <div className="bg-white rounded-2xl border border-[#E8E1D6] overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#EFEAE1] bg-[#FAF8F4]">
                  <th className="py-4 px-4 w-36 text-xs font-semibold text-[#837B70] align-top">
                    หัวข้อเปรียบเทียบ
                  </th>
                  {products.map((p) => (
                    <th key={p.id} className="py-4 px-4 min-w-[200px] align-top">
                      <div className="flex items-start gap-2.5">
                        <ProductThumbnail
                          src={p.imageUrl}
                          alt={p.productName}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <PlatformBadge platform={p.platform} />
                          <div className="font-semibold text-[#1F1D1A] mt-1.5 leading-snug line-clamp-2">
                            {p.productName}
                          </div>
                          <div className="text-xs font-normal text-[#7D756B] mt-1 truncate">
                            {p.shopName || 'ไม่ระบุร้านค้า'}
                          </div>
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE3]">
                <tr>
                  <td className="py-3.5 px-4 text-xs font-medium text-[#736C62] bg-[#FCFBF8]">
                    ราคาโปรโมชั่น
                  </td>
                  {products.map((p) => {
                    const price = getEffectivePrice(p.promoPrice, p.normalPrice);
                    const isBest = minPrice !== null && price === minPrice;
                    return (
                      <td
                        key={p.id}
                        className={`py-3.5 px-4 tabular-nums ${
                          isBest ? 'bg-[#F2F8F3]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-base text-[#1F1D1A]">
                          {formatBaht(price)}
                          {isBest && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full bg-[#2F6A47] text-white font-medium">
                              <Trophy className="w-2.5 h-2.5" /> ถูกสุด
                            </span>
                          )}
                        </div>
                        {p.normalPrice && price && p.normalPrice > price && (
                          <div className="text-xs text-[#9C9488] line-through">
                            ปกติ {formatBaht(p.normalPrice)} (-{p.discountPercent}%)
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="py-3.5 px-4 text-xs font-medium text-[#736C62] bg-[#FCFBF8]">
                    ราคาต่อหน่วย
                  </td>
                  {products.map((p) => {
                    const isBest =
                      minUnitPrice !== null && p.pricePerUnit === minUnitPrice;
                    return (
                      <td
                        key={p.id}
                        className={`py-3.5 px-4 tabular-nums ${
                          isBest ? 'bg-[#F2F8F3]' : ''
                        }`}
                      >
                        <div className="font-semibold text-[#B85D3B] flex items-center gap-1.5">
                          {formatPricePerUnit(p.pricePerUnit, p.sizeUnit)}
                          {isBest && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#2F6A47] text-white font-medium">
                              คุ้มสุด
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#7D756B] mt-0.5">
                          ขนาด: {p.sizeText || '—'}
                        </div>
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="py-3.5 px-4 text-xs font-medium text-[#736C62] bg-[#FCFBF8]">
                    โปรโมชั่น
                  </td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3.5 px-4 text-xs text-[#423E38]">
                      {p.promoDetails || '—'}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-4 text-xs font-medium text-[#736C62] bg-[#FCFBF8]">
                    คะแนนรีวิว
                  </td>
                  {products.map((p) => {
                    const isBest = maxRating !== null && p.rating === maxRating;
                    return (
                      <td
                        key={p.id}
                        className={`py-3.5 px-4 tabular-nums ${
                          isBest ? 'bg-[#F2F8F3]' : ''
                        }`}
                      >
                        {p.rating !== null ? (
                          <span className="inline-flex items-center gap-1 font-medium">
                            <Star className="w-3.5 h-3.5 fill-[#E1A834] text-[#E1A834]" />
                            {p.rating.toFixed(1)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="py-3.5 px-4 text-xs font-medium text-[#736C62] bg-[#FCFBF8]">
                    ยอดขายสะสม
                  </td>
                  {products.map((p) => {
                    const isBest = maxSold !== null && p.soldCount === maxSold;
                    return (
                      <td
                        key={p.id}
                        className={`py-3.5 px-4 tabular-nums font-medium ${
                          isBest ? 'bg-[#F2F8F3] text-[#2F6A47]' : 'text-[#1F1D1A]'
                        }`}
                      >
                        {p.soldCount !== null ? `${formatSoldCount(p.soldCount)} ชิ้น` : '—'}
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="py-3.5 px-4 text-xs font-medium text-[#736C62] bg-[#FCFBF8] align-top">
                    ข้อมูลจำเพาะของสินค้า
                  </td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3.5 px-4 text-xs text-[#423E38] align-top">
                      {p.specifications && p.specifications.length > 0 ? (
                        <dl className="space-y-1 max-h-48 overflow-y-auto pr-1">
                          {p.specifications.map((s, idx) => (
                            <div
                              key={idx}
                              className="flex flex-col py-0.5 border-b border-[#F2ECE3] last:border-b-0"
                            >
                              <dt className="text-[10px] text-[#8A8277]">{s.label}</dt>
                              <dd className="text-xs text-[#1F1D1A] font-medium">{s.value}</dd>
                            </div>
                          ))}
                        </dl>
                      ) : (
                        <span className="text-[#A59D92]">—</span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-4 text-xs font-medium text-[#736C62] bg-[#FCFBF8] align-top">
                    รายละเอียดสินค้า
                  </td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3.5 px-4 text-xs text-[#423E38] align-top">
                      {p.description ? (
                        <div className="whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto pr-1">
                          {p.description}
                        </div>
                      ) : (
                        <span className="text-[#A59D92]">—</span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-4 text-xs font-medium text-[#736C62] bg-[#FCFBF8]">
                    หมายเหตุ
                  </td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3.5 px-4 text-xs text-[#6B6359]">
                      {p.notes || '—'}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="py-3.5 px-4 text-xs font-medium text-[#736C62] bg-[#FCFBF8]">
                    ลิงก์สินค้า
                  </td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3.5 px-4">
                      {p.productUrl ? (
                        <a
                          href={p.productUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#B85D3B] hover:underline"
                        >
                          เปิดหน้าสินค้า
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <span className="text-xs text-[#A59D92]">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
