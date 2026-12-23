import { useState, useRef, useEffect } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  Settings,
  ChevronDown,
  CloudUpload,
  CheckCircle2,
  Loader2,
  Bookmark,
} from 'lucide-react';
import type { AppSettings } from '../types/product';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  productCount: number;
  settings: AppSettings;
  serverAiAvailable: boolean;
  isSyncingSheets: boolean;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onSyncSheets: () => void;
  onOpenSettings: (tab?: 'sheets' | 'ai' | 'data') => void;
  onOpenBookmarklet: () => void;
  onManualAdd: () => void;
}

export function Header({
  productCount,
  settings,
  serverAiAvailable,
  isSyncingSheets,
  onExportExcel,
  onExportCsv,
  onSyncSheets,
  onOpenSettings,
  onOpenBookmarklet,
  onManualAdd,
}: HeaderProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasAi = Boolean(settings.aiApiKey.trim()) || serverAiAvailable;
  const hasSheets = Boolean(settings.sheetsWebhookUrl.trim());
  const hasIntegrations = hasAi || hasSheets;

  return (
    <header className="sticky top-0 z-30 bg-[#F8F5EF]/85 backdrop-blur-xl border-b border-[#EAE3D7]/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[68px] flex items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[17px] sm:text-[18px] font-bold tracking-tight text-[#1C1917] truncate">
                Price<span className="text-[#B85D3B]">Lens</span>
              </h1>
              {productCount > 0 ? (
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full bg-white text-[#6B6359] border border-[#EAE3D7] tabular-nums">
                  {productCount} รายการ
                </span>
              ) : (
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#F1ECE3] text-[#78716C]">
                  Competitor Tracker
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#8A8177] hidden sm:block leading-tight mt-0.5">
              เก็บและวิเคราะห์ราคาคู่แข่ง Shopee &amp; TikTok Shop
            </p>
          </div>
        </div>

        {/* Streamlined Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* 1-Click Bookmarklet Pill */}
          <button
            type="button"
            onClick={onOpenBookmarklet}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-medium bg-[#FBF2EA] text-[#9E492A] border border-[#EED7C3] hover:bg-[#F7E8DA] active:scale-[0.98] transition-all"
            title="ติดตั้งปุ่ม Bookmarklet เพื่อดึงข้อมูลจากหน้า Shopee / TikTok Shop ใน 1 คลิก"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">ดึง 1 คลิก</span>
          </button>

          {/* Export / Sync Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setExportOpen((o) => !o)}
              disabled={productCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-medium bg-white text-[#292524] border border-[#E6DFD4] hover:bg-[#FAF7F2] hover:border-[#D9CFC0] disabled:opacity-45 active:scale-[0.98] transition-all shadow-[0_1px_2px_rgba(28,25,23,0.03)]"
            >
              {isSyncingSheets ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B85D3B]" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#78716C]" />
              )}
              <span className="hidden sm:inline">ส่งออก</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#A8A29E]" />
            </button>

            {exportOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#E6DFD4] shadow-xl shadow-[#1C1917]/10 p-1.5 z-40 animate-modal-in">
                <div className="px-3 py-1.5 text-[11px] font-medium text-[#8C8479] uppercase tracking-wider">
                  ดาวน์โหลดไฟล์ ({productCount} รายการ)
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onExportExcel();
                    setExportOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#1C1917] hover:bg-[#FAF7F2] transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#EEF7F1] text-[#2F6A47] flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-medium leading-tight text-[13px]">Excel (.xlsx)</div>
                    <div className="text-[11px] text-[#837B70]">จัดคอลัมน์พร้อมใช้งานทันที</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportCsv();
                    setExportOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#1C1917] hover:bg-[#FAF7F2] transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#FDF3EC] text-[#B85D3B] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-medium leading-tight text-[13px]">CSV (.csv)</div>
                    <div className="text-[11px] text-[#837B70]">รองรับภาษาไทย UTF-8 BOM</div>
                  </div>
                </button>

                <div className="my-1.5 border-t border-[#F1ECE3]" />
                <div className="px-3 py-1 text-[11px] font-medium text-[#8C8479] uppercase tracking-wider">
                  เชื่อมต่อ Google Sheets
                </div>
                {hasSheets ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSyncSheets();
                      setExportOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#1C1917] hover:bg-[#FAF7F2] transition-colors"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#EEF7F1] text-[#2F6A47] flex items-center justify-center shrink-0">
                      <CloudUpload className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium leading-tight text-[13px] flex items-center gap-1.5">
                        ส่งเข้า Google Sheets
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#2F6A47]" />
                      </div>
                      <div className="text-[11px] text-[#837B70] truncate">
                        ซิงก์ผ่าน Webhook ที่ตั้งค่าไว้
                      </div>
                    </div>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenSettings('sheets');
                      setExportOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#1C1917] hover:bg-[#FAF7F2] transition-colors"
                  >
                    <div className="w-8 h-8 rounded-lg bg-[#F4F0E9] text-[#78716C] flex items-center justify-center shrink-0">
                      <CloudUpload className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-medium leading-tight text-[13px]">ตั้งค่า Google Sheets</div>
                      <div className="text-[11px] text-[#837B70]">รองรับ Apps Script / Webhook</div>
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Unified Settings (AI + Sheets + Data) */}
          <button
            type="button"
            onClick={() => onOpenSettings(hasSheets ? 'sheets' : 'ai')}
            className="inline-flex items-center justify-center p-2 sm:px-3 sm:py-2 rounded-xl text-xs sm:text-[13px] font-medium bg-white text-[#44403C] border border-[#E6DFD4] hover:bg-[#FAF7F2] hover:border-[#D9CFC0] active:scale-[0.98] transition-all relative shadow-[0_1px_2px_rgba(28,25,23,0.03)]"
            title={
              hasAi || hasSheets
                ? `ตั้งค่า (${[hasAi && 'AI พร้อมใช้', hasSheets && 'Sheets เชื่อมแล้ว'].filter(Boolean).join(' • ')})`
                : 'ตั้งค่า AI, Google Sheets และจัดการข้อมูล'
            }
          >
            <Settings className="w-4 h-4 text-[#78716C]" />
            <span className="hidden md:inline ml-1.5">ตั้งค่า</span>
            {hasIntegrations && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2F6A47] ring-2 ring-[#F8F5EF]" />
            )}
          </button>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={onManualAdd}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-[13px] font-medium bg-[#221F1C] text-[#FAF8F4] hover:bg-[#35302B] active:scale-[0.98] transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">เพิ่มสินค้า</span>
          </button>
        </div>
      </div>
    </header>
  );
}
