/**
 * Browser-side Competitor Product Extractor (for static hosts like GitHub Pages)
 * Mirrors server/extractor.mjs so Raw Text, Bookmarklet 1-Click, URL Slug Parsing,
 * and Gemini/OpenAI Multimodal Vision work 100% client-side with zero backend!
 */
import type {
  AppSettings,
  ExtractionResponse,
  Platform,
  ProductSpecification,
} from '../types/product';

export function detectPlatform(url = '', text = ''): Platform | 'unknown' {
  const combined = `${url} ${text}`.toLowerCase();
  if (/shopee\.|shp\.ee|s\.shopee|shopee mall|ช้อปปี้/.test(combined)) return 'shopee';
  if (/tiktok\.com|shop\.tiktok|vt\.tiktok|vm\.tiktok|tiktok shop|ติ๊กต็อก/.test(combined))
    return 'tiktok';
  return 'unknown';
}

export function normalizeUrl(raw = ''): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
  if (match) return match[0];
  const domainMatch = trimmed.match(
    /(?:www\.|shopee\.|shp\.ee|s\.shopee|shop\.tiktok|vt\.tiktok|vm\.tiktok|tiktok\.com)[^\s"'<>]*/i
  );
  if (domainMatch) return `https://${domainMatch[0]}`;
  return '';
}

function extractSlugInfoFromUrl(url: string): {
  productName?: string;
  shopName?: string;
} {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    const pathname = decodeURIComponent(u.pathname || '');
    if (host.includes('shopee')) {
      const iMatch = pathname.match(/^\/(.+?)-i\.(\d+)\.(\d+)/);
      if (iMatch) {
        return {
          productName: iMatch[1].replace(/-/g, ' ').replace(/\s+/g, ' ').trim(),
        };
      }
    }
    if (host.includes('tiktok')) {
      const pdpMatch = pathname.match(/\/pdp\/([^/]+)\/(\d+)/);
      if (pdpMatch) {
        return { productName: pdpMatch[1].replace(/-/g, ' ').trim() };
      }
      const handleMatch = pathname.match(/\/@([^/]+)/);
      if (handleMatch) return { shopName: handleMatch[1] };
    }
  } catch {
    // ignore
  }
  return {};
}

function normalizeUnit(u = ''): string {
  const lower = u.toLowerCase().trim();
  const map: Record<string, string> = {
    kg: 'กก.',
    'กิโลกรัม': 'กก.',
    'กก.': 'กก.',
    g: 'กรัม',
    gm: 'กรัม',
    'ก.': 'กรัม',
    'กรัม': 'กรัม',
    mg: 'มก.',
    'มก.': 'มก.',
    'มิลลิกรัม': 'มก.',
    ml: 'มล.',
    'มล.': 'มล.',
    'มิลลิลิตร': 'มล.',
    l: 'ลิตร',
    'ล.': 'ลิตร',
    'ลิตร': 'ลิตร',
    oz: 'ออนซ์',
    'ออนซ์': 'ออนซ์',
    sachet: 'ซอง',
    sachets: 'ซอง',
    'ซอง': 'ซอง',
    'ซองเล็ก': 'ซอง',
    cap: 'แคปซูล',
    caps: 'แคปซูล',
    capsule: 'แคปซูล',
    capsules: 'แคปซูล',
    'แคปซูล': 'แคปซูล',
    tablet: 'เม็ด',
    tablets: 'เม็ด',
    'เม็ด': 'เม็ด',
    pc: 'ชิ้น',
    pcs: 'ชิ้น',
    piece: 'ชิ้น',
    pieces: 'ชิ้น',
    'ชิ้น': 'ชิ้น',
    bottle: 'ขวด',
    bottles: 'ขวด',
    'ขวด': 'ขวด',
    box: 'กล่อง',
    boxes: 'กล่อง',
    'กล่อง': 'กล่อง',
    pack: 'แพ็ค',
    packs: 'แพ็ค',
    sheet: 'แผ่น',
    sheets: 'แผ่น',
    'แผ่น': 'แผ่น',
  };
  return map[lower] || u.trim();
}

function parseSizeAndUnit(text = ''): {
  sizeText: string;
  sizeQuantity: number | null;
  sizeUnit: string;
} {
  if (!text) return { sizeText: '', sizeQuantity: null, sizeUnit: '' };

  // Strip sold counts, stock/inventory counts, and minimum-purchase clauses so they are never mistaken for pack size
  const sanitized = text
    .replace(/[๐-๙]/g, (d) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)))
    .replace(/(?:ขายแล้ว|ขายไป|จำหน่ายแล้ว|sold)\s*[:：]?\s*\d+(?:[.,]\d+)?\s*(?:หมื่น|พัน|แสน|ล้าน|k|m)?\s*(?:ชิ้น|คู่|ชุด|อัน|ขวด|กล่อง|ซอง|pcs?)?/gi, ' ')
    .replace(/\d+(?:[.,]\d+)?\s*(?:หมื่น|พัน|แสน|ล้าน|k|m)?\s*(?:ชิ้นที่ขายแล้ว|ขายแล้ว|sold)/gi, ' ')
    .replace(/(?:มีสินค้าทั้งหมด|สินค้าคงเหลือ|คงเหลือ|คลัง|สต็อก|สต๊อก|in stock|available|pieces available)\s*[:：]?\s*\d+(?:,\d{3})*\s*(?:ชิ้น|คู่|ชุด|อัน|ขวด|กล่อง|ซอง|pcs?)?/gi, ' ')
    .replace(/(?:ซื้อขั้นต่ำ|ขั้นต่ำ|จำกัดไม่เกิน|จำกัด)\s*\d+\s*(?:ชิ้น|คู่|ชุด|อัน|ขวด|กล่อง|ซอง)/gi, ' ');

  const normalized = sanitized
    .split(/\r?\n/)
    .filter(
      (line) =>
        !/^\s*(?:จำนวน|คลัง|สต็อก|มีสินค้าทั้งหมด|ขายแล้ว|รีวิว|คะแนน)\b/i.test(line)
    )
    .join('\n');

  const multiSachetMatch = normalized.match(
    /(\d+(?:\.\d+)?)\s*(ซอง|แคปซูล|เม็ด|ชิ้น|ขวด|กล่อง|กระป๋อง|ถุง|แผ่น|แท่ง|หลอด|ซองเล็ก|sachets?|caps?(?:ules?)?|pcs?|pieces?|bottles?|packs?)\s*(?:x|\*|×)\s*(\d+(?:\.\d+)?)\s*(กรัม|ก\.|g|gm|มล\.|ml|มิลลิลิตร)/i
  );
  if (multiSachetMatch) {
    const count = parseFloat(multiSachetMatch[1]);
    const unit = normalizeUnit(multiSachetMatch[2]);
    const eachVal = multiSachetMatch[3];
    const eachUnit = normalizeUnit(multiSachetMatch[4]);
    return {
      sizeText: `${count} ${unit} (${eachVal} ${eachUnit}/ชิ้น)`,
      sizeQuantity: count,
      sizeUnit: unit,
    };
  }

  const unitRegex =
    /(\d+(?:,\d{3})*(?:\.\d+)?)\s*(กิโลกรัม|กก\.|kg|กรัม|ก\.|gm|g\b|มิลลิกรัม|มก\.|mg|ลิตร|ล\.|l\b|มิลลิลิตร|มล\.|ml|ออนซ์|oz|ซอง|แคปซูล|เม็ด|ชิ้น|ขวด|กล่อง|กระปุก|กระป๋อง|ถุง|แผ่น|แท่ง|หลอด|คู่|ชุด|ใบ|อัน|sachets?|capsules?|caps?|tablets?|pcs?|pieces?|bottles?|boxes?|packs?|sheets?)/i;
  const match = normalized.match(unitRegex);
  if (match) {
    const rawNum = parseFloat(match[1].replace(/,/g, ''));
    const unit = normalizeUnit(match[2]);
    if (!Number.isNaN(rawNum) && rawNum > 0) {
      return { sizeText: `${rawNum} ${unit}`, sizeQuantity: rawNum, sizeUnit: unit };
    }
  }

  const packMatch = normalized.match(/(?:แพ็ค|แพค|เซ็ต|เซต|set|pack)\s*(\d+)/i);
  if (packMatch) {
    const count = parseInt(packMatch[1], 10);
    if (count > 0) {
      return { sizeText: `แพ็ค ${count} ชิ้น`, sizeQuantity: count, sizeUnit: 'ชิ้น' };
    }
  }

  return { sizeText: '', sizeQuantity: null, sizeUnit: '' };
}

function parseThaiSoldCount(text = ''): number | null {
  if (!text) return null;
  const patterns = [
    /(?:ขายแล้ว|ขายไป|ขายได้|จำหน่ายแล้ว|จำหน่ายไป|ยอดขาย|sold)\s*[:：]?\s*(\d+(?:[.,]\d+)?)\s*(หมื่น|พัน|แสน|ล้าน|k|m|พันชิ้น|ชิ้น)?/i,
    /(\d+(?:[.,]\d+)?)\s*(หมื่น|พัน|แสน|ล้าน|k|m)?\s*(?:ชิ้นที่ขายแล้ว|ขายแล้ว|จำหน่ายไป|sold)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      let numStr = m[1];
      const suffix = (m[2] || '').toLowerCase();
      if (/^\d{1,3}(,\d{3})+$/.test(numStr)) numStr = numStr.replace(/,/g, '');
      else numStr = numStr.replace(',', '.');
      let val = parseFloat(numStr);
      if (Number.isNaN(val)) continue;
      if (suffix.startsWith('พัน') || suffix === 'k') val *= 1000;
      else if (suffix === 'หมื่น') val *= 10000;
      else if (suffix === 'แสน') val *= 100000;
      else if (suffix === 'ล้าน' || suffix === 'm') val *= 1000000;
      return Math.round(val);
    }
  }
  return null;
}

function parseRating(text = ''): number | null {
  if (!text) return null;
  const patterns = [
    /(?:คะแนน|rating|รีวิว|ดาว|★|⭐)\s*[:：]?\s*([0-5](?:\.\d{1,2})?)(?:\s*\/\s*5)?/i,
    /([0-5]\.\d)\s*(?:\/\s*5|ดาว|★|⭐|คะแนน)/i,
    /([0-5]\.\d)\s*\(\s*[\d.,]+\s*(?:k|m|พัน|หมื่น)?\s*\)/i,
    /^([3-5]\.\d)\s*$/m,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const val = parseFloat(m[1]);
      if (!Number.isNaN(val) && val >= 0 && val <= 5) return Number(val.toFixed(1));
    }
  }
  return null;
}

function normalizeSplitPrices(text = ''): string {
  return text
    .replace(/([฿])[ \t]*\n+[ \t]*(\d{1,3}(?:,\d{3})*|\d+)(?:[ \t]*\n*[ \t]*(\.\d{1,2}))?/g, '$1$2$3')
    .replace(/(฿\d{1,3}(?:,\d{3})*|฿\d+)[ \t]*\n+[ \t]*(\.\d{1,2})/g, '$1$2');
}

function parsePricesFromText(text = ''): {
  normalPrice: number | null;
  promoPrice: number | null;
} {
  const normalizedText = normalizeSplitPrices(text);

  const normalMatch = normalizedText.match(
    /(?:ราคาปกติ|ราคาเต็ม|จากปกติ|ปกติ)\s*[:：]?\s*฿?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+)/i
  );
  const promoMatch = normalizedText.match(
    /(?:ราคาโปร(?:โมชั่น)?|ราคาพิเศษ|ลดเหลือ|เหลือเพียง)\s*[:：]?\s*฿?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+)/i
  );
  if (normalMatch && promoMatch) {
    return {
      normalPrice: parseFloat(normalMatch[1].replace(/,/g, '')),
      promoPrice: parseFloat(promoMatch[1].replace(/,/g, '')),
    };
  }

  const couponOrShippingLine =
    /(โค้ด|คูปอง|ส่วนลดของร้าน|ส่วนลดร้านค้า|ลดเพิ่ม|ลดทันที|ค่าจัดส่ง|ค่าส่ง|ขั้นต่ำ|รับเงินคืน|cashback|ผ่อน|voucher|coupon|shipping)/i;

  const prices: number[] = [];
  const regex =
    /(?:฿|THB)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)|(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(?:บาท|฿)/gi;

  for (const line of normalizedText.split(/\r?\n/)) {
    if (couponOrShippingLine.test(line)) continue;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(line)) !== null) {
      const raw = (m[1] || m[2] || '').replace(/,/g, '');
      const val = parseFloat(raw);
      if (!Number.isNaN(val) && val > 0 && val < 1000000) prices.push(val);
    }
  }

  const unique = [...new Set(prices)];
  if (unique.length === 0) return { normalPrice: null, promoPrice: null };
  if (unique.length === 1) return { normalPrice: unique[0], promoPrice: unique[0] };

  const firstTwo = unique.slice(0, 2);
  return { normalPrice: Math.max(...firstTwo), promoPrice: Math.min(...firstTwo) };
}

function parsePromoDetails(text = ''): string {
  const details: string[] = [];
  const promoKeywords: { re: RegExp; label?: string; matchText?: boolean }[] = [
    { re: /ส่งฟรี|free\s*shipping/i, label: 'ส่งฟรี' },
    { re: /flash\s*sale|แฟลชเซล/i, label: 'Flash Sale' },
    { re: /ซื้อ\s*\d+\s*แถม\s*\d+|buy\s*\d+\s*get\s*\d+/i, matchText: true },
    { re: /โค้ดส่วนลด[^\n,]{0,28}|คูปอง[^\n,]{0,28}/i, matchText: true },
    { re: /ลดเพิ่ม\s*\d+%?|รับเงินคืน\s*\d+%?/i, matchText: true },
    { re: /ผ่อน\s*0%/i, label: 'ผ่อน 0%' },
    { re: /เก็บเงินปลายทาง|cod/i, label: 'เก็บเงินปลายทาง' },
    { re: /ของแท้\s*100%|mall/i, label: 'Mall / ของแท้' },
  ];
  for (const item of promoKeywords) {
    const m = text.match(item.re);
    if (m) {
      const label = item.matchText ? m[0].trim() : item.label || '';
      if (label && !details.includes(label)) details.push(label);
    }
  }
  return details.slice(0, 4).join(' • ');
}

function parseDiscountPercent(
  text = '',
  normalPrice: number | null = null,
  promoPrice: number | null = null
): number {
  const m =
    text.match(/(?:ลด(?:ราคา)?\s*|-)\s*(\d{1,2})\s*%/i) ||
    text.match(/(\d{1,2})\s*%\s*(?:ส่วนลด|ลด|off)/i);
  if (m) {
    const val = parseInt(m[1], 10);
    if (val > 0 && val < 100) return val;
  }
  if (normalPrice && promoPrice && normalPrice > promoPrice) {
    return Math.round(((normalPrice - promoPrice) / normalPrice) * 100);
  }
  return 0;
}

function parseShopName(text = '', platform: Platform = 'shopee'): string {
  if (platform === 'tiktok') {
    const ttPatterns = [
      /(?:^|\n)[ \t]*(?:ขายโดย|จัดจำหน่ายโดย|Sold by)[ \t]*[:：]?[ \t]+([^\n|•]{2,60})/i,
      /(?:ร้านค้า|ชื่อร้าน|Shop|Store)[ \t]*[:：][ \t]*([^\n|•]{2,60})/i,
    ];
    for (const re of ttPatterns) {
      const m = text.match(re);
      if (m) return m[1].trim().replace(/\s+/g, ' ');
    }
  }

  const explicitPatterns = [
    /(?:ขายโดย|จัดจำหน่ายโดย|Sold by)[ \t]*[:：]?[ \t]+([^\n|•]{2,60})/i,
    /(?:ร้านค้า|ชื่อร้าน|ร้าน|Shop|Store)[ \t]*[:：][ \t]*([^\n|•]{2,60})/i,
    /^([A-Za-z0-9ก-๙ ._&-]{2,45}(?:Official Store|Official Shop|Official|Mall))$/im,
  ];
  for (const re of explicitPatterns) {
    const m = text.match(re);
    if (m) return m[1].trim().replace(/\s+/g, ' ');
  }

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const anchorIdx = lines.findIndex((l) =>
    /^(แชทเลย|ดูร้านค้า|เยี่ยมชมร้านค้า|เข้าชมร้านค้า|visit store|chat now|ออนไลน์เมื่อ|active\s+\d)/i.test(
      l
    )
  );
  if (anchorIdx > 0) {
    for (let offset = 1; offset <= 3 && anchorIdx - offset >= 0; offset++) {
      const candidate = lines[anchorIdx - offset];
      if (
        candidate.length >= 2 &&
        candidate.length <= 60 &&
        !/^(ออนไลน์เมื่อ|active|ติดตาม|ผู้ติดตาม|คะแนน|สินค้า|ตอบกลับ|chat|mall|ร้านแนะนำ|preferred|แชร์|รายการโปรด|฿|\d)/i.test(
          candidate
        )
      ) {
        return candidate;
      }
    }
  }
  return '';
}

function cleanProductTitle(title = ''): string {
  return String(title || '')
    .replace(/^(?:TopChoice|Mall|ร้านแนะนำ|Preferred\+?)\s+/i, '')
    .replace(/\s*[|\-–]\s*(Shopee Thailand|Shopee|TikTok Shop|TikTok).*$/i, '')
    .trim()
    .slice(0, 260);
}

function pickProductName(text = ''): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const noiseRegex =
    /^(หน้าหลัก|shop|shopee|shopee thailand|tiktok|tiktok shop|seller centre|เริ่มต้นขายสินค้า|ดาวน์โหลด|ติดตามเราบน|การแจ้งเตือน|ช่วยเหลือ|ไทย|ภาษาไทย|แชร์|แชร์:|รายการโปรด|ชื่นชอบ|เพิ่มลงรถเข็น|เพิ่มไปยังรถเข็น|ซื้อสินค้า|ซื้อเลย|จัดส่ง|การจัดส่ง|จัดส่งฟรี|ส่งฟรี|คะแนน|รีวิว|ratings|ขายแล้ว|จำหน่ายไป|฿[\d,.]+|\d+\.\d|ร้านค้า|ติดตาม|แชทเลย|ดูร้านค้า|โค้ดส่วนลด|โค้ดส่วนลดของร้านค้า|การันตี|การันตีโดย shopee|ตัวเลือกสินค้า|จำนวน|จำนวน:|แจ้งลบสินค้านี้|การส่งคืนสินค้า|ขายส่ง|ค้นหา|topchoice|ไม่มีสินค้าในสต็อก)$/i;
  for (const line of lines) {
    if (line.length < 6) continue;
    if (/^https?:\/\//i.test(line)) continue;
    if (noiseRegex.test(line)) continue;
    if (/^[฿\d,.\s%-]+$/.test(line)) continue;
    if (/^(?:ขายโดย|จัดจำหน่ายโดย|ร้านค้า|ชื่อร้าน|ราคาปกติ|ราคาโปร|ออนไลน์เมื่อ|active\s|TikTok Shop\s*>|Shopee\s*>)/i.test(line)) continue;
    return cleanProductTitle(line);
  }
  return cleanProductTitle(lines[0] || '');
}

function sanitizeSpecifications(list: unknown): ProductSpecification[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: ProductSpecification[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as { label?: unknown; value?: unknown };
    const label = String(obj.label || '').trim().replace(/[:：]+$/, '');
    const value = String(obj.value || '').trim();
    if (!label || !value) continue;
    const key = `${label}::${value}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ label: label.slice(0, 80), value: value.slice(0, 300) });
    if (out.length >= 30) break;
  }
  return out;
}

function parseProductSpecifications(
  text = '',
  platform: Platform = 'shopee'
): ProductSpecification[] {
  if (!text) return [];
  const specs: ProductSpecification[] = [];

  if (platform === 'tiktok') {
    const variantMatch = text.match(/(?:^|\n)[ \t]*ข้อมูลจำเพาะ[ \t]*[:：][ \t]+([^\n]{2,140})/i);
    if (variantMatch) {
      specs.push({ label: 'ตัวเลือกสินค้า', value: variantMatch[1].trim() });
    }
    const ttCrumb = text.match(/(?:^|\n)[ \t]*(TikTok Shop[ \t]*>[ \t]*[^\n]{4,180})/i);
    if (ttCrumb) {
      const parts = ttCrumb[1].split('>').map((s) => s.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const catPath = parts.length > 3 ? parts.slice(0, -1).join(' > ') : parts.join(' > ');
        specs.push({ label: 'หมวดหมู่', value: catPath });
      }
    }
  }

  const startRe =
    /(?:^|\n)[ \t]*(?:ข้อมูลจำเพาะของสินค้า|ข้อมูลจำเพาะ|รายละเอียดจำเพาะ|Product Specifications|Specifications)[ \t]*\n/i;
  const startMatch = text.match(startRe);
  if (!startMatch || startMatch.index === undefined) return sanitizeSpecifications(specs);

  let body = text.slice(startMatch.index + startMatch[0].length);
  const stopRe =
    /\n[ \t]*(?:รายละเอียดสินค้า|คำอธิบายสินค้า|เกี่ยวกับสินค้านี้|Product Description|About this product|คะแนนของสินค้า|การให้คะแนนสินค้า|รีวิวจากลูกค้า|Product Ratings)(?:[ \t]*\n|$)/i;
  const stopMatch = body.match(stopRe);
  if (stopMatch && stopMatch.index !== undefined) body = body.slice(0, stopMatch.index);

  const lines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const nextKnownLabelRe =
    /^(?:คลัง|สต็อก|สต๊อก|ยี่ห้อ|แบรนด์|สินค้า|จำนวนสินค้า|น้ำหนัก|น้ำหนักสุทธิ|ปริมาณ|ขนาดบรรจุ|อายุการเก็บรักษา|วันหมดอายุ|ระยะเวลาการรับประกัน|ประเภทการประกัน|การรับประกัน|ส่งจาก|จัดส่งจาก|ประเทศต้นกำเนิด|ประเทศผู้ผลิต|แหล่งกำเนิด|เลขที่ใบจดแจ้ง|เลขที่ อย\.|รุ่น|วัสดุ|สี|Stock|Brand|Ships From|Warranty|Quantity|Product Origin)$/i;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const inlineMatch = line.match(/^([^:\t：]{2,45})(?:\t|[ \t]*[:：][ \t]+)(.+)$/);
    if (inlineMatch) {
      specs.push({ label: inlineMatch[1].trim(), value: inlineMatch[2].trim() });
      i += 1;
      continue;
    }
    if (/^(หมวดหมู่|Category)$/i.test(line)) {
      const crumbs: string[] = [];
      let j = i + 1;
      while (j < lines.length && j - i <= 8) {
        const seg = lines[j];
        if (nextKnownLabelRe.test(seg) && crumbs.length > 0) break;
        if (seg === '>' || seg === '›') {
          j += 1;
          continue;
        }
        crumbs.push(seg.replace(/^[>›\s]+|[>›\s]+$/g, ''));
        j += 1;
        if (seg.includes('>')) break;
      }
      if (crumbs.length > 0) {
        specs.push({ label: line, value: crumbs.join(' > ').replace(/\s*>\s*/g, ' > ') });
      }
      i = j;
      continue;
    }
    if (i + 1 < lines.length) {
      specs.push({ label: line, value: lines[i + 1] });
      i += 2;
    } else {
      i += 1;
    }
  }
  return sanitizeSpecifications(specs);
}

function parseProductDescription(text = ''): string {
  if (!text) return '';
  const startRe =
    /(?:^|\n)[ \t]*(?:รายละเอียดสินค้า|คำอธิบายสินค้า|เกี่ยวกับสินค้านี้|Product Description|About this product)[ \t]*[:：]?[ \t]*\n/i;
  const startMatch = text.match(startRe);
  if (!startMatch || startMatch.index === undefined) return '';

  let body = text.slice(startMatch.index + startMatch[0].length);
  const stopRe =
    /\n[ \t]*(?:คะแนนของสินค้า|การให้คะแนนสินค้า|รีวิวจากลูกค้า|รีวิวสินค้า|สินค้าจากร้านเดียวกัน|คุณอาจชอบสิ่งนี้|สินค้าที่คุณอาจสนใจ|สินค้าที่คล้ายกัน|Product Ratings|Customer Reviews|From The Same Shop|You May Also Like|Similar Products)(?:[ \t]*\n|$)/i;
  const stopMatch = body.match(stopRe);
  if (stopMatch && stopMatch.index !== undefined) body = body.slice(0, stopMatch.index);
  return body.trim().slice(0, 3500);
}

function computePricePerUnit(
  promoPrice: number | null,
  normalPrice: number | null,
  sizeQuantity: number | null
): number | null {
  const effective = promoPrice && promoPrice > 0 ? promoPrice : normalPrice;
  if (!effective || !sizeQuantity || sizeQuantity <= 0) return null;
  return Number((effective / sizeQuantity).toFixed(2));
}

const AI_EXTRACTION_PROMPT = `คุณคือผู้เชี่ยวชาญด้านการแกะข้อมูลสินค้า E-commerce (Shopee และ TikTok Shop ประเทศไทย)
จงวิเคราะห์ข้อมูลที่ให้มาและส่งกลับเป็น JSON object เท่านั้น ห้ามมีข้อความอื่นนอกเหนือจาก JSON
{
  "productName": "ชื่อสินค้าแบบเต็ม (string)",
  "platform": "shopee หรือ tiktok",
  "normalPrice": number | null,
  "promoPrice": number | null,
  "discountPercent": number | null,
  "promoDetails": "สรุปโปรโมชั่นสั้นๆ เช่น ส่งฟรี • Flash Sale",
  "sizeText": "ขนาดบรรจุ เช่น 500 กรัม, 10 ซอง",
  "sizeQuantity": number | null,
  "sizeUnit": "หน่วย เช่น กรัม, มล., ซอง, ชิ้น",
  "rating": number | null,
  "soldCount": number | null,
  "shopName": "ชื่อร้านค้า",
  "specifications": [{ "label": "หัวข้อ", "value": "ค่า" }],
  "description": "รายละเอียดสินค้า",
  "suggestedCategory": "หมวดหมู่ภาษาไทยสั้นๆ"
}`;

async function callClientAI(params: {
  settings: AppSettings;
  text?: string;
  imageBase64?: string;
  mimeType?: string;
}) {
  const apiKey = params.settings.aiApiKey.trim();
  if (!apiKey) return null;
  const provider =
    params.settings.aiProvider || (apiKey.startsWith('sk-') ? 'openai' : 'gemini');
  const model =
    params.settings.aiModel.trim() ||
    (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash');

  let raw: Record<string, unknown> | null = null;

  if (provider === 'openai') {
    const userContent: unknown[] = [];
    if (params.text) userContent.push({ type: 'text', text: params.text });
    if (params.imageBase64) {
      const pure = params.imageBase64.includes(',')
        ? params.imageBase64.split(',')[1]
        : params.imageBase64;
      userContent.push({
        type: 'image_url',
        image_url: { url: `data:${params.mimeType || 'image/png'};base64,${pure}` },
      });
    }
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: AI_EXTRACTION_PROMPT },
          { role: 'user', content: userContent },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI API (${res.status})`);
    const json = await res.json();
    raw = JSON.parse(json?.choices?.[0]?.message?.content || '{}');
  } else {
    const parts: unknown[] = [{ text: AI_EXTRACTION_PROMPT }];
    if (params.text) parts.push({ text: `\n--- ข้อมูลสินค้า ---\n${params.text}` });
    if (params.imageBase64) {
      const pure = params.imageBase64.includes(',')
        ? params.imageBase64.split(',')[1]
        : params.imageBase64;
      parts.push({
        inline_data: { mime_type: params.mimeType || 'image/png', data: pure },
      });
    }
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini API (${res.status})`);
    const json = await res.json();
    const contentText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const cleaned = contentText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    raw = JSON.parse(cleaned);
  }

  if (!raw) return null;
  const toNum = (v: unknown) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(String(v).replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  };
  const normalPrice = toNum(raw.normalPrice);
  const promoPrice = toNum(raw.promoPrice);
  const sizeQuantity = toNum(raw.sizeQuantity);
  const rating = toNum(raw.rating);
  const soldCount = toNum(raw.soldCount);
  let discountPercent = toNum(raw.discountPercent);
  if ((!discountPercent || discountPercent === 0) && normalPrice && promoPrice && normalPrice > promoPrice) {
    discountPercent = Math.round(((normalPrice - promoPrice) / normalPrice) * 100);
  }

  return {
    provider,
    data: {
      productName: String(raw.productName || '').trim(),
      platform: (raw.platform === 'tiktok' ? 'tiktok' : 'shopee') as Platform,
      normalPrice,
      promoPrice,
      discountPercent: discountPercent ?? 0,
      promoDetails: String(raw.promoDetails || '').trim(),
      sizeText: String(raw.sizeText || '').trim(),
      sizeQuantity,
      sizeUnit: String(raw.sizeUnit || '').trim(),
      pricePerUnit: computePricePerUnit(promoPrice, normalPrice, sizeQuantity),
      rating: rating !== null ? Math.min(5, Math.max(0, Number(rating.toFixed(1)))) : null,
      soldCount: soldCount !== null ? Math.max(0, Math.round(soldCount)) : null,
      shopName: String(raw.shopName || '').trim(),
      specifications: sanitizeSpecifications(raw.specifications),
      description: String(raw.description || '').trim(),
      category: String(raw.suggestedCategory || '').trim(),
    },
  };
}

export function clientExtractUrl(rawUrl: string): ExtractionResponse {
  const url = normalizeUrl(rawUrl);
  if (!url) {
    return {
      status: 'error',
      source: 'url',
      message: 'กรุณาระบุ URL ที่ถูกต้อง (เริ่มต้นด้วย https://)',
      data: null,
    };
  }
  const detected = detectPlatform(url);
  const platform: Platform = detected === 'unknown' ? 'shopee' : detected;
  const slug = extractSlugInfoFromUrl(url);
  const size = parseSizeAndUnit(slug.productName || '');

  return {
    status: 'blocked',
    source: 'url',
    suggestFallback: true,
    message: `${
      platform === 'tiktok' ? 'TikTok Shop' : 'Shopee'
    } บล็อกการดึงข้อมูลจากลิงก์โดยตรง${
      slug.productName ? ' — ระบบแกะชื่อสินค้าจากลิงก์ไว้ให้เบื้องต้นแล้ว' : ''
    } แนะนำให้ใช้ปุ่มดึง 1 คลิก (Bookmarklet) หรือ Smart Fallback ด้านล่างเพื่อดึงข้อมูลครบทุกฟิลด์`,
    data: {
      productName: slug.productName || '',
      platform,
      productUrl: url,
      normalPrice: null,
      promoPrice: null,
      discountPercent: 0,
      promoDetails: '',
      sizeText: size.sizeText,
      sizeQuantity: size.sizeQuantity,
      sizeUnit: size.sizeUnit,
      pricePerUnit: null,
      rating: null,
      soldCount: null,
      shopName: slug.shopName || '',
      specifications: [],
      description: '',
    },
  };
}

export async function clientExtractText(params: {
  text: string;
  url?: string;
  platformHint?: Platform | null;
  titleHint?: string;
  descriptionHint?: string;
  specificationsHint?: ProductSpecification[] | null;
  specsTextHint?: string;
  imageUrl?: string;
  imagesHint?: string[] | null;
  ldHint?: Record<string, unknown> | null;
  fromBookmarklet?: boolean;
  settings: AppSettings;
}): Promise<ExtractionResponse> {
  const cleaned = (params.text || '').trim();
  const cleanTitleHint = cleanProductTitle(params.titleHint);

  const combined = cleanTitleHint ? `${cleanTitleHint}\n${cleaned}` : cleaned;
  const url = normalizeUrl(params.url || cleaned);
  const detected: Platform =
    params.platformHint ||
    (detectPlatform(url, combined) === 'unknown'
      ? 'shopee'
      : (detectPlatform(url, combined) as Platform));

  const productName =
    cleanTitleHint.length >= 6 ? cleanTitleHint : pickProductName(combined);
  const { normalPrice, promoPrice } = parsePricesFromText(combined);
  const discountPercent = parseDiscountPercent(combined, normalPrice, promoPrice);
  const promoDetails = parsePromoDetails(combined);
  const ttVariantSize =
    detected === 'tiktok'
      ? parseSizeAndUnit(
          combined.match(/(?:^|\n)[ \t]*ข้อมูลจำเพาะ[ \t]*[:：][ \t]+([^\n]+)/i)?.[1] || ''
        )
      : { sizeText: '', sizeQuantity: null, sizeUnit: '' };
  const titleSize = parseSizeAndUnit(productName);
  const { sizeText, sizeQuantity, sizeUnit } =
    ttVariantSize.sizeQuantity !== null
      ? ttVariantSize
      : titleSize.sizeQuantity !== null
        ? titleSize
        : parseSizeAndUnit(combined);
  const rating = parseRating(combined);
  const soldCount = parseThaiSoldCount(combined);
  const shopName = parseShopName(combined, detected);

  let specifications = sanitizeSpecifications(params.specificationsHint);
  if (specifications.length === 0 && params.specsTextHint) {
    specifications = parseProductSpecifications(
      `ข้อมูลจำเพาะของสินค้า\n${params.specsTextHint}`,
      detected
    );
  }
  const inlineSpecs = parseProductSpecifications(combined, detected);
  if (specifications.length === 0) {
    specifications = inlineSpecs;
  } else if (inlineSpecs.length > 0) {
    specifications = sanitizeSpecifications([...inlineSpecs, ...specifications]);
  }

  let description = String(params.descriptionHint || '').trim();
  if (!description) description = parseProductDescription(combined);
  if (!description && typeof params.ldHint?.description === 'string') {
    description = params.ldHint.description.trim();
  }

  const images = Array.isArray(params.imagesHint)
    ? params.imagesHint.filter((s) => typeof s === 'string' && /^https?:\/\//i.test(s)).slice(0, 6)
    : [];
  const primaryImage =
    params.imageUrl ||
    images[0] ||
    (typeof params.ldHint?.image === 'string' ? params.ldHint.image : '');
  const finalImages =
    images.length > 0 ? images : primaryImage ? [primaryImage] : [];

  let finalData = {
    productName,
    platform: detected,
    productUrl: url,
    normalPrice,
    promoPrice,
    discountPercent,
    promoDetails,
    sizeText,
    sizeQuantity,
    sizeUnit,
    pricePerUnit: computePricePerUnit(promoPrice, normalPrice, sizeQuantity),
    rating,
    soldCount,
    shopName,
    specifications,
    description,
    category: '',
    imageUrl: primaryImage,
    images: finalImages,
  };

  let usedAI = false;
  if (params.settings.aiApiKey.trim()) {
    try {
      const aiRes = await callClientAI({
        settings: params.settings,
        text: `${url ? `URL: ${url}\n` : ''}${cleanTitleHint ? `Title: ${cleanTitleHint}\n` : ''}${cleaned}`,
      });
      if (aiRes?.data) {
        usedAI = true;
        finalData = {
          ...finalData,
          ...Object.fromEntries(
            Object.entries(aiRes.data).filter(([, v]) => v !== null && v !== '')
          ),
          specifications:
            finalData.specifications.length >= aiRes.data.specifications.length
              ? finalData.specifications
              : aiRes.data.specifications,
          description:
            finalData.description.length > aiRes.data.description.length
              ? finalData.description
              : aiRes.data.description || finalData.description,
          productUrl: url,
          imageUrl: params.imageUrl || finalData.imageUrl,
        };
        finalData.pricePerUnit = computePricePerUnit(
          finalData.promoPrice,
          finalData.normalPrice,
          finalData.sizeQuantity
        );
      }
    } catch {
      // Fall back cleanly to Smart Parser result
    }
  }

  const source = params.fromBookmarklet
    ? 'bookmarklet'
    : usedAI
      ? 'text-ai'
      : 'text-parser';

  return {
    status: 'success',
    source,
    message: params.fromBookmarklet
      ? `ดึงข้อมูลจากหน้า ${finalData.platform === 'tiktok' ? 'TikTok Shop' : 'Shopee'} ผ่าน Bookmarklet สำเร็จ กรุณาตรวจสอบก่อนบันทึก`
      : usedAI
        ? 'แกะข้อมูลจากข้อความดิบด้วย AI เรียบร้อยแล้ว กรุณาตรวจสอบก่อนบันทึก'
        : 'แกะข้อมูลจากข้อความดิบด้วย Smart Parser เรียบร้อยแล้ว กรุณาตรวจสอบก่อนบันทึก',
    data: finalData,
  };
}

export async function clientExtractImage(params: {
  imageBase64: string;
  mimeType: string;
  url?: string;
  platformHint?: Platform | null;
  settings: AppSettings;
}): Promise<ExtractionResponse> {
  const url = normalizeUrl(params.url || '');
  const detected =
    params.platformHint ||
    (detectPlatform(url) === 'unknown' ? 'shopee' : (detectPlatform(url) as Platform));

  if (!params.settings.aiApiKey.trim()) {
    return {
      status: 'needs_ai_key',
      source: 'image',
      message:
        'ยังไม่ได้ตั้งค่า AI API Key (Gemini หรือ OpenAI) สำหรับอ่านรูปแคปหน้าจออัตโนมัติ — คุณสามารถตั้งค่า Gemini API Key ในปุ่ม "ตั้งค่า" ด้านบน หรือกด "เปิดฟอร์มพร้อมดูรูปประกอบ" เพื่อกรอกข้อมูลจากรูปภาพได้ทันที',
      data: {
        productName: extractSlugInfoFromUrl(url).productName || '',
        platform: detected,
        productUrl: url,
        normalPrice: null,
        promoPrice: null,
        discountPercent: 0,
        promoDetails: '',
        sizeText: '',
        sizeQuantity: null,
        sizeUnit: '',
        pricePerUnit: null,
        rating: null,
        soldCount: null,
        shopName: '',
        specifications: [],
        description: '',
      },
    };
  }

  try {
    const aiRes = await callClientAI({
      settings: params.settings,
      text: url ? `ลิงก์สินค้าอ้างอิง: ${url}` : '',
      imageBase64: params.imageBase64,
      mimeType: params.mimeType,
    });
    return {
      status: 'success',
      source: 'image-ai',
      message: `แกะข้อมูลจากรูปภาพด้วย AI (${aiRes?.provider?.toUpperCase()}) เรียบร้อยแล้ว กรุณาตรวจสอบก่อนบันทึก`,
      data: {
        ...(aiRes?.data || {}),
        productUrl: url,
        platform: params.platformHint || aiRes?.data?.platform || detected,
      },
    };
  } catch (err) {
    return {
      status: 'error',
      source: 'image',
      message: `ไม่สามารถอ่านรูปภาพด้วย AI ได้ (${err instanceof Error ? err.message : 'Error'}) — คุณยังสามารถเปิดฟอร์มพร้อมดูรูปประกอบเพื่อกรอกข้อมูลได้`,
      data: {
        productName: extractSlugInfoFromUrl(url).productName || '',
        platform: detected,
        productUrl: url,
        normalPrice: null,
        promoPrice: null,
        discountPercent: 0,
        promoDetails: '',
        sizeText: '',
        sizeQuantity: null,
        sizeUnit: '',
        pricePerUnit: null,
        rating: null,
        soldCount: null,
        shopName: '',
        specifications: [],
        description: '',
      },
    };
  }
}
