/**
 * Competitor Product Extractor (Shopee & TikTok Shop)
 * Supports:
 * 1. Direct URL extraction (redirect resolution, JSON-LD, OpenGraph, URL slug fallback, bot-block detection)
 * 2. Smart Raw Text extraction (AI-powered when API key present + built-in Thai/EN heuristic parser)
 * 3. Smart Screenshot extraction (Multimodal Gemini / OpenAI Vision when API key present)
 */

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function detectPlatform(url = '', text = '') {
  const combined = `${url} ${text}`.toLowerCase();
  if (
    /shopee\.|shp\.ee|s\.shopee|shopee mall|ช้อปปี้/.test(combined)
  ) {
    return 'shopee';
  }
  if (
    /tiktok\.com|shop\.tiktok|vt\.tiktok|vm\.tiktok|tiktok shop|ติ๊กต็อก/.test(combined)
  ) {
    return 'tiktok';
  }
  return 'unknown';
}

export function normalizeUrl(raw = '') {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Extract first http(s) URL if user pasted a share message containing text + URL
  const match = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
  if (match) return match[0];
  const domainMatch = trimmed.match(
    /(?:www\.|shopee\.|shp\.ee|s\.shopee|shop\.tiktok|vt\.tiktok|vm\.tiktok|tiktok\.com)[^\s"'<>]*/i
  );
  if (domainMatch) {
    return `https://${domainMatch[0]}`;
  }
  return '';
}

export function extractSlugInfoFromUrl(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    const pathname = decodeURIComponent(u.pathname || '');

    // Shopee pattern: /<Product-Name>-i.<shopId>.<itemId>
    if (host.includes('shopee')) {
      const iMatch = pathname.match(/^\/(.+?)-i\.(\d+)\.(\d+)/);
      if (iMatch) {
        const cleanedName = iMatch[1]
          .replace(/-/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        return {
          productName: cleanedName,
          shopId: iMatch[2],
          itemId: iMatch[3],
        };
      }
      // Shopee product/<shopId>/<itemId>
      const pMatch = pathname.match(/\/product\/(\d+)\/(\d+)/);
      if (pMatch) {
        return { shopId: pMatch[1], itemId: pMatch[2] };
      }
    }

    // TikTok Shop pattern: /view/product/<id> or /@shop/product/<id> or /shop/pdp/<slug>/<id>
    if (host.includes('tiktok')) {
      const pdpMatch = pathname.match(/\/pdp\/([^/]+)\/(\d+)/);
      if (pdpMatch) {
        return {
          productName: pdpMatch[1].replace(/-/g, ' ').trim(),
          itemId: pdpMatch[2],
        };
      }
      const handleMatch = pathname.match(/\/@([^/]+)/);
      if (handleMatch) {
        return { shopName: handleMatch[1] };
      }
    }
  } catch {
    // ignore malformed URL
  }
  return {};
}

export function parseSizeAndUnit(text = '') {
  if (!text) return { sizeText: '', sizeQuantity: null, sizeUnit: '' };

  // Normalize Thai digits if any
  const normalized = text.replace(/[๐-๙]/g, (d) => String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)));

  // Pattern 1: Pack multiplier e.g. "แพ็ค 3", "x 12 ซอง", "10 ซอง x 15 กรัม"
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

  // Pattern 2: Standard quantity + unit (weight, volume, count)
  const unitRegex =
    /(\d+(?:,\d{3})*(?:\.\d+)?)\s*(กิโลกรัม|กก\.|kg|กรัม|ก\.|gm|g\b|มิลลิกรัม|มก\.|mg|ลิตร|ล\.|l\b|มิลลิลิตร|มล\.|ml|ออนซ์|oz|ซอง|แคปซูล|เม็ด|ชิ้น|ขวด|กล่อง|กระปุก|กระป๋อง|ถุง|แผ่น|แท่ง|หลอด|คู่|ชุด|ใบ|อัน|หลอด|sachets?|capsules?|caps?|tablets?|pcs?|pieces?|bottles?|boxes?|packs?|sheets?)/i;

  const match = normalized.match(unitRegex);
  if (match) {
    const rawNum = parseFloat(match[1].replace(/,/g, ''));
    const rawUnit = match[2];
    const unit = normalizeUnit(rawUnit);

    if (!Number.isNaN(rawNum) && rawNum > 0) {
      // Convert kg -> กรัม or L -> มล. only if convenient? Keep original unit so it matches product label
      return {
        sizeText: `${rawNum} ${unit}`,
        sizeQuantity: rawNum,
        sizeUnit: unit,
      };
    }
  }

  // Pattern 3: "แพ็ค 6", "เซ็ต 3", "ซื้อ 1 แถม 1"
  const packMatch = normalized.match(/(?:แพ็ค|แพค|เซ็ต|เซต|set|pack)\s*(\d+)/i);
  if (packMatch) {
    const count = parseInt(packMatch[1], 10);
    if (count > 0) {
      return {
        sizeText: `แพ็ค ${count} ชิ้น`,
        sizeQuantity: count,
        sizeUnit: 'ชิ้น',
      };
    }
  }

  return { sizeText: '', sizeQuantity: null, sizeUnit: '' };
}

function normalizeUnit(u = '') {
  const lower = u.toLowerCase().trim();
  const map = {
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

export function parseThaiSoldCount(text = '') {
  if (!text) return null;
  const patterns = [
    /(?:ขายแล้ว|ขายไป|จำหน่ายแล้ว|sold)\s*[:：]?\s*(\d+(?:[.,]\d+)?)\s*(หมื่น|พัน|แสน|ล้าน|k|m|พันชิ้น|ชิ้น)?/i,
    /(\d+(?:[.,]\d+)?)\s*(หมื่น|พัน|แสน|ล้าน|k|m)?\s*(?:ชิ้นที่ขายแล้ว|ขายแล้ว|sold)/i,
  ];

  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      let numStr = m[1];
      const suffix = (m[2] || '').toLowerCase();
      // If comma is thousands separator e.g. 2,450
      if (/^\d{1,3}(,\d{3})+$/.test(numStr)) {
        numStr = numStr.replace(/,/g, '');
      } else {
        numStr = numStr.replace(',', '.');
      }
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

export function parseRating(text = '') {
  if (!text) return null;
  const patterns = [
    /(?:คะแนน|rating|รีวิว|ดาว|★|⭐)\s*[:：]?\s*([0-5](?:\.\d{1,2})?)(?:\s*\/\s*5)?/i,
    /([0-5]\.\d)\s*(?:\/\s*5|ดาว|★|⭐|คะแนน)/i,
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

function parsePricesFromText(text = '') {
  const prices = [];
  // Match ฿1,290.00 or ฿ 199 or 199 บาท or THB 250
  const regex = /(?:฿|THB|ราคา(?:ปกติ|โปรโมชั่น|พิเศษ)?\s*[:：]?)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)|(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)\s*(?:บาท|฿)/gi;
  let m;
  while ((m = regex.exec(text)) !== null) {
    const raw = (m[1] || m[2] || '').replace(/,/g, '');
    const val = parseFloat(raw);
    if (!Number.isNaN(val) && val > 0 && val < 1000000) {
      prices.push(val);
    }
  }

  // Deduplicate keeping order
  const unique = [...new Set(prices)];
  if (unique.length === 0) return { normalPrice: null, promoPrice: null };
  if (unique.length === 1) return { normalPrice: unique[0], promoPrice: unique[0] };

  // Check explicit labels first
  const normalMatch = text.match(/(?:ราคาปกติ|ราคาเต็ม|จากปกติ|ปกติ)\s*[:：]?\s*฿?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+)/i);
  const promoMatch = text.match(/(?:ราคาโปร(?:โมชั่น)?|ราคาพิเศษ|ลดเหลือ|เหลือเพียง|Flash Sale)\s*[:：]?\s*฿?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+)/i);

  if (normalMatch && promoMatch) {
    return {
      normalPrice: parseFloat(normalMatch[1].replace(/,/g, '')),
      promoPrice: parseFloat(promoMatch[1].replace(/,/g, '')),
    };
  }

  // Usually on Shopee/TikTok the first two distinct prices are normal & promo (highest = normal, lowest = promo)
  const firstTwo = unique.slice(0, 3);
  const maxP = Math.max(...firstTwo);
  const minP = Math.min(...firstTwo);
  return {
    normalPrice: maxP,
    promoPrice: minP,
  };
}

function parsePromoDetails(text = '') {
  const details = [];
  const promoKeywords = [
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
      const label = item.matchText ? m[0].trim() : item.label;
      if (label && !details.includes(label)) details.push(label);
    }
  }
  return details.slice(0, 4).join(' • ');
}

function parseDiscountPercent(text = '', normalPrice = null, promoPrice = null) {
  const m = text.match(/(?:ลด(?:ราคา)?\s*|-)\s*(\d{1,2})\s*%/i);
  if (m) {
    const val = parseInt(m[1], 10);
    if (val > 0 && val < 100) return val;
  }
  if (normalPrice && promoPrice && normalPrice > promoPrice) {
    return Math.round(((normalPrice - promoPrice) / normalPrice) * 100);
  }
  return 0;
}

function parseShopName(text = '') {
  const patterns = [
    /(?:ร้านค้า|ชื่อร้าน|ร้าน|จัดจำหน่ายโดย|ขายโดย|Shop|Store|Sold by)\s*[:：]\s*([^\n|•]{2,60})/i,
    /^([A-Za-z0-9ก-๙\s._-]{2,45}(?:Official Store|Official Shop|Official|Mall|Shop|Store))$/im,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      return m[1].trim().replace(/\s+/g, ' ');
    }
  }
  return '';
}

function pickProductName(text = '') {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const noiseRegex =
    /^(หน้าหลัก|shop|shopee|tiktok shop|แชร์|รายการโปรด|เพิ่มลงรถเข็น|ซื้อสินค้า|ซื้อเลย|จัดส่ง|คะแนน|รีวิว|ขายแล้ว|฿[\d,.]+|\d+\.\d|ร้านค้า|ติดตาม|แชทเลย|ดูร้านค้า|โค้ดส่วนลด|การันตี|ตัวเลือกสินค้า|จำนวน)$/i;

  for (const line of lines) {
    if (line.length < 6) continue;
    if (/^https?:\/\//i.test(line)) continue;
    if (noiseRegex.test(line)) continue;
    if (/^[฿\d,.\s%-]+$/.test(line)) continue;
    if (/^(?:ร้านค้า|ชื่อร้าน|ราคาปกติ|ราคาโปร)\s*[:：]/i.test(line)) continue;
    // Strip leading badges like [พร้อมส่ง] or "Mall " only lightly — keep informative title
    return line.slice(0, 180);
  }
  return lines[0]?.slice(0, 180) || '';
}

export function computePricePerUnit(promoPrice, normalPrice, sizeQuantity) {
  const effectivePrice = promoPrice && promoPrice > 0 ? promoPrice : normalPrice;
  if (!effectivePrice || !sizeQuantity || sizeQuantity <= 0) return null;
  return Number((effectivePrice / sizeQuantity).toFixed(2));
}

export function parseRawTextHeuristics(rawText = '', urlHint = '', platformHint = '') {
  const url = normalizeUrl(urlHint || rawText);
  const detected =
    platformHint && platformHint !== 'unknown'
      ? platformHint
      : detectPlatform(url, rawText);

  const productName = pickProductName(rawText);
  const { normalPrice, promoPrice } = parsePricesFromText(rawText);
  const discountPercent = parseDiscountPercent(rawText, normalPrice, promoPrice);
  const promoDetails = parsePromoDetails(rawText);
  const { sizeText, sizeQuantity, sizeUnit } = parseSizeAndUnit(
    `${productName}\n${rawText}`
  );
  const rating = parseRating(rawText);
  const soldCount = parseThaiSoldCount(rawText);
  const shopName = parseShopName(rawText);
  const pricePerUnit = computePricePerUnit(promoPrice, normalPrice, sizeQuantity);

  return {
    productName,
    platform: detected === 'unknown' ? 'shopee' : detected,
    detectedPlatform: detected,
    productUrl: url || '',
    normalPrice,
    promoPrice,
    discountPercent,
    promoDetails,
    sizeText,
    sizeQuantity,
    sizeUnit,
    pricePerUnit,
    rating,
    soldCount,
    shopName,
  };
}

const AI_EXTRACTION_PROMPT = `คุณคือผู้เชี่ยวชาญด้านการแกะข้อมูลสินค้า E-commerce (Shopee และ TikTok Shop ประเทศไทย)
จงวิเคราะห์ข้อมูลที่ให้มา (ข้อความดิบ หรือ รูปภาพแคปหน้าจอสินค้า) และส่งกลับเป็น JSON object เท่านั้น ห้ามมีข้อความอื่นนอกเหนือจาก JSON

โครงสร้าง JSON ที่ต้องการ:
{
  "productName": "ชื่อสินค้าแบบเต็ม (string)",
  "platform": "shopee หรือ tiktok (ถ้าไม่แน่ใจให้เดาจาก UI/ข้อความ หรือส่ง shopee)",
  "normalPrice": ตัวเลขราคาปกติก่อนลด (number หรือ null ถ้าไม่พบ),
  "promoPrice": ตัวเลขราคาโปรโมชั่น/ราคาขายจริงปัจจุบัน (number หรือ null ถ้าไม่พบ),
  "discountPercent": ตัวเลขเปอร์เซ็นต์ส่วนลด 0-99 (number หรือ null),
  "promoDetails": "สรุปโปรโมชั่นที่พบสั้นๆ เช่น ส่งฟรี • Flash Sale • คูปองลด 50฿ (string)",
  "sizeText": "ขนาดบรรจุหรือปริมาณที่อ่านเข้าใจง่าย เช่น 500 กรัม, 10 ซอง, 30 แคปซูล, แพ็ค 3 ขวด (string)",
  "sizeQuantity": ตัวเลขปริมาณหลักสำหรับนำไปหารหา "ราคาต่อหน่วย" เช่น 500 หรือ 10 หรือ 30 (number หรือ null),
  "sizeUnit": "หน่วยของ sizeQuantity เช่น กรัม, มล., ซอง, แคปซูล, ชิ้น, ขวด, เม็ด (string)",
  "rating": คะแนนรีวิว 0.0 - 5.0 (number หรือ null),
  "soldCount": จำนวนที่ขายแล้วเป็นตัวเลขเต็ม เช่น 1.2พัน = 1200, 1.5หมื่น = 15000 (number หรือ null),
  "shopName": "ชื่อร้านค้า (string)",
  "suggestedCategory": "หมวดหมู่สินค้าภาษาไทยสั้นๆ เช่น สกินแคร์, อาหารเสริม, เครื่องดื่ม, ของใช้ในบ้าน, แฟชั่น, อุปกรณ์ไอที (string)"
}

ข้อควรระวัง:
- หากมีราคาเดียว ให้ใส่ค่าเดียวกันทั้ง normalPrice และ promoPrice
- หากพบ "1.2พัน" ให้แปลงเป็น 1200, "10K" = 10000
- หากไม่พบฟิลด์ใด ให้ใส่ null (สำหรับตัวเลข) หรือ "" (สำหรับข้อความ)`;

function sanitizeAiJson(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const toNum = (v) => {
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
  if ((discountPercent === null || discountPercent === 0) && normalPrice && promoPrice && normalPrice > promoPrice) {
    discountPercent = Math.round(((normalPrice - promoPrice) / normalPrice) * 100);
  }

  const platform =
    raw.platform === 'tiktok' || raw.platform === 'shopee' ? raw.platform : 'shopee';

  return {
    productName: String(raw.productName || '').trim(),
    platform,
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
    category: String(raw.suggestedCategory || '').trim(),
  };
}

export function resolveAiConfig(reqConfig = {}) {
  const provider = reqConfig.provider || (reqConfig.apiKey?.startsWith('sk-') ? 'openai' : null);
  const clientKey = (reqConfig.apiKey || '').trim();

  if (clientKey) {
    const resolvedProvider = provider || (clientKey.startsWith('sk-') ? 'openai' : 'gemini');
    return {
      provider: resolvedProvider,
      apiKey: clientKey,
      model:
        reqConfig.model ||
        (resolvedProvider === 'openai'
          ? process.env.OPENAI_MODEL || 'gpt-4o-mini'
          : process.env.GEMINI_MODEL || 'gemini-2.5-flash'),
    };
  }

  if (process.env.GEMINI_API_KEY) {
    return {
      provider: 'gemini',
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    };
  }

  if (process.env.OPENAI_API_KEY) {
    return {
      provider: 'openai',
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    };
  }

  return null;
}

async function callGemini({ apiKey, model, text, imageBase64, mimeType }) {
  const parts = [{ text: AI_EXTRACTION_PROMPT }];
  if (text) {
    parts.push({ text: `\n--- ข้อมูลสินค้า ---\n${text}` });
  }
  if (imageBase64) {
    parts.push({
      inline_data: {
        mime_type: mimeType || 'image/png',
        data: imageBase64,
      },
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  const contentText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = contentText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  return JSON.parse(cleaned);
}

async function callOpenAI({ apiKey, model, text, imageBase64, mimeType }) {
  const userContent = [];
  if (text) {
    userContent.push({ type: 'text', text: `ข้อมูลสินค้า:\n${text}` });
  }
  if (imageBase64) {
    userContent.push({
      type: 'image_url',
      image_url: {
        url: `data:${mimeType || 'image/png'};base64,${imageBase64}`,
      },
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
    signal: AbortSignal.timeout(25000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  const contentText = json?.choices?.[0]?.message?.content || '{}';
  return JSON.parse(contentText);
}

async function extractWithAI({ text, imageBase64, mimeType, aiConfig }) {
  const resolved = resolveAiConfig(aiConfig);
  if (!resolved) return null;

  const raw =
    resolved.provider === 'openai'
      ? await callOpenAI({ ...resolved, text, imageBase64, mimeType })
      : await callGemini({ ...resolved, text, imageBase64, mimeType });

  return {
    data: sanitizeAiJson(raw),
    provider: resolved.provider,
    model: resolved.model,
  };
}

function parseMetaTags(html = '') {
  const getMeta = (attr, value) => {
    const re = new RegExp(
      `<meta[^>]+${attr}=["']${value}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+${attr}=["']${value}["']`,
      'i'
    );
    const m = html.match(re);
    return decodeHtmlEntities((m?.[1] || m?.[2] || '').trim());
  };

  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);

  return {
    title: getMeta('property', 'og:title') || decodeHtmlEntities(titleMatch?.[1]?.trim() || ''),
    description: getMeta('property', 'og:description') || getMeta('name', 'description') || '',
    image: getMeta('property', 'og:image') || '',
    priceAmount:
      getMeta('property', 'product:price:amount') ||
      getMeta('property', 'og:price:amount') ||
      '',
  };
}

function parseJsonLdProducts(html = '') {
  const results = [];
  const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const items = Array.isArray(parsed)
        ? parsed
        : parsed['@graph'] && Array.isArray(parsed['@graph'])
          ? parsed['@graph']
          : [parsed];
      for (const item of items) {
        if (item && (item['@type'] === 'Product' || item['@type']?.includes?.('Product'))) {
          results.push(item);
        }
      }
    } catch {
      // ignore invalid JSON-LD blocks
    }
  }
  return results[0] || null;
}

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function isAntiBotPage(status, html = '', finalUrl = '') {
  if (status === 403 || status === 429 || status === 503) return true;
  const lower = html.toLowerCase();
  const urlLower = finalUrl.toLowerCase();
  if (
    urlLower.includes('/verify/') ||
    urlLower.includes('/buyer/login') ||
    urlLower.includes('captcha')
  ) {
    return true;
  }
  if (
    lower.includes('captcha') ||
    lower.includes('verify you are human') ||
    lower.includes('access denied') ||
    lower.includes('security check') ||
    lower.includes('bot detection')
  ) {
    return true;
  }
  // Shopee SPA shell with empty title or generic Shopee title
  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  const title = (titleMatch?.[1] || '').trim().toLowerCase();
  if (
    html.length < 2500 ||
    title === 'shopee' ||
    title === 'shopee thailand' ||
    title === 'tiktok' ||
    title === 'tiktok - make your day' ||
    title === 'login'
  ) {
    return true;
  }
  return false;
}

export async function extractFromUrl(rawUrl, aiConfig = {}) {
  const url = normalizeUrl(rawUrl);
  const platform = detectPlatform(url);

  if (!url || !/^https?:\/\//i.test(url)) {
    return {
      status: 'error',
      source: 'url',
      message: 'กรุณาระบุ URL ที่ถูกต้อง (เริ่มต้นด้วย https://)',
      suggestFallback: false,
      data: null,
    };
  }

  const slugInfo = extractSlugInfoFromUrl(url);
  const slugSize = parseSizeAndUnit(slugInfo.productName || '');

  const baseDraft = {
    productName: slugInfo.productName || '',
    platform: platform === 'unknown' ? 'shopee' : platform,
    productUrl: url,
    normalPrice: null,
    promoPrice: null,
    discountPercent: 0,
    promoDetails: '',
    sizeText: slugSize.sizeText,
    sizeQuantity: slugSize.sizeQuantity,
    sizeUnit: slugSize.sizeUnit,
    pricePerUnit: null,
    rating: null,
    soldCount: null,
    shopName: slugInfo.shopName || '',
    imageUrl: '',
  };

  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'th-TH,th;q=0.9,en-US;q=0.8,en;q=0.7',
        'Cache-Control': 'no-cache',
      },
      signal: AbortSignal.timeout(9000),
    });

    const finalUrl = response.url || url;
    const resolvedPlatform = detectPlatform(finalUrl) !== 'unknown'
      ? detectPlatform(finalUrl)
      : baseDraft.platform;
    const resolvedSlug = extractSlugInfoFromUrl(finalUrl);
    if (!baseDraft.productName && resolvedSlug.productName) {
      baseDraft.productName = resolvedSlug.productName;
    }
    if (!baseDraft.shopName && resolvedSlug.shopName) {
      baseDraft.shopName = resolvedSlug.shopName;
    }
    baseDraft.platform = resolvedPlatform;
    baseDraft.productUrl = finalUrl;

    const html = await response.text();
    const blocked = isAntiBotPage(response.status, html, finalUrl);

    if (blocked) {
      return {
        status: 'blocked',
        source: 'url',
        suggestFallback: true,
        message: `${
          resolvedPlatform === 'tiktok' ? 'TikTok Shop' : 'Shopee'
        } บล็อกการดึงข้อมูลจากลิงก์โดยตรง (Anti-Bot/Login Wall)${
          baseDraft.productName
            ? ' — ระบบแกะชื่อสินค้าจากลิงก์ไว้ให้เบื้องต้นแล้ว'
            : ''
        } แนะนำให้ใช้ Smart Fallback (วางข้อความดิบ หรือ อัปโหลดแคปหน้าจอ) ด้านล่างเพื่อดึงข้อมูลครบทุกฟิลด์`,
        data: baseDraft,
      };
    }

    const meta = parseMetaTags(html);
    const ld = parseJsonLdProducts(html);

    let productName = ld?.name || meta.title || baseDraft.productName;
    // Strip trailing "| Shopee Thailand" / "- TikTok Shop"
    productName = productName
      .replace(/\s*[|\-–]\s*(Shopee Thailand|Shopee|TikTok Shop|TikTok).*$/i, '')
      .trim();

    let normalPrice = null;
    let promoPrice = null;
    if (ld?.offers) {
      const offer = Array.isArray(ld.offers) ? ld.offers[0] : ld.offers;
      const p = parseFloat(offer?.price ?? offer?.lowPrice ?? '');
      const hi = parseFloat(offer?.highPrice ?? '');
      if (!Number.isNaN(p)) promoPrice = p;
      if (!Number.isNaN(hi) && hi >= (promoPrice || 0)) normalPrice = hi;
      else if (promoPrice) normalPrice = promoPrice;
    }
    if (!promoPrice && meta.priceAmount) {
      const mp = parseFloat(meta.priceAmount);
      if (!Number.isNaN(mp)) {
        promoPrice = mp;
        normalPrice = mp;
      }
    }

    const combinedText = `${productName}\n${meta.description}`;
    const heuristic = parseRawTextHeuristics(combinedText, finalUrl, resolvedPlatform);

    const merged = {
      ...baseDraft,
      productName: productName || heuristic.productName || baseDraft.productName,
      normalPrice: normalPrice ?? heuristic.normalPrice,
      promoPrice: promoPrice ?? heuristic.promoPrice,
      discountPercent: parseDiscountPercent(
        combinedText,
        normalPrice ?? heuristic.normalPrice,
        promoPrice ?? heuristic.promoPrice
      ),
      promoDetails: heuristic.promoDetails,
      sizeText: heuristic.sizeText || baseDraft.sizeText,
      sizeQuantity: heuristic.sizeQuantity ?? baseDraft.sizeQuantity,
      sizeUnit: heuristic.sizeUnit || baseDraft.sizeUnit,
      rating:
        (ld?.aggregateRating?.ratingValue
          ? Number(parseFloat(ld.aggregateRating.ratingValue).toFixed(1))
          : null) ?? heuristic.rating,
      soldCount: heuristic.soldCount,
      shopName: ld?.brand?.name || ld?.seller?.name || heuristic.shopName || baseDraft.shopName,
      imageUrl:
        (Array.isArray(ld?.image) ? ld.image[0] : ld?.image) || meta.image || '',
    };

    // Optional AI enrichment if key is configured and meta text has rich content
    if (resolveAiConfig(aiConfig) && (meta.description?.length > 20 || !merged.promoPrice)) {
      try {
        const aiResult = await extractWithAI({
          text: `URL: ${finalUrl}\nTitle: ${meta.title}\nDescription: ${meta.description}`,
          aiConfig,
        });
        if (aiResult?.data) {
          for (const [k, v] of Object.entries(aiResult.data)) {
            if ((merged[k] === null || merged[k] === '' || merged[k] === 0) && v !== null && v !== '') {
              merged[k] = v;
            }
          }
        }
      } catch {
        // AI enrichment is best-effort
      }
    }

    merged.pricePerUnit = computePricePerUnit(
      merged.promoPrice,
      merged.normalPrice,
      merged.sizeQuantity
    );

    const hasCoreFields = Boolean(merged.productName && (merged.promoPrice || merged.normalPrice));

    return {
      status: hasCoreFields ? 'success' : 'partial',
      source: 'url',
      suggestFallback: !hasCoreFields,
      message: hasCoreFields
        ? 'ดึงข้อมูลจากลิงก์สำเร็จ กรุณาตรวจสอบความถูกต้องก่อนบันทึก'
        : 'ดึงข้อมูลได้บางส่วน (แพลตฟอร์มซ่อนราคา/ยอดขายใน JavaScript) คุณสามารถแก้ไขต่อได้เลย หรือใช้ Smart Fallback เพื่อแกะข้อมูลเพิ่มเติม',
      data: merged,
    };
  } catch (err) {
    return {
      status: 'blocked',
      source: 'url',
      suggestFallback: true,
      message: `ไม่สามารถเชื่อมต่อหน้าสินค้าได้โดยตรง (${err.name === 'TimeoutError' ? 'หมดเวลาเชื่อมต่อ' : 'แพลตฟอร์มจำกัดการเข้าถึง'})${
        baseDraft.productName ? ' — แกะชื่อสินค้าจากลิงก์ไว้ให้เบื้องต้นแล้ว' : ''
      } แนะนำให้ใช้ Smart Fallback (วางข้อความดิบ หรือ อัปโหลดแคปหน้าจอ)`,
      data: baseDraft,
    };
  }
}

export async function extractFromText({ text = '', url = '', platformHint = '', aiConfig = {} }) {
  const cleaned = text.trim();
  if (!cleaned) {
    return {
      status: 'error',
      source: 'text',
      message: 'กรุณาวางข้อความที่ก๊อปปี้มาจากหน้าสินค้า',
      data: null,
    };
  }

  const heuristic = parseRawTextHeuristics(cleaned, url, platformHint);
  let finalData = { ...heuristic };
  let usedAI = false;
  let aiWarning = '';

  if (resolveAiConfig(aiConfig)) {
    try {
      const aiRes = await extractWithAI({
        text: `${url ? `URL: ${url}\n` : ''}${cleaned}`,
        aiConfig,
      });
      if (aiRes?.data) {
        usedAI = true;
        finalData = {
          ...heuristic,
          ...Object.fromEntries(
            Object.entries(aiRes.data).filter(([, v]) => v !== null && v !== '')
          ),
          productUrl: normalizeUrl(url || heuristic.productUrl),
        };
        if (platformHint && platformHint !== 'unknown') {
          finalData.platform = platformHint;
        }
        finalData.pricePerUnit = computePricePerUnit(
          finalData.promoPrice,
          finalData.normalPrice,
          finalData.sizeQuantity
        );
      }
    } catch (err) {
      aiWarning = ` (AI Fallback ใช้งานระบบแกะข้อความในตัวแทน: ${err.message})`;
    }
  }

  return {
    status: 'success',
    source: usedAI ? 'text-ai' : 'text-parser',
    message: usedAI
      ? 'แกะข้อมูลจากข้อความดิบด้วย AI เรียบร้อยแล้ว กรุณาตรวจสอบก่อนบันทึก'
      : `แกะข้อมูลจากข้อความดิบด้วย Smart Parser เรียบร้อยแล้ว${aiWarning} กรุณาตรวจสอบก่อนบันทึก`,
    data: finalData,
  };
}

export async function extractFromImage({
  imageBase64 = '',
  mimeType = 'image/png',
  url = '',
  platformHint = '',
  aiConfig = {},
}) {
  if (!imageBase64) {
    return {
      status: 'error',
      source: 'image',
      message: 'ไม่พบไฟล์รูปภาพ กรุณาอัปโหลดรูปภาพแคปหน้าจอสินค้า',
      data: null,
    };
  }

  const normalizedUrl = normalizeUrl(url);
  const detectedPlatform =
    platformHint && platformHint !== 'unknown'
      ? platformHint
      : detectPlatform(normalizedUrl) !== 'unknown'
        ? detectPlatform(normalizedUrl)
        : 'shopee';

  const resolvedAi = resolveAiConfig(aiConfig);
  if (!resolvedAi) {
    return {
      status: 'needs_ai_key',
      source: 'image',
      message:
        'ยังไม่ได้ตั้งค่า AI API Key (Gemini หรือ OpenAI) สำหรับอ่านรูปแคปหน้าจออัตโนมัติ — คุณสามารถตั้งค่า Gemini API Key ในปุ่ม "ตั้งค่า" ด้านบน หรือกด "เปิดฟอร์มพร้อมดูรูปประกอบ" เพื่อกรอกข้อมูลจากรูปภาพได้ทันที',
      data: {
        productName: extractSlugInfoFromUrl(normalizedUrl).productName || '',
        platform: detectedPlatform,
        productUrl: normalizedUrl,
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
      },
    };
  }

  try {
    // Strip data URL prefix if present
    const pureBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const aiRes = await extractWithAI({
      text: normalizedUrl ? `ลิงก์สินค้าอ้างอิง: ${normalizedUrl}` : '',
      imageBase64: pureBase64,
      mimeType,
      aiConfig,
    });

    const data = {
      ...(aiRes?.data || {}),
      productUrl: normalizedUrl,
    };
    if (platformHint && platformHint !== 'unknown') {
      data.platform = platformHint;
    }

    return {
      status: 'success',
      source: 'image-ai',
      message: `แกะข้อมูลจากรูปภาพด้วย AI (${aiRes.provider.toUpperCase()}) เรียบร้อยแล้ว กรุณาตรวจสอบก่อนบันทึก`,
      data,
    };
  } catch (err) {
    return {
      status: 'error',
      source: 'image',
      message: `ไม่สามารถอ่านรูปภาพด้วย AI ได้ (${err.message}) — คุณยังสามารถเปิดฟอร์มพร้อมดูรูปประกอบเพื่อกรอกข้อมูลได้`,
      data: {
        productName: extractSlugInfoFromUrl(normalizedUrl).productName || '',
        platform: detectedPlatform,
        productUrl: normalizedUrl,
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
      },
    };
  }
}
