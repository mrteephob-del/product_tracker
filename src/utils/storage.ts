import type { AppSettings, CompetitorProduct } from '../types/product';

const PRODUCTS_KEY = 'pricelens_competitor_products_v1';
const SETTINGS_KEY = 'pricelens_app_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  sheetsWebhookUrl: '',
  sheetsSecret: '',
  lastSyncedAt: null,
  aiProvider: 'gemini',
  aiApiKey: '',
  aiModel: 'gemini-2.5-flash',
};

const LEGACY_MOCK_IDS = new Set(['mock-shopee-1', 'mock-tiktok-2', 'mock-shopee-3']);

export function loadProducts(): CompetitorProduct[] {
  try {
    const raw = localStorage.getItem(PRODUCTS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed
      .filter((item) => item && !LEGACY_MOCK_IDS.has(String(item.id || '')))
      .map((item) => {
        const existingHistory = Array.isArray(item.history) ? item.history : [];
        const history =
          existingHistory.length > 0
            ? existingHistory
            : [
                {
                  id: `init-${item.id || Date.now()}`,
                  recordedAt: item.updatedAt || item.createdAt || new Date().toISOString(),
                  normalPrice: item.normalPrice ?? null,
                  promoPrice: item.promoPrice ?? null,
                  discountPercent: item.discountPercent ?? 0,
                  soldCount: item.soldCount ?? null,
                  rating: item.rating ?? null,
                  promoDetails: item.promoDetails || '',
                },
              ];
        return {
          ...item,
          specifications: Array.isArray(item.specifications) ? item.specifications : [],
          description: typeof item.description === 'string' ? item.description : '',
          history,
        };
      });
    if (cleaned.length !== parsed.length) {
      localStorage.setItem(PRODUCTS_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

export function saveProducts(products: CompetitorProduct[]): void {
  try {
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
  } catch {
    // Handle storage quota silently
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
