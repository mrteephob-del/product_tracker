export type Platform = 'shopee' | 'tiktok';

export type ExtractionSource =
  | 'url'
  | 'bookmarklet'
  | 'text-ai'
  | 'text-parser'
  | 'image-ai'
  | 'image-manual'
  | 'manual';

export interface ProductSpecification {
  label: string;
  value: string;
}

export interface PriceSnapshot {
  id: string;
  recordedAt: string;
  normalPrice: number | null;
  promoPrice: number | null;
  discountPercent: number;
  soldCount: number | null;
  rating: number | null;
  promoDetails: string;
}

export interface CompetitorProduct {
  id: string;
  productName: string;
  platform: Platform;
  productUrl: string;
  normalPrice: number | null;
  promoPrice: number | null;
  discountPercent: number;
  promoDetails: string;
  sizeText: string;
  sizeQuantity: number | null;
  sizeUnit: string;
  pricePerUnit: number | null;
  rating: number | null;
  soldCount: number | null;
  shopName: string;
  specifications: ProductSpecification[];
  description: string;
  category: string;
  tags: string[];
  notes: string;
  imageUrl?: string;
  images?: string[];
  history: PriceSnapshot[];
  source: ExtractionSource;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDraft {
  id?: string;
  productName: string;
  platform: Platform;
  productUrl: string;
  normalPrice: number | null;
  promoPrice: number | null;
  discountPercent: number;
  promoDetails: string;
  sizeText: string;
  sizeQuantity: number | null;
  sizeUnit: string;
  pricePerUnit: number | null;
  rating: number | null;
  soldCount: number | null;
  shopName: string;
  specifications: ProductSpecification[];
  description: string;
  category: string;
  tags: string[];
  notes: string;
  imageUrl?: string;
  images?: string[];
  screenshotPreview?: string;
  source: ExtractionSource;
}

export interface ExtractionResponse {
  status: 'success' | 'partial' | 'blocked' | 'needs_ai_key' | 'error';
  source: string;
  message: string;
  suggestFallback?: boolean;
  data: Partial<ProductDraft> | null;
}

export interface AppSettings {
  sheetsWebhookUrl: string;
  sheetsSecret: string;
  lastSyncedAt: string | null;
  aiProvider: 'gemini' | 'openai';
  aiApiKey: string;
  aiModel: string;
}

export type SortField =
  | 'updatedAt'
  | 'promoPrice'
  | 'pricePerUnit'
  | 'soldCount'
  | 'monthlySales'
  | 'estRevenue'
  | 'rating'
  | 'discountPercent';

export type SortDirection = 'asc' | 'desc';

export const DEFAULT_CATEGORIES = [
  'อาหารเสริม',
  'สกินแคร์',
  'เครื่องสำอาง',
  'อาหารและเครื่องดื่ม',
  'ของใช้ในบ้าน',
  'แฟชั่น',
  'อุปกรณ์ไอที',
  'แม่และเด็ก',
  'อื่นๆ',
];

export const COMMON_UNITS = [
  'กรัม',
  'กก.',
  'มล.',
  'ลิตร',
  'ซอง',
  'แคปซูล',
  'เม็ด',
  'ชิ้น',
  'ขวด',
  'กล่อง',
  'แผ่น',
  'แพ็ค',
];
