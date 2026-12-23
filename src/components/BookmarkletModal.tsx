import { useState, useEffect, useRef } from 'react';
import {
  X,
  Copy,
  Check,
  GripHorizontal,
  Sparkles,
  ExternalLink,
  Play,
  Bookmark,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import {
  buildBookmarkletCode,
  type BookmarkletClipPayload,
} from '../utils/bookmarklet';

interface BookmarkletModalProps {
  open: boolean;
  onClose: () => void;
  onSimulateClip: (payload: BookmarkletClipPayload) => void;
}

export function BookmarkletModal({
  open,
  onClose,
  onSimulateClip,
}: BookmarkletModalProps) {
  const [appOrigin, setAppOrigin] = useState(() => {
    if (typeof window === 'undefined') return 'http://localhost:5173';
    const basePath = window.location.pathname
      .replace(/\/index\.html$/i, '')
      .replace(/\/+$/, '');
    return `${window.location.origin}${basePath}`;
  });
  const [copied, setCopied] = useState(false);
  const anchorRef = useRef<HTMLAnchorElement>(null);

  const bookmarkletCode = buildBookmarkletCode(appOrigin);

  // Set javascript: href via ref to avoid React's security warning while keeping native drag-to-bookmarks working
  useEffect(() => {
    if (open && anchorRef.current) {
      anchorRef.current.setAttribute('href', bookmarkletCode);
    }
  }, [open, bookmarkletCode]);

  if (!open) return null;

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(bookmarkletCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  }

  function handleTestSimulation() {
    onClose();
    onSimulateClip({
      u: 'https://shopee.co.th/matcha-organic-uji-100g-i.8832104.99182312',
      t: 'มัทฉะออร์แกนิก แท้ 100% จากอุจิ ญี่ปุ่น เกรดพิธีการ 100 กรัม | Shopee Thailand',
      x: `มัทฉะออร์แกนิก แท้ 100% จากอุจิ ญี่ปุ่น เกรดพิธีการ 100 กรัม
4.9
1.2พัน
ratings
4.8พัน
ขายแล้ว
฿450
฿289
36% ส่วนลด
ส่งฟรี
Flash Sale
โค้ดส่วนลดของร้านค้า 30฿
Uji Tea House Official Store
ออนไลน์เมื่อ 4 นาที ที่ผ่านมา
แชทเลย
ดูร้านค้า`,
      specs: [
        { label: 'หมวดหมู่', value: 'Shopee > อาหารและเครื่องดื่ม > ชาและกาแฟ > ชาเขียว' },
        { label: 'ยี่ห้อ', value: 'Uji Tea House' },
        { label: 'น้ำหนัก', value: '100 กรัม' },
        { label: 'อายุการเก็บรักษา', value: '12 เดือน' },
        { label: 'ประเทศต้นกำเนิด', value: 'ญี่ปุ่น' },
        { label: 'ส่งจาก', value: 'จังหวัดกรุงเทพมหานคร' },
      ],
      desc: `มัทฉะออร์แกนิกแท้ 100% นำเข้าจากเมืองอุจิ ประเทศญี่ปุ่น
สีเขียวสด หอมละมุน ไม่ขมฝาด ไม่มีน้ำตาลและสารกันเสีย

วิธีชง: ตักผงมัทฉะ 2 กรัม เติมน้ำอุ่น 80°C ปริมาณ 60 มล. คนให้เข้ากัน

วิธีเก็บรักษา: ปิดซิปให้สนิท เก็บในที่แห้งและเย็น หลีกเลี่ยงแสงแดด`,
      ts: Date.now(),
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ติดตั้งปุ่มดึงข้อมูล 1 คลิก Bookmarklet"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-[#F8F5EF] rounded-3xl border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#EAE3D7] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size="md" />
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-[#1C1917]">
                ปุ่มดึงข้อมูล 1 คลิก (Bookmarklet)
              </h3>
              <p className="text-xs text-[#665E55]">
                ดึงข้อมูลจากหน้า Shopee / TikTok Shop ที่เปิดอยู่ได้ทันที ไม่ติด Anti-Bot / Login Wall
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง Bookmarklet"
            className="inline-flex items-center justify-center min-w-[38px] min-h-[38px] p-2 rounded-xl text-[#665E55] hover:text-[#1C1917] hover:bg-[#F4EFE7]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Draggable Bookmarklet Drop Zone */}
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-5 text-center space-y-3.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#FAF3EB] text-[#9A4728]">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              ลากปุ่มด้านล่างไปวางบนแถบ Bookmark ของเบราว์เซอร์
            </div>

            <div className="py-2">
              <a
                ref={anchorRef}
                onClick={(e) => {
                  e.preventDefault();
                }}
                draggable
                title="ลากปุ่มนี้ไปวางบนแถบ Bookmark ของ Chrome / Safari / Edge"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#221F1C] text-[#FAF8F4] font-semibold text-sm shadow-md hover:bg-[#35302B] transition-colors cursor-grab active:cursor-grabbing select-none"
              >
                <GripHorizontal className="w-4 h-4 text-[#B8AFA3]" aria-hidden="true" />
                <Bookmark className="w-4 h-4 text-[#E5845E]" aria-hidden="true" />
                <span>ส่งเข้า PriceLens</span>
              </a>
            </div>

            <p className="text-xs text-[#7D756B] max-w-md mx-auto leading-relaxed">
              คลิกค้างที่ปุ่มสีดำด้านบน แล้วลากขึ้นไปปล่อยบนแถบ <strong>Bookmarks Bar</strong> (กด{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-[#F2ECE3] text-[#423E38] font-mono text-[11px]">
                Cmd + Shift + B
              </kbd>{' '}
              บน Mac หรือ{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-[#F2ECE3] text-[#423E38] font-mono text-[11px]">
                Ctrl + Shift + B
              </kbd>{' '}
              บน Windows เพื่อเปิดแถบ Bookmark)
            </p>

            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#F4F0E9] text-[#423E38] hover:bg-[#EAE3D7] transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#2F6A47]" />
                    คัดลอกโค้ดแล้ว (นำไปวางในช่อง URL ของ Bookmark)
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    คัดลอกโค้ด Bookmarklet (สำหรับวางเอง)
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleTestSimulation}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white border border-[#E2DAD0] text-[#423E38] hover:bg-[#FAF8F4] transition-colors"
              >
                <Play className="w-3.5 h-3.5 text-[#B85D3B]" />
                จำลองการกดจากหน้า Shopee
              </button>
            </div>
          </div>

          {/* 3-Step Visual Guide */}
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-5 space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#8C8479]">
              วิธีใช้งานจริง (3 ขั้นตอน)
            </h4>
            <ol className="space-y-3 text-sm text-[#423E38]">
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#FAF3EB] text-[#B85D3B] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <div>
                  <div className="font-medium text-[#1F1D1A]">เปิดหน้าสินค้าคู่แข่งบน Shopee หรือ TikTok Shop</div>
                  <p className="text-xs text-[#7D756B] mt-0.5">
                    เปิดดูสินค้าตามปกติบน Chrome / Edge / Safari ที่คุณล็อกอินไว้อยู่แล้ว (รอให้ราคาและข้อมูลร้านโหลดเสร็จ)
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#FAF3EB] text-[#B85D3B] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <div>
                  <div className="font-medium text-[#1C1917]">คลิก Bookmark “ส่งเข้า PriceLens” 1 ครั้ง</div>
                  <p className="text-xs text-[#7D756B] mt-0.5">
                    Bookmarklet จะอ่านชื่อสินค้า <strong>รูปภาพสินค้า</strong> ราคาปกติ/โปรโมชั่น ส่วนลด ขนาด ยอดขาย รีวิว ชื่อร้าน, <strong>ข้อมูลจำเพาะของสินค้า</strong> และ <strong>รายละเอียดสินค้า</strong> จากหน้านั้นโดยตรง
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#FAF3EB] text-[#B85D3B] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <div>
                  <div className="font-medium text-[#1F1D1A]">ตรวจสอบความถูกต้องแล้วกด “บันทึกข้อมูล”</div>
                  <p className="text-xs text-[#7D756B] mt-0.5">
                    ระบบจะเปิดแท็บ PriceLens พร้อมกรอกข้อมูลทุกช่อง + คำนวณราคาต่อหน่วยให้อัตโนมัติทันที
                  </p>
                </div>
              </li>
            </ol>
          </div>

          {/* Target App URL Config */}
          <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 space-y-2">
            <label className="block text-xs font-medium text-[#423E38]">
              URL ของแอป PriceLens (ปลายทางที่ Bookmarklet จะส่งข้อมูลกลับมา)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={appOrigin}
                onChange={(e) => setAppOrigin(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-xs font-mono text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B]"
              />
              <span className="inline-flex items-center gap-1 text-[11px] text-[#837B70] shrink-0">
                <ExternalLink className="w-3.5 h-3.5" />
                อัปเดตปุ่มอัตโนมัติ
              </span>
            </div>
            <p className="text-[11px] text-[#8A8277]">
              หากย้ายไปรันบนพอร์ตอื่นหรือ Deploy ขึ้นเว็บจริง สามารถแก้ URL ตรงนี้แล้วลากปุ่มใหม่อีกครั้งได้เลย
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 bg-white border-t border-[#EAE3D7] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-sm font-medium bg-[#26221E] text-[#FAF8F4] hover:bg-[#3A342E]"
          >
            เข้าใจแล้ว
          </button>
        </div>
      </div>
    </div>
  );
}
