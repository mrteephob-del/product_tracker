import type { Platform } from '../types/product';

export function detectPlatformFromUrl(input: string): Platform | null {
  const lower = input.toLowerCase();
  if (/shopee\.|shp\.ee|s\.shopee/.test(lower)) return 'shopee';
  if (/tiktok\.com|shop\.tiktok|vt\.tiktok|vm\.tiktok/.test(lower)) return 'tiktok';
  return null;
}

export function formatBaht(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `฿${value.toLocaleString('th-TH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatPricePerUnit(
  pricePerUnit: number | null | undefined,
  unit?: string
): string {
  if (pricePerUnit === null || pricePerUnit === undefined || Number.isNaN(pricePerUnit)) {
    return '—';
  }
  const decimals = pricePerUnit < 10 ? 2 : pricePerUnit < 100 ? 2 : 0;
  const formatted = pricePerUnit.toLocaleString('th-TH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: 2,
  });
  return unit ? `฿${formatted} / ${unit}` : `฿${formatted}`;
}

export function formatSoldCount(count: number | null | undefined): string {
  if (count === null || count === undefined || Number.isNaN(count)) return '—';
  if (count >= 100000) {
    return `${(count / 1000).toFixed(0)}k`;
  }
  if (count >= 10000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')} พัน`;
  }
  return count.toLocaleString('th-TH');
}

export function calcDiscountPercent(
  normalPrice: number | null,
  promoPrice: number | null
): number {
  if (!normalPrice || !promoPrice || normalPrice <= promoPrice) return 0;
  return Math.round(((normalPrice - promoPrice) / normalPrice) * 100);
}

export function calcPricePerUnit(
  promoPrice: number | null,
  normalPrice: number | null,
  sizeQuantity: number | null
): number | null {
  const effective = promoPrice && promoPrice > 0 ? promoPrice : normalPrice;
  if (!effective || !sizeQuantity || sizeQuantity <= 0) return null;
  return Number((effective / sizeQuantity).toFixed(2));
}

export function getEffectivePrice(
  promoPrice: number | null,
  normalPrice: number | null
): number | null {
  if (promoPrice !== null && promoPrice > 0) return promoPrice;
  if (normalPrice !== null && normalPrice > 0) return normalPrice;
  return null;
}

export function formatDateThai(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
    });
  } catch {
    return '';
  }
}

export function formatDateTimeThai(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function getPlatformLabel(platform: Platform): string {
  return platform === 'tiktok' ? 'TikTok Shop' : 'Shopee';
}
