import { useState, useRef, useEffect } from 'react';
import {
  Link2,
  FileText,
  Image as ImageIcon,
  Sparkles,
  Loader2,
  AlertTriangle,
  Upload,
  X,
  ArrowRight,
  Wand2,
  ClipboardPaste,
  Settings,
  Bookmark,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { AppSettings, ExtractionResponse, Platform, ProductDraft } from '../types/product';
import { detectPlatformFromUrl } from '../utils/format';
import {
  extractProductByImage,
  extractProductByText,
  extractProductByUrl,
} from '../utils/api';
import { PlatformBadge } from './PlatformBadge';

type IntakeTab = 'url' | 'text' | 'image';

interface SmartIntakePanelProps {
  settings: AppSettings;
  serverAiAvailable: boolean;
  productCount?: number;
  onExtracted: (draft: ProductDraft, bannerMessage: string) => void;
  onOpenSettings: (tab?: 'sheets' | 'ai' | 'data') => void;
  onOpenBookmarklet: () => void;
}

const SAMPLE_SHOPEE_TEXT = `[พร้อมส่ง] มัทฉะออร์แกนิก แท้ 100% จากอุจิ ญี่ปุ่น เกรดพิธีการ 100 กรัม ชงง่ายไม่ขม
4.9 ดาว | 1.2พัน รีวิว | ขายแล้ว 4.8พัน ชิ้น
฿289 ฿450 ลด 36%
ส่งฟรี • โค้ดส่วนลดร้านค้า 30฿ • Flash Sale
ร้านค้า: Uji Tea House Official Store`;

const SAMPLE_TIKTOK_TEXT = `กันแดดเนื้อเซรั่ม SPF50+ PA++++ 50 มล. บางเบาไม่วอก คุมมัน 12 ชม.
TikTok Shop Mall
ราคาปกติ ฿590 ลดเหลือ ฿319 (-46%)
ซื้อ 2 แถม 1 • ส่งฟรี • คูปองไลฟ์สดลดเพิ่ม 20%
คะแนน 4.8 • ขายแล้ว 1.5หมื่น
จัดจำหน่ายโดย: SunGlow Beauty Thailand`;

export function SmartIntakePanel({
  settings,
  serverAiAvailable,
  productCount = 0,
  onExtracted,
  onOpenSettings,
  onOpenBookmarklet,
}: SmartIntakePanelProps) {
  const [activeTab, setActiveTab] = useState<IntakeTab>('url');
  const [collapsed, setCollapsed] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [rawText, setRawText] = useState('');
  const [manualPlatform, setManualPlatform] = useState<Platform | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [imageMime, setImageMime] = useState<string>('image/png');
  const [imageName, setImageName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'info' | 'warning' | 'error';
    message: string;
    partialDraft?: ProductDraft | null;
    needsAiKey?: boolean;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const detectedFromUrl = detectPlatformFromUrl(urlInput);
  const effectivePlatform = detectedFromUrl || manualPlatform;
  const hasAiConfigured = Boolean(settings.aiApiKey.trim()) || serverAiAvailable;

  // Allow Ctrl/Cmd+V image paste when on screenshot tab
  useEffect(() => {
    if (activeTab !== 'image') return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            handleImageFile(file);
            e.preventDefault();
          }
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [activeTab]);

  function buildDraftFromResponse(
    res: ExtractionResponse,
    fallbackSource: ProductDraft['source'],
    screenshotDataUrl?: string
  ): ProductDraft {
    const d = res.data || {};
    return {
      productName: d.productName || '',
      platform: (d.platform as Platform) || effectivePlatform || 'shopee',
      productUrl: d.productUrl || urlInput.trim(),
      normalPrice: d.normalPrice ?? null,
      promoPrice: d.promoPrice ?? null,
      discountPercent: d.discountPercent ?? 0,
      promoDetails: d.promoDetails || '',
      sizeText: d.sizeText || '',
      sizeQuantity: d.sizeQuantity ?? null,
      sizeUnit: d.sizeUnit || '',
      pricePerUnit: d.pricePerUnit ?? null,
      rating: d.rating ?? null,
      soldCount: d.soldCount ?? null,
      shopName: d.shopName || '',
      specifications: Array.isArray(d.specifications) ? d.specifications : [],
      description: d.description || '',
      category: d.category || '',
      tags: Array.isArray(d.tags) ? d.tags : [],
      notes: d.notes || '',
      imageUrl: d.imageUrl || '',
      images: Array.isArray(d.images) ? d.images : d.imageUrl ? [d.imageUrl] : [],
      screenshotPreview: screenshotDataUrl,
      source: (res.source as ProductDraft['source']) || fallbackSource,
    };
  }

  async function handleExtractUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setIsLoading(true);
    setFeedback(null);

    try {
      const res = await extractProductByUrl(urlInput.trim(), settings);
      if (res.status === 'success') {
        onExtracted(buildDraftFromResponse(res, 'url'), res.message);
        setUrlInput('');
      } else if (res.status === 'blocked' || res.status === 'partial') {
        setFeedback({
          type: 'warning',
          message: res.message,
          partialDraft: buildDraftFromResponse(res, 'url'),
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.message || 'ไม่สามารถดึงข้อมูลจากลิงก์ได้',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'เชื่อมต่อ API ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง หรือใช้ Smart Fallback ด้านล่าง',
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleExtractText(e: React.FormEvent) {
    e.preventDefault();
    if (!rawText.trim()) return;
    setIsLoading(true);
    setFeedback(null);

    try {
      const res = await extractProductByText({
        text: rawText,
        url: urlInput.trim(),
        platformHint: effectivePlatform,
        settings,
      });

      if (res.status === 'success' && res.data) {
        onExtracted(
          buildDraftFromResponse(res, hasAiConfigured ? 'text-ai' : 'text-parser'),
          res.message
        );
        setRawText('');
        setUrlInput('');
      } else {
        setFeedback({
          type: 'error',
          message: res.message || 'ไม่สามารถแกะข้อมูลจากข้อความได้',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'เกิดข้อผิดพลาดในการประมวลผลข้อความ',
      });
    } finally {
      setIsLoading(false);
    }
  }

  function handleImageFile(file: File) {
    if (!file.type.startsWith('image/')) {
      setFeedback({
        type: 'error',
        message: 'กรุณาเลือกไฟล์รูปภาพ (PNG, JPG, WEBP)',
      });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFeedback({
        type: 'error',
        message: 'ไฟล์รูปภาพใหญ่เกิน 10MB กรุณาย่อขนาดก่อนอัปโหลด',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(String(reader.result || ''));
      setImageMime(file.type || 'image/png');
      setImageName(file.name);
      setFeedback(null);
    };
    reader.readAsDataURL(file);
  }

  async function handleExtractImage() {
    if (!imagePreview) return;
    setIsLoading(true);
    setFeedback(null);

    try {
      const res = await extractProductByImage({
        imageBase64: imagePreview,
        mimeType: imageMime,
        url: urlInput.trim(),
        platformHint: effectivePlatform,
        settings,
      });

      if (res.status === 'success' && res.data) {
        onExtracted(buildDraftFromResponse(res, 'image-ai', imagePreview), res.message);
        setImagePreview('');
        setImageName('');
        setUrlInput('');
      } else if (res.status === 'needs_ai_key') {
        setFeedback({
          type: 'warning',
          message: res.message,
          needsAiKey: true,
          partialDraft: buildDraftFromResponse(res, 'image-manual', imagePreview),
        });
      } else {
        setFeedback({
          type: 'warning',
          message: res.message || 'ไม่สามารถอ่านรูปภาพด้วย AI ได้',
          partialDraft: buildDraftFromResponse(res, 'image-manual', imagePreview),
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'เกิดข้อผิดพลาดในการส่งรูปภาพไปประมวลผล',
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section
      aria-label="เพิ่มข้อมูลสินค้าคู่แข่ง"
      className="surface-card rounded-3xl p-5 sm:p-6 transition-all"
    >
      {/* Header row + Segmented Control */}
      <div
        className={`flex flex-col md:flex-row md:items-center justify-between gap-4 ${
          collapsed ? '' : 'mb-5'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-[18px] font-semibold text-[#1C1917] tracking-tight">
                เพิ่มข้อมูลสินค้าคู่แข่ง
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FBF2EA] text-[#9A4728] border border-[#F0DEC9]">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                Smart Extract
              </span>
            </div>
            {!collapsed && (
              <p className="text-xs sm:text-[13px] text-[#665E55] mt-1 leading-relaxed">
                วางลิงก์สินค้า ก๊อปปี้ข้อความ หรืออัปโหลดแคปหน้าจอ — ระบบคัดแยกข้อมูลและคำนวณราคาต่อหน่วยให้ทันที
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
          {!collapsed && (
            <div
              role="tablist"
              aria-label="วิธีนำเข้าข้อมูลสินค้า"
              className="inline-flex p-1 rounded-2xl bg-[#F3EFE8] border border-[#EAE3D7]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'url'}
                onClick={() => {
                  setActiveTab('url');
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-[13px] font-medium transition-colors ${
                  activeTab === 'url'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#665E55] hover:text-[#1C1917]'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ลิงก์สินค้า</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'text'}
                onClick={() => {
                  setActiveTab('text');
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-[13px] font-medium transition-colors ${
                  activeTab === 'text'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#665E55] hover:text-[#1C1917]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>วางข้อความดิบ</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'image'}
                onClick={() => {
                  setActiveTab('image');
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-[13px] font-medium transition-colors ${
                  activeTab === 'image'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#665E55] hover:text-[#1C1917]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>แคปหน้าจอ</span>
              </button>
            </div>
          )}

          {productCount > 0 && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'แสดงแผงเพิ่มข้อมูลสินค้า' : 'ย่อแผงเพิ่มข้อมูลสินค้า'}
              className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium text-[#665E55] bg-[#FAF8F4] border border-[#EAE3D7] hover:bg-[#F3EFE8] hover:text-[#1C1917] transition-colors"
            >
              <span>{collapsed ? 'ขยายแผง' : 'ย่อแผง'}</span>
              {collapsed ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: URL INPUT (Unified Command Bar) */}
      {!collapsed && activeTab === 'url' && (
        <form onSubmit={handleExtractUrl} className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-1.5 rounded-2xl bg-[#FAF8F4] border border-[#E5DDD0] focus-within:bg-white focus-within:border-[#B85D3B] focus-within:ring-4 focus-within:ring-[#B85D3B]/10 transition-colors">
            <div className="relative flex-1 flex items-center">
              <Link2 className="w-4 h-4 text-[#665E55] absolute left-3.5 pointer-events-none" aria-hidden="true" />
              <label htmlFor="smart-url-input" className="sr-only">
                ลิงก์สินค้า Shopee หรือ TikTok Shop
              </label>
              <input
                id="smart-url-input"
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder="วางลิงก์สินค้า Shopee หรือ TikTok Shop..."
                className="w-full min-h-[42px] pl-10 pr-28 py-2.5 bg-transparent text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none"
              />
              {/* Auto-detected platform badge inside input */}
              <div className="absolute right-2 flex items-center gap-1.5">
                {detectedFromUrl ? (
                  <PlatformBadge platform={detectedFromUrl} size="sm" />
                ) : urlInput.trim() ? (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#F1ECE3] text-[#665E55]">
                    ตรวจจับอัตโนมัติ
                  </span>
                ) : null}
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !urlInput.trim()}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2.5 rounded-xl text-sm font-medium bg-[#221F1C] text-[#FAF8F4] hover:bg-[#35302B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-xs shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>กำลังดึงข้อมูล...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" aria-hidden="true" />
                  <span>ดึงข้อมูลสินค้า</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#665E55] px-1">
            <span className="flex items-center gap-1.5 flex-wrap">
              <span>รองรับ</span>
              <code className="px-1.5 py-0.5 rounded-md bg-[#F4F0E9] text-[#44403C] text-[11px]">shopee.co.th</code>
              <code className="px-1.5 py-0.5 rounded-md bg-[#F4F0E9] text-[#44403C] text-[11px]">shop.tiktok.com</code>
              <code className="px-1.5 py-0.5 rounded-md bg-[#F4F0E9] text-[#44403C] text-[11px]">vt.tiktok.com</code>
            </span>
            <button
              type="button"
              onClick={onOpenBookmarklet}
              className="inline-flex items-center gap-1.5 text-[#9A4728] hover:text-[#7E371C] font-medium transition-colors"
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>แนะนำ: ใช้ปุ่มดึง 1 คลิกจากหน้าสินค้าโดยตรง →</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: RAW TEXT SMART FALLBACK */}
      {!collapsed && activeTab === 'text' && (
        <form onSubmit={handleExtractText} className="space-y-3.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8">
              <label className="block text-xs font-medium text-[#5E574E] mb-1.5">
                ลิงก์สินค้าอ้างอิง (ไม่บังคับ)
              </label>
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://shopee.co.th/... หรือ https://shop.tiktok.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] placeholder:text-[#A59D92] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
              />
            </div>
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-[#5E574E] mb-1.5">
                แพลตฟอร์ม
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setManualPlatform('shopee')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-all ${
                    effectivePlatform === 'shopee'
                      ? 'bg-[#FFF3EE] text-[#CC4225] border-[#F0B8A6]'
                      : 'bg-[#FCFBF8] text-[#6E675E] border-[#E3DCD0] hover:bg-[#F5F1EA]'
                  }`}
                >
                  Shopee
                </button>
                <button
                  type="button"
                  onClick={() => setManualPlatform('tiktok')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-all ${
                    effectivePlatform === 'tiktok'
                      ? 'bg-[#26221E] text-white border-[#26221E]'
                      : 'bg-[#FCFBF8] text-[#6E675E] border-[#E3DCD0] hover:bg-[#F5F1EA]'
                  }`}
                >
                  TikTok Shop
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-medium text-[#5E574E]">
                วางข้อความที่ก๊อปปี้มาจากหน้าสินค้า (Ctrl+A / ลากคลุมรายละเอียดสินค้าแล้ววาง)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_SHOPEE_TEXT);
                    setManualPlatform('shopee');
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F5F1EA] hover:bg-[#ECE5D9] text-[#5C554C] font-medium transition-colors"
                >
                  ลองข้อความ Shopee
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_TIKTOK_TEXT);
                    setManualPlatform('tiktok');
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F5F1EA] hover:bg-[#ECE5D9] text-[#5C554C] font-medium transition-colors"
                >
                  ลองข้อความ TikTok
                </button>
              </div>
            </div>

            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="ตัวอย่าง: ชื่อสินค้า, ราคา ฿299 ฿499 ลด 40%, 500 กรัม, คะแนน 4.9, ขายแล้ว 1.2พัน ชิ้น, ส่งฟรี, ร้านค้า..."
              className="w-full p-4 rounded-2xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] placeholder:text-[#A59D92] focus:outline-none focus:border-[#B85D3B] focus:bg-white focus:ring-4 focus:ring-[#B85D3B]/10 transition-all resize-y"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#7D756B] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#B85D3B]" />
              {hasAiConfigured ? (
                <span>ใช้งาน AI ({settings.aiProvider.toUpperCase()}) + Smart Parser แกะข้อมูลอัตโนมัติ</span>
              ) : (
                <span>
                  ใช้งาน Smart Parser ภาษาไทยในตัว (ไม่ต้องใช้ API Key) —{' '}
                  <button
                    type="button"
                    onClick={() => onOpenSettings('ai')}
                    className="text-[#B85D3B] hover:underline font-medium"
                  >
                    เพิ่ม AI Key เพื่อความแม่นยำสูงสุด
                  </button>
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading || !rawText.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-medium bg-[#26221E] text-[#FAF8F4] hover:bg-[#3B352F] disabled:opacity-45 transition-all shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังแกะข้อมูล...</span>
                </>
              ) : (
                <>
                  <ClipboardPaste className="w-4 h-4" />
                  <span>แกะข้อมูลลงฟอร์ม</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: SCREENSHOT UPLOAD SMART FALLBACK */}
      {!collapsed && activeTab === 'image' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8">
              <label className="block text-xs font-medium text-[#5E574E] mb-1.5">
                ลิงก์สินค้าอ้างอิง (ไม่บังคับ)
              </label>
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://shopee.co.th/... หรือ https://shop.tiktok.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] placeholder:text-[#A59D92] focus:outline-none focus:border-[#B85D3B] focus:bg-white transition-all"
              />
            </div>
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-[#5E574E] mb-1.5">
                แพลตฟอร์ม
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setManualPlatform('shopee')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-all ${
                    effectivePlatform === 'shopee'
                      ? 'bg-[#FFF3EE] text-[#CC4225] border-[#F0B8A6]'
                      : 'bg-[#FCFBF8] text-[#6E675E] border-[#E3DCD0] hover:bg-[#F5F1EA]'
                  }`}
                >
                  Shopee
                </button>
                <button
                  type="button"
                  onClick={() => setManualPlatform('tiktok')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-all ${
                    effectivePlatform === 'tiktok'
                      ? 'bg-[#26221E] text-white border-[#26221E]'
                      : 'bg-[#FCFBF8] text-[#6E675E] border-[#E3DCD0] hover:bg-[#F5F1EA]'
                  }`}
                >
                  TikTok Shop
                </button>
              </div>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImageFile(f);
            }}
          />

          {!imagePreview ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleImageFile(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-[#B85D3B] bg-[#FDF6F2]'
                  : 'border-[#DDD5C7] bg-[#FCFBF8] hover:border-[#C5B9A7] hover:bg-[#F8F5EF]'
              }`}
            >
              <div className="w-11 h-11 rounded-2xl bg-[#F2EDE4] text-[#5E574E] flex items-center justify-center mx-auto mb-3">
                <Upload className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-[#1F1D1A]">
                คลิกเพื่ออัปโหลดรูปแคปหน้าจอสินค้า หรือลากไฟล์มาวางที่นี่
              </p>
              <p className="text-xs text-[#8A8277] mt-1">
                รองรับ PNG, JPG, WEBP หรือกด <kbd className="px-1.5 py-0.5 rounded bg-[#EFEAE1] text-[#423E38] font-mono text-[11px]">Ctrl/Cmd + V</kbd> เพื่อวางรูปภาพจาก Clipboard ได้ทันที
              </p>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-start gap-4 p-4 rounded-2xl bg-[#FCFBF8] border border-[#E5DED2]">
              <div className="relative shrink-0">
                <img
                  src={imagePreview}
                  alt="Product screenshot preview"
                  className="w-32 h-32 object-cover rounded-xl border border-[#E5DED2] bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    setImagePreview('');
                    setImageName('');
                    setFeedback(null);
                  }}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#26221E] text-white flex items-center justify-center hover:bg-[#B85D3B] transition-colors"
                  title="ลบรูปภาพ"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 min-w-0 space-y-2.5">
                <div>
                  <div className="text-sm font-medium text-[#1F1D1A] truncate">
                    {imageName || 'รูปภาพจาก Clipboard'}
                  </div>
                  <div className="text-xs text-[#7D756B] mt-0.5">
                    {hasAiConfigured
                      ? `พร้อมส่งให้ AI Vision (${settings.aiProvider.toUpperCase()}) แกะชื่อ ราคา ส่วนลด ขนาด และยอดขายอัตโนมัติ`
                      : 'ยังไม่ได้ใส่ AI API Key — สามารถตั้งค่า Gemini Key หรือเปิดฟอร์มกรอกควบคู่กับรูปภาพนี้ได้ทันที'}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={handleExtractImage}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-[#26221E] text-[#FAF8F4] hover:bg-[#3B352F] disabled:opacity-50 transition-all"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>กำลังวิเคราะห์รูปภาพ...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>ให้ AI แกะข้อมูลจากรูปภาพ</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onExtracted(
                        {
                          productName: '',
                          platform: effectivePlatform || 'shopee',
                          productUrl: urlInput.trim(),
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
                          category: '',
                          tags: [],
                          notes: '',
                          screenshotPreview: imagePreview,
                          source: 'image-manual',
                        },
                        'แนบรูปแคปหน้าจอไว้ด้านข้างฟอร์มแล้ว สามารถดูประกอบและกรอกข้อมูลได้เลย'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-white text-[#423E38] border border-[#E2DAD0] hover:bg-[#F5F1EA] transition-all"
                  >
                    <span>เปิดฟอร์มพร้อมดูรูปประกอบ</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SMART FALLBACK / STATUS FEEDBACK BANNER */}
      {!collapsed && feedback && (
        <div
          className={`mt-4 p-4 rounded-2xl border text-sm flex flex-col gap-3 ${
            feedback.type === 'error'
              ? 'bg-[#FDF4F2] border-[#F3D1C9] text-[#9E3520]'
              : 'bg-[#FBF6EC] border-[#EDDDC0] text-[#6B4E1E]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed text-xs sm:text-[13px]">{feedback.message}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pl-6">
            {activeTab === 'url' && (
              <>
                <button
                  type="button"
                  onClick={onOpenBookmarklet}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#B85D3B] text-white hover:bg-[#9F4C2D] transition-colors"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  ติดตั้งปุ่มดึง 1 คลิก (แนะนำ — ไม่โดนบล็อก)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('text');
                    setFeedback(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#26221E] text-white hover:bg-[#3A342E] transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  วางข้อความดิบ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('image');
                    setFeedback(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white text-[#1F1D1A] border border-[#E2D6C3] hover:bg-[#F8F4EC] transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  อัปโหลดแคปหน้าจอ
                </button>
              </>
            )}

            {feedback.needsAiKey && (
              <button
                type="button"
                onClick={() => onOpenSettings('ai')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#26221E] text-white hover:bg-[#3A342E] transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                ตั้งค่า Gemini / OpenAI API Key
              </button>
            )}

            {feedback.partialDraft && (
              <button
                type="button"
                onClick={() => {
                  onExtracted(
                    feedback.partialDraft!,
                    'เปิดฟอร์มจากข้อมูลเบื้องต้นแล้ว สามารถกรอกหรือแก้ไขข้อมูลที่เหลือได้เลย'
                  );
                  setFeedback(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-white text-[#423E38] border border-[#E2D6C3] hover:bg-[#F8F4EC] transition-colors"
              >
                <span>แก้ไขข้อมูลที่ได้ในฟอร์ม</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
