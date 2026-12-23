import type {
  CompetitorProduct,
  PriceSnapshot,
  ProductDraft,
} from '../types/product';
import { getEffectivePrice } from './format';

const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_DAYS = 7;

/**
 * Extracts a canonical platform+item identifier so the same Shopee or TikTok Shop
 * listing matches cleanly even when tracking parameters (?sp_atk=, ?source=) differ.
 */
export function getCanonicalProductKey(rawUrl = ''): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    const path = decodeURIComponent(u.pathname || '');

    if (host.includes('shopee')) {
      const iMatch = path.match(/-i\.(\d+)\.(\d+)/);
      if (iMatch) return `shopee:${iMatch[1]}.${iMatch[2]}`;
      const pMatch = path.match(/\/product\/(\d+)\/(\d+)/);
      if (pMatch) return `shopee:${pMatch[1]}.${pMatch[2]}`;
    }

    if (host.includes('tiktok')) {
      const pdpMatch = path.match(/\/pdp\/[^/]+\/(\d+)/);
      if (pdpMatch) return `tiktok:${pdpMatch[1]}`;
      const viewMatch = path.match(/\/view\/product\/(\d+)/);
      if (viewMatch) return `tiktok:${viewMatch[1]}`;
    }

    return `${host}${path.replace(/\/+$/, '')}`.toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
}

export function findMatchingProduct(
  products: CompetitorProduct[],
  url?: string
): CompetitorProduct | null {
  const key = getCanonicalProductKey(url || '');
  if (!key) return null;
  return products.find((p) => getCanonicalProductKey(p.productUrl) === key) || null;
}

export function createSnapshot(data: {
  normalPrice: number | null;
  promoPrice: number | null;
  discountPercent: number;
  soldCount: number | null;
  rating: number | null;
  promoDetails: string;
  recordedAt?: string;
}): PriceSnapshot {
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    recordedAt: data.recordedAt || new Date().toISOString(),
    normalPrice: data.normalPrice,
    promoPrice: data.promoPrice,
    discountPercent: data.discountPercent || 0,
    soldCount: data.soldCount,
    rating: data.rating,
    promoDetails: data.promoDetails || '',
  };
}

export interface ProductTrends {
  snapshotCount: number;
  priceDelta: number | null;
  priceDeltaPercent: number | null;
  soldDelta: number | null;
  elapsedDays: number | null;
  dailyVelocity: number | null;
  monthlyVelocity: number | null;
  estMonthlyRevenue: number | null;
  daysSinceLastUpdate: number;
  isStale: boolean;
}

export function computeProductTrends(product: CompetitorProduct): ProductTrends {
  const sorted = [...(product.history || [])].sort(
    (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
  );
  const now = Date.now();
  const lastUpdatedMs = new Date(
    sorted[sorted.length - 1]?.recordedAt || product.updatedAt || product.createdAt
  ).getTime();
  const daysSinceLastUpdate = Math.max(0, Math.floor((now - lastUpdatedMs) / DAY_MS));
  const isStale = daysSinceLastUpdate >= STALE_DAYS;

  if (sorted.length < 2) {
    return {
      snapshotCount: sorted.length,
      priceDelta: null,
      priceDeltaPercent: null,
      soldDelta: null,
      elapsedDays: null,
      dailyVelocity: null,
      monthlyVelocity: null,
      estMonthlyRevenue: null,
      daysSinceLastUpdate,
      isStale,
    };
  }

  const latest = sorted[sorted.length - 1];
  const prev = sorted[sorted.length - 2];

  const latestPrice = getEffectivePrice(latest.promoPrice, latest.normalPrice);
  const prevPrice = getEffectivePrice(prev.promoPrice, prev.normalPrice);

  let priceDelta: number | null = null;
  let priceDeltaPercent: number | null = null;
  if (latestPrice !== null && prevPrice !== null && prevPrice > 0) {
    priceDelta = Number((latestPrice - prevPrice).toFixed(2));
    priceDeltaPercent = Math.round(((latestPrice - prevPrice) / prevPrice) * 100);
  }

  let soldDelta: number | null = null;
  if (latest.soldCount !== null && prev.soldCount !== null) {
    soldDelta = latest.soldCount - prev.soldCount;
  }

  // Compute sales velocity across the longest span of valid soldCount snapshots (min 6 hours apart)
  const soldPoints = sorted.filter((s) => s.soldCount !== null);
  let elapsedDays: number | null = null;
  let dailyVelocity: number | null = null;
  let monthlyVelocity: number | null = null;
  let estMonthlyRevenue: number | null = null;

  if (soldPoints.length >= 2) {
    const firstSold = soldPoints[0];
    const lastSold = soldPoints[soldPoints.length - 1];
    const diffMs =
      new Date(lastSold.recordedAt).getTime() - new Date(firstSold.recordedAt).getTime();
    const diffDays = diffMs / DAY_MS;

    if (diffDays >= 0.25) {
      elapsedDays = Number(diffDays.toFixed(1));
      const totalGain = (lastSold.soldCount ?? 0) - (firstSold.soldCount ?? 0);
      if (totalGain >= 0) {
        dailyVelocity = Number((totalGain / diffDays).toFixed(1));
        monthlyVelocity = Math.round(dailyVelocity * 30);
        if (latestPrice !== null && monthlyVelocity > 0) {
          estMonthlyRevenue = Math.round(latestPrice * monthlyVelocity);
        }
      }
    }
  }

  return {
    snapshotCount: sorted.length,
    priceDelta,
    priceDeltaPercent,
    soldDelta,
    elapsedDays,
    dailyVelocity,
    monthlyVelocity,
    estMonthlyRevenue,
    daysSinceLastUpdate,
    isStale,
  };
}

export interface DraftDiffSummary {
  oldPrice: number | null;
  newPrice: number | null;
  priceDelta: number | null;
  priceDeltaPercent: number | null;
  oldSold: number | null;
  newSold: number | null;
  soldDelta: number | null;
  elapsedDays: number;
  projectedMonthlySales: number | null;
}

export function computeDraftDiff(
  existing: CompetitorProduct,
  draft: ProductDraft
): DraftDiffSummary {
  const oldPrice = getEffectivePrice(existing.promoPrice, existing.normalPrice);
  const newPrice = getEffectivePrice(draft.promoPrice, draft.normalPrice);
  const priceDelta =
    oldPrice !== null && newPrice !== null
      ? Number((newPrice - oldPrice).toFixed(2))
      : null;
  const priceDeltaPercent =
    priceDelta !== null && oldPrice && oldPrice > 0
      ? Math.round((priceDelta / oldPrice) * 100)
      : null;

  const oldSold = existing.soldCount;
  const newSold = draft.soldCount;
  const soldDelta =
    oldSold !== null && newSold !== null ? newSold - oldSold : null;

  const lastMs = new Date(existing.updatedAt || existing.createdAt).getTime();
  const rawDays = Math.max(0, (Date.now() - lastMs) / DAY_MS);
  const elapsedDays = Number(rawDays.toFixed(1));

  let projectedMonthlySales: number | null = null;
  if (soldDelta !== null && soldDelta > 0 && rawDays >= 0.25) {
    projectedMonthlySales = Math.round((soldDelta / rawDays) * 30);
  }

  return {
    oldPrice,
    newPrice,
    priceDelta,
    priceDeltaPercent,
    oldSold,
    newSold,
    soldDelta,
    elapsedDays,
    projectedMonthlySales,
  };
}
