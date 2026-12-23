import type { CompetitorProduct } from '../types/product';
import { formatDateTimeThai, getEffectivePrice, getPlatformLabel } from './format';
import { computeProductTrends } from './history';

function formatSpecificationsText(p: CompetitorProduct): string {
  if (!Array.isArray(p.specifications) || p.specifications.length === 0) return '';
  return p.specifications.map((s) => `${s.label}: ${s.value}`).join(' | ');
}

function mapProductToRow(p: CompetitorProduct, index: number) {
  const effectivePrice = getEffectivePrice(p.promoPrice, p.normalPrice);
  const estRevenue =
    effectivePrice && p.soldCount ? Math.round(effectivePrice * p.soldCount) : '';
  const trends = computeProductTrends(p);

  return {
    'ลำดับ': index + 1,
    'ชื่อสินค้า': p.productName,
    'แพลตฟอร์ม': getPlatformLabel(p.platform),
    'ชื่อร้านค้า': p.shopName || '',
    'หมวดหมู่': p.category || '',
    'ราคาปกติ (บาท)': p.normalPrice ?? '',
    'ราคาโปรโมชั่น (บาท)': p.promoPrice ?? '',
    'เปลี่ยนแปลงราคา (บาท)': trends.priceDelta ?? '',
    'ส่วนลด (%)': p.discountPercent || 0,
    'รายละเอียดโปรโมชั่น': p.promoDetails || '',
    'ขนาด/ปริมาณ': p.sizeText || '',
    'จำนวนหน่วย': p.sizeQuantity ?? '',
    'หน่วย': p.sizeUnit || '',
    'ราคาต่อหน่วย (บาท)': p.pricePerUnit ?? '',
    'คะแนนรีวิว': p.rating ?? '',
    'ยอดขายสะสม (ชิ้น)': p.soldCount ?? '',
    'ยอดขาย/เดือน (ประมาณการ)': trends.monthlyVelocity ?? '',
    'รายได้/เดือน (บาท)': trends.estMonthlyRevenue ?? '',
    'ประมาณการรายได้สะสม GMV (บาท)': estRevenue,
    'จำนวนครั้งที่เก็บประวัติ': trends.snapshotCount,
    'ข้อมูลจำเพาะของสินค้า': formatSpecificationsText(p),
    'รายละเอียดสินค้า': p.description || '',
    'แท็ก': p.tags.join(', '),
    'หมายเหตุ': p.notes || '',
    'ลิงก์รูปสินค้า': p.imageUrl || '',
    'ลิงก์สินค้า': p.productUrl || '',
    'อัปเดตล่าสุด': formatDateTimeThai(p.updatedAt),
  };
}

function buildPriceHistoryRows(products: CompetitorProduct[]) {
  const rows: Record<string, unknown>[] = [];
  for (const p of products) {
    const snaps = [...(p.history || [])].sort(
      (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
    );
    for (const s of snaps) {
      rows.push({
        'Product ID': p.id,
        'วันที่บันทึก': formatDateTimeThai(s.recordedAt),
        'ISO Timestamp': s.recordedAt,
        'ชื่อสินค้า': p.productName,
        'แพลตฟอร์ม': getPlatformLabel(p.platform),
        'ชื่อร้านค้า': p.shopName || '',
        'ราคาปกติ (บาท)': s.normalPrice ?? '',
        'ราคาโปรโมชั่น (บาท)': s.promoPrice ?? '',
        'ส่วนลด (%)': s.discountPercent || 0,
        'ยอดขายสะสม (ชิ้น)': s.soldCount ?? '',
        'คะแนนรีวิว': s.rating ?? '',
        'รายละเอียดโปรโมชั่น': s.promoDetails || '',
      });
    }
  }
  return rows;
}

function getFileStamp() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export async function exportToExcel(products: CompetitorProduct[], filenamePrefix = 'competitor-products') {
  const XLSX = await import('xlsx');
  const rows = products.map(mapProductToRow);
  const worksheet = XLSX.utils.json_to_sheet(rows);

  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 42 },
    { wch: 14 },
    { wch: 22 },
    { wch: 15 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 11 },
    { wch: 30 },
    { wch: 18 },
    { wch: 10 },
    { wch: 10 },
    { wch: 16 },
    { wch: 11 },
    { wch: 16 },
    { wch: 18 },
    { wch: 18 },
    { wch: 22 },
    { wch: 14 },
    { wch: 44 },
    { wch: 48 },
    { wch: 22 },
    { wch: 32 },
    { wch: 40 },
    { wch: 40 },
    { wch: 18 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Competitor Tracker');

  // Sheet 2: PriceHistory (all chronological snapshots for trend analysis & backup)
  const historyRows = buildPriceHistoryRows(products);
  if (historyRows.length > 0) {
    const historySheet = XLSX.utils.json_to_sheet(historyRows);
    historySheet['!cols'] = [
      { wch: 24 },
      { wch: 18 },
      { wch: 24 },
      { wch: 42 },
      { wch: 14 },
      { wch: 22 },
      { wch: 14 },
      { wch: 16 },
      { wch: 11 },
      { wch: 16 },
      { wch: 11 },
      { wch: 30 },
    ];
    XLSX.utils.book_append_sheet(workbook, historySheet, 'PriceHistory');
  }

  XLSX.writeFile(workbook, `${filenamePrefix}-${getFileStamp()}.xlsx`);
}

export function exportToCsv(products: CompetitorProduct[], filenamePrefix = 'competitor-products') {
  const rows = products.map(mapProductToRow);
  if (rows.length === 0) return;

  const headers = Object.keys(rows[0]);
  const escapeCell = (val: unknown) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) =>
      headers.map((h) => escapeCell((r as Record<string, unknown>)[h])).join(',')
    ),
  ];

  // Add UTF-8 BOM so Thai renders cleanly in Microsoft Excel
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${getFileStamp()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `/**
 * PriceLens v2 — Google Apps Script Webhook Receiver (2 Sheets: Competitors + PriceHistory)
 * วิธีใช้งาน:
 * 1. เปิด Google Sheets -> ส่วนขยาย (Extensions) -> Apps Script
 * 2. วางโค้ดนี้ลงใน Code.gs แล้วกดบันทึก
 * 3. กด "ทำให้ใช้งานได้" (Deploy) -> "การทำให้ใช้งานได้รายการใหม่" (New deployment)
 * 4. เลือกประเภท "เว็บแอป" (Web app) | ผู้มีสิทธิ์เข้าถึง: "ทุกคน" (Anyone)
 * 5. ก๊อปปี้ Web app URL มาวางในหน้าตั้งค่าของ PriceLens
 */
const SECRET_TOKEN = ""; // ใส่ให้ตรงกับ Secret ในหน้าตั้งค่า (หรือเว้นว่าง)
const SHEET_NAME = "Competitors";
const HISTORY_SHEET_NAME = "PriceHistory";

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || "{}");
    if (SECRET_TOKEN && body.secret !== SECRET_TOKEN) {
      return jsonResponse({ ok: false, message: "Unauthorized secret token" });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const products = Array.isArray(body.products) ? body.products : [];

    // 1) Sync latest Competitors sheet
    let sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) sheet = ss.insertSheet(SHEET_NAME);

    const headers = [
      "ID", "ชื่อสินค้า", "แพลตฟอร์ม", "ชื่อร้านค้า", "หมวดหมู่",
      "ราคาปกติ", "ราคาโปรโมชั่น", "ส่วนลด (%)", "รายละเอียดโปรโมชั่น",
      "ขนาดบรรจุ", "จำนวนหน่วย", "หน่วย", "ราคาต่อหน่วย",
      "คะแนนรีวิว", "ยอดขายสะสม", "จำนวนครั้งที่เก็บประวัติ",
      "ข้อมูลจำเพาะของสินค้า", "รายละเอียดสินค้า", "แท็ก", "หมายเหตุ",
      "ลิงก์รูปสินค้า", "ลิงก์สินค้า", "อัปเดตล่าสุด"
    ];

    sheet.clearContents();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");

    if (products.length > 0) {
      const rows = products.map((p) => [
        p.id || "",
        p.productName || "",
        p.platform === "tiktok" ? "TikTok Shop" : "Shopee",
        p.shopName || "",
        p.category || "",
        p.normalPrice ?? "",
        p.promoPrice ?? "",
        p.discountPercent ?? 0,
        p.promoDetails || "",
        p.sizeText || "",
        p.sizeQuantity ?? "",
        p.sizeUnit || "",
        p.pricePerUnit ?? "",
        p.rating ?? "",
        p.soldCount ?? "",
        Array.isArray(p.history) ? p.history.length : 1,
        Array.isArray(p.specifications) ? p.specifications.map(function(s){ return s.label + ": " + s.value; }).join(" | ") : "",
        p.description || "",
        Array.isArray(p.tags) ? p.tags.join(", ") : "",
        p.notes || "",
        p.imageUrl || "",
        p.productUrl || "",
        p.updatedAt || new Date().toISOString()
      ]);
      sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
    }

    // 2) Sync PriceHistory sheet (full chronological backup)
    let hSheet = ss.getSheetByName(HISTORY_SHEET_NAME);
    if (!hSheet) hSheet = ss.insertSheet(HISTORY_SHEET_NAME);

    const hHeaders = [
      "Product ID", "Snapshot ID", "วันที่บันทึก (ISO)", "ชื่อสินค้า",
      "แพลตฟอร์ม", "ชื่อร้านค้า", "ราคาปกติ", "ราคาโปรโมชั่น",
      "ส่วนลด (%)", "ยอดขายสะสม", "คะแนนรีวิว", "โปรโมชั่น"
    ];

    const historyRows = [];
    products.forEach((p) => {
      const snaps = Array.isArray(p.history) ? p.history : [];
      snaps.forEach((s) => {
        historyRows.push([
          p.id || "",
          s.id || "",
          s.recordedAt || "",
          p.productName || "",
          p.platform === "tiktok" ? "TikTok Shop" : "Shopee",
          p.shopName || "",
          s.normalPrice ?? "",
          s.promoPrice ?? "",
          s.discountPercent ?? 0,
          s.soldCount ?? "",
          s.rating ?? "",
          s.promoDetails || ""
        ]);
      });
    });

    hSheet.clearContents();
    hSheet.getRange(1, 1, 1, hHeaders.length).setValues([hHeaders]).setFontWeight("bold");
    if (historyRows.length > 0) {
      hSheet.getRange(2, 1, historyRows.length, hHeaders.length).setValues(historyRows);
    }

    return jsonResponse({
      ok: true,
      syncedCount: products.length,
      historyCount: historyRows.length,
      message: "ซิงก์สำเร็จ: " + products.length + " สินค้า และ " + historyRows.length + " จุดประวัติ (ชีต " + HISTORY_SHEET_NAME + ")"
    });
  } catch (err) {
    return jsonResponse({ ok: false, message: String(err) });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;
