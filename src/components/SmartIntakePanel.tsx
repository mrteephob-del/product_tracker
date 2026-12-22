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
  Plus,
} from 'lucide-react';
import type { AppSettings, ExtractionResponse, Platform, ProductDraft } from '../types/product';
import { detectPlatformFromUrl } from '../utils/format';
import {
  extractProductByImage,
  extractProductByText,
  extractProductByUrl,
} from '../utils/api';
import { compressImageToDataUrl } from '../utils/image';
import { PlatformBadge } from './PlatformBadge';

type IntakeTab = 'url' | 'text' | 'image';

interface UploadedShot {
  id: string;
  dataUrl: string;
  mimeType: string;
  name: string;
}

interface SmartIntakePanelProps {
  settings: AppSettings;
  serverAiAvailable: boolean;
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

const MAX_SCREENSHOTS = 4;

export function SmartIntakePanel({
  settings,
  serverAiAvailable,
  onExtracted,
  onOpenSettings,
  onOpenBookmarklet,
}: SmartIntakePanelProps) {
  const [activeTab, setActiveTab] = useState<IntakeTab>('url');
  const [urlInput, setUrlInput] = useState('');
  const [rawText, setRawText] = useState('');
  const [manualPlatform, setManualPlatform] = useState<Platform | null>(null);
  const [screenshots, setScreenshots] = useState<UploadedShot[]>([]);
  const [useFirstAsCover, setUseFirstAsCover] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'info' | 'warning' | 'error';
    message: string;
    partialDraft?: ProductDraft | null;
    needsAiKey?: boolean;
    platform?: Platform;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const detectedFromUrl = detectPlatformFromUrl(urlInput);
  const effectivePlatform = detectedFromUrl || manualPlatform;
  const hasAiConfigured = Boolean(settings.aiApiKey.trim()) || serverAiAvailable;

  // Allow Ctrl/Cmd+V image paste when on screenshot tab (supports pasting multiple screenshots sequentially!)
  useEffect(() => {
    if (activeTab !== 'image') return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      if (files.length > 0) {
        handleImageFiles(files);
        e.preventDefault();
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [activeTab]);

  function buildDraftFromResponse(
    res: ExtractionResponse,
    fallbackSource: ProductDraft['source'],
    screenshotDataUrl?: string,
    coverThumbnailUrl?: string
  ): ProductDraft {
    const d = res.data || {};
    const finalImageUrl = d.imageUrl || coverThumbnailUrl || '';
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
      imageUrl: finalImageUrl,
      images:
        Array.isArray(d.images) && d.images.length > 0
          ? d.images
          : finalImageUrl
            ? [finalImageUrl]
            : [],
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
        const draft = buildDraftFromResponse(res, 'url');
        setFeedback({
          type: 'warning',
          message: res.message,
          partialDraft: draft,
          platform: draft.platform,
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

  function handleImageFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (incoming.length === 0) {
      setFeedback({
        type: 'error',
        message: 'กรุณาเลือกไฟล์รูปภาพ (PNG, JPG, WEBP)',
      });
      return;
    }

    for (const file of incoming) {
      if (file.size > 10 * 1024 * 1024) {
        setFeedback({
          type: 'error',
          message: `ไฟล์ ${file.name} ใหญ่เกิน 10MB กรุณาย่อขนาดก่อนอัปโหลด`,
        });
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        if (!dataUrl) return;
        setScreenshots((prev) => {
          if (prev.length >= MAX_SCREENSHOTS) return prev;
          return [
            ...prev,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              dataUrl,
              mimeType: file.type || 'image/png',
              name: file.name || 'รูปแคปหน้าจอ',
            },
          ];
        });
        setFeedback(null);
      };
      reader.readAsDataURL(file);
    }
  }

  function removeScreenshot(id: string) {
    setScreenshots((prev) => prev.filter((s) => s.id !== id));
  }

  async function buildCoverThumbIfEnabled(): Promise<string> {
    if (!useFirstAsCover || screenshots.length === 0) return '';
    try {
      return await compressImageToDataUrl(screenshots[0].dataUrl, 420, 0.75);
    } catch {
      return '';
    }
  }

  async function handleExtractImage() {
    if (screenshots.length === 0) return;
    setIsLoading(true);
    setFeedback(null);

    try {
      const coverThumb = await buildCoverThumbIfEnabled();
      const res = await extractProductByImage({
        images: screenshots.map((s) => ({
          base64: s.dataUrl,
          mimeType: s.mimeType,
        })),
        url: urlInput.trim(),
        platformHint: effectivePlatform,
        settings,
      });

      if (res.status === 'success' && res.data) {
        onExtracted(
          buildDraftFromResponse(res, 'image-ai', screenshots[0].dataUrl, coverThumb),
          res.message
        );
        setScreenshots([]);
        setUrlInput('');
      } else if (res.status === 'needs_ai_key') {
        setFeedback({
          type: 'warning',
          message: res.message,
          needsAiKey: true,
          partialDraft: buildDraftFromResponse(
            res,
            'image-manual',
            screenshots[0].dataUrl,
            coverThumb
          ),
        });
      } else {
        setFeedback({
          type: 'warning',
          message: res.message || 'ไม่สามารถอ่านรูปภาพด้วย AI ได้',
          partialDraft: buildDraftFromResponse(
            res,
            'image-manual',
            screenshots[0].dataUrl,
            coverThumb
          ),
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

  async function handleOpenManualWithScreenshots() {
    const coverThumb = await buildCoverThumbIfEnabled();
    onExtracted(
      {
        productName: '',
        platform: effectivePlatform || 'tiktok',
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
        imageUrl: coverThumb,
        images: coverThumb ? [coverThumb] : [],
        screenshotPreview: screenshots[0]?.dataUrl,
        source: 'image-manual',
      },
      'แนบรูปแคปหน้าจอไว้ด้านข้างฟอร์มแล้ว สามารถดูประกอบและกรอกข้อมูลได้เลย'
    );
  }

  const isTikTokFeedback =
    feedback?.platform === 'tiktok' || effectivePlatform === 'tiktok';

  return (
    <section className="bg-white rounded-3xl border border-[#E8E1D6] shadow-[0_2px_12px_rgba(31,29,26,0.03)] p-5 sm:p-7">
      {/* Header row + Segmented Control */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-semibold text-[#1F1D1A] tracking-tight">
              ดึงข้อมูลสินค้าคู่แข่ง
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#FAF3EB] text-[#B85D3B] border border-[#F0DEC9]">
              <Sparkles className="w-3 h-3" />
              Smart Extract
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#787066] mt-0.5">
            Shopee แนะนำปุ่มดึง 1 คลิก • TikTok Shop แนะนำอัปโหลดแคปหน้าจอจากแอปมือถือ (รองรับหลายรูป)
          </p>
        </div>

        {/* Segmented tabs */}
        <div className="inline-flex p-1 rounded-2xl bg-[#F4F0E9] border border-[#EAE3D7] self-start md:self-auto">
          <button
            type="button"
            onClick={() => {
              setActiveTab('url');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-medium transition-all ${
              activeTab === 'url'
                ? 'bg-white text-[#1F1D1A] shadow-xs'
                : 'text-[#6E675E] hover:text-[#1F1D1A]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>ลิงก์สินค้า</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('text');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-medium transition-all ${
              activeTab === 'text'
                ? 'bg-white text-[#1F1D1A] shadow-xs'
                : 'text-[#6E675E] hover:text-[#1F1D1A]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>วางข้อความดิบ</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('image');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-medium transition-all ${
              activeTab === 'image'
                ? 'bg-white text-[#1F1D1A] shadow-xs'
                : 'text-[#6E675E] hover:text-[#1F1D1A]'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>แคปหน้าจอ</span>
          </button>
        </div>
      </div>

      {/* TAB 1: URL INPUT */}
      {activeTab === 'url' && (
        <form onSubmit={handleExtractUrl} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-[#9C9488] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder="วางลิงก์สินค้า Shopee (shopee.co.th / shp.ee) หรือ TikTok Shop (vt.tiktok.com)..."
                className="w-full pl-11 pr-32 py-3.5 rounded-2xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] placeholder:text-[#A59D92] focus:outline-none focus:border-[#B85D3B] focus:bg-white focus:ring-4 focus:ring-[#B85D3B]/10 transition-all"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                {detectedFromUrl ? (
                  <PlatformBadge platform={detectedFromUrl} size="sm" />
                ) : urlInput.trim() ? (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#F3EFE8] text-[#837B70]">
                    ตรวจจับอัตโนมัติ
                  </span>
                ) : null}
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !urlInput.trim()}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-medium bg-[#26221E] text-[#FAF8F4] hover:bg-[#3B352F] disabled:opacity-45 disabled:cursor-not-allowed transition-all shadow-xs shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังดึงข้อมูล...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>ดึงข้อมูลสินค้า</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8A8277] px-1">
            <span>
              Shopee (เว็บ):{' '}
              <button
                type="button"
                onClick={onOpenBookmarklet}
                className="text-[#B85D3B] hover:underline font-medium"
              >
                ใช้ปุ่มดึง 1 คลิก
              </button>{' '}
              • TikTok Shop (แอปมือถือ):{' '}
              <button
                type="button"
                onClick={() => {
                  setManualPlatform('tiktok');
                  setActiveTab('image');
                }}
                className="text-[#B85D3B] hover:underline font-medium"
              >
                อัปโหลดแคปหน้าจอ + AI
              </button>
            </span>
          </div>
        </form>
      )}

      {/* TAB 2: RAW TEXT SMART FALLBACK */}
      {activeTab === 'text' && (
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
                placeholder="https://shopee.co.th/... หรือ https://vt.tiktok.com/..."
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

      {/* TAB 3: MULTI-SCREENSHOT UPLOAD (IDEAL FOR TIKTOK SHOP MOBILE APP) */}
      {activeTab === 'image' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8">
              <label className="block text-xs font-medium text-[#5E574E] mb-1.5">
                ลิงก์สินค้าอ้างอิง (วางลิงก์แชร์จาก TikTok / Shopee ได้)
              </label>
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://vt.tiktok.com/... หรือ https://shopee.co.th/..."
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
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                handleImageFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />

          {screenshots.length === 0 ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  handleImageFiles(e.dataTransfer.files);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-[#B85D3B] bg-[#FDF6F2]'
                  : 'border-[#DDD5C7] bg-[#FCFBF8] hover:border-[#C5B9A7] hover:bg-[#F8F5EF]'
              }`}
            >
              <div className="w-11 h-11 rounded-2xl bg-[#F2EDE4] text-[#5E574E] flex items-center justify-center mx-auto mb-3">
                <Upload className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-[#1F1D1A]">
                อัปโหลดแคปหน้าจอจาก TikTok Shop / Shopee (เลือกได้สูงสุด {MAX_SCREENSHOTS} รูปพร้อมกัน)
              </p>
              <p className="text-xs text-[#8A8277] mt-1">
                เช่น รูปที่ 1 หน้าราคา/ยอดขาย + รูปที่ 2 หน้ารายละเอียด/สเปก — AI จะอ่านรวมกันเป็นรายการเดียว
              </p>
              <p className="text-[11px] text-[#9C9488] mt-1.5">
                รองรับ PNG, JPG, WEBP หรือกด{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-[#EFEAE1] text-[#423E38] font-mono text-[11px]">
                  Ctrl/Cmd + V
                </kbd>{' '}
                วางรูปจาก Clipboard ได้ทันที
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#FCFBF8] border border-[#E5DED2] space-y-4">
              {/* Thumbnails Grid */}
              <div className="flex flex-wrap items-center gap-3">
                {screenshots.map((shot, idx) => (
                  <div key={shot.id} className="relative group">
                    <img
                      src={shot.dataUrl}
                      alt={`Screenshot ${idx + 1}`}
                      className="w-24 h-28 object-cover rounded-xl border border-[#E5DED2] bg-white"
                    />
                    <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-[#1F1D1A]/75 text-white text-[10px] font-medium">
                      รูปที่ {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeScreenshot(shot.id)}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#26221E] text-white flex items-center justify-center hover:bg-[#B85D3B] transition-colors"
                      title="ลบรูปนี้"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {screenshots.length < MAX_SCREENSHOTS && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-24 h-28 rounded-xl border-2 border-dashed border-[#DDD5C7] bg-white hover:border-[#B85D3B] hover:bg-[#FDF8F4] text-[#7D756B] hover:text-[#B85D3B] flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors"
                  >
                    <Plus className="w-5 h-5" />
                    <span>เพิ่มรูป</span>
                    <span className="text-[10px] text-[#9C9488]">
                      ({screenshots.length}/{MAX_SCREENSHOTS})
                    </span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EFEAE1]">
                <label className="inline-flex items-center gap-2 text-xs text-[#5E574E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useFirstAsCover}
                    onChange={(e) => setUseFirstAsCover(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#26221E]"
                  />
                  <span>ใช้รูปที่ 1 เป็นภาพปกในตาราง (ย่อขนาดอัตโนมัติ)</span>
                </label>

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
                        <span>กำลังวิเคราะห์ {screenshots.length} รูป...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>
                          ให้ AI แกะข้อมูล ({screenshots.length} รูป)
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenManualWithScreenshots}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium bg-white text-[#423E38] border border-[#E2DAD0] hover:bg-[#F5F1EA] transition-all"
                  >
                    <span>เปิดฟอร์มพร้อมดูรูปประกอบ</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {!hasAiConfigured && (
                <div className="text-xs text-[#7D5636] bg-[#FAF3EB] border border-[#EFE0CE] rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    ยังไม่ได้ใส่ Gemini API Key (ฟรี) สำหรับอ่านรูปอัตโนมัติ
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenSettings('ai')}
                    className="inline-flex items-center gap-1 font-semibold text-[#B85D3B] hover:underline"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    ตั้งค่า Gemini Key เลย →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SMART FALLBACK / STATUS FEEDBACK BANNER */}
      {feedback && (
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
            {activeTab === 'url' && isTikTokFeedback && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setManualPlatform('tiktok');
                    setActiveTab('image');
                    setFeedback(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium bg-[#B85D3B] text-white hover:bg-[#9F4C2D] transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  อัปโหลดแคปหน้าจอ + AI (แนะนำสำหรับ TikTok Shop)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setManualPlatform('tiktok');
                    setActiveTab('text');
                    setFeedback(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#26221E] text-white hover:bg-[#3A342E] transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  วางข้อความดิบ
                </button>
              </>
            )}

            {activeTab === 'url' && !isTikTokFeedback && (
              <>
                <button
                  type="button"
                  onClick={onOpenBookmarklet}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#B85D3B] text-white hover:bg-[#9F4C2D] transition-colors"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  ติดตั้งปุ่มดึง 1 คลิก (แนะนำสำหรับ Shopee)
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
                ตั้งค่า Gemini API Key (ฟรี)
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
                <span>กรอกข้อมูลเองในฟอร์ม</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
