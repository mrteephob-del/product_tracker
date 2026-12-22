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
  Sparkles,
  Bookmark,
} from 'lucide-react';
import type { AppSettings } from '../types/product';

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

  return (
    <header className="sticky top-0 z-30 bg-[#FAF8F4]/90 backdrop-blur-md border-b border-[#E8E1D6]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#26221E] text-[#FAF8F4] flex items-center justify-center shadow-xs shrink-0">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4.5 4.5" strokeLinecap="round" />
              <path d="M8.5 11.5l1.8 1.8 3.5-4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] sm:text-base font-semibold tracking-tight text-[#1F1D1A] truncate">
                PriceLens
              </h1>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#F1ECE3] text-[#6B6359]">
                Competitor Tracker
              </span>
            </div>
            <p className="text-[11px] text-[#837B70] hidden sm:block">
              เปรียบเทียบราคาคู่แข่ง Shopee &amp; TikTok Shop
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* 1-Click Bookmarklet Button */}
          <button
            type="button"
            onClick={onOpenBookmarklet}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs font-medium bg-[#FAF3EB] text-[#9E492A] border border-[#EED9C4] hover:bg-[#F5E8D9] transition-colors"
            title="ติดตั้งปุ่ม Bookmarklet เพื่อดึงข้อมูลจากหน้า Shopee / TikTok Shop ใน 1 คลิก"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">ดึง 1 คลิก</span>
          </button>

          {/* Status pill for AI */}
          <button
            type="button"
            onClick={() => onOpenSettings('ai')}
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              hasAi
                ? 'bg-[#F3F8F4] text-[#2F6A47] border-[#D4E7DA] hover:bg-[#E9F3EC]'
                : 'bg-white text-[#736C62] border-[#E6DFD5] hover:bg-[#F5F1EA]'
            }`}
            title="ตั้งค่า AI สำหรับแกะข้อมูลจากข้อความและรูปแคปหน้าจอ"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{hasAi ? 'AI พร้อมใช้งาน' : 'ตั้งค่า AI'}</span>
          </button>

          {/* Export / Sync Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setExportOpen((o) => !o)}
              disabled={productCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white text-[#1F1D1A] border border-[#E4DDD2] hover:bg-[#F6F2EB] disabled:opacity-50 transition-colors shadow-[0_1px_2px_rgba(31,29,26,0.03)]"
            >
              {isSyncingSheets ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#B85D3B]" />
              ) : (
                <Download className="w-4 h-4 text-[#6B6359]" />
              )}
              <span className="hidden sm:inline">ส่งออกข้อมูล</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#8A8277]" />
            </button>

            {exportOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#E6DFD4] shadow-lg shadow-[#1F1D1A]/8 p-1.5 z-40">
                <div className="px-3 py-1.5 text-[11px] font-medium text-[#8C8479] uppercase tracking-wider">
                  ดาวน์โหลดไฟล์ ({productCount} รายการ)
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onExportExcel();
                    setExportOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#1F1D1A] hover:bg-[#F8F5F0] transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4 text-[#2F6A47]" />
                  <div>
                    <div className="font-medium leading-tight">Export to Excel (.xlsx)</div>
                    <div className="text-[11px] text-[#837B70]">จัดคอลัมน์พร้อมใช้งานทันที</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportCsv();
                    setExportOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#1F1D1A] hover:bg-[#F8F5F0] transition-colors"
                >
                  <FileText className="w-4 h-4 text-[#B85D3B]" />
                  <div>
                    <div className="font-medium leading-tight">Export to CSV (.csv)</div>
                    <div className="text-[11px] text-[#837B70]">รองรับภาษาไทย UTF-8 BOM</div>
                  </div>
                </button>

                <div className="my-1.5 border-t border-[#EFEAE2]" />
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
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#1F1D1A] hover:bg-[#F8F5F0] transition-colors"
                  >
                    <CloudUpload className="w-4 h-4 text-[#2F6A47]" />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium leading-tight flex items-center gap-1.5">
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
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-sm text-[#1F1D1A] hover:bg-[#F8F5F0] transition-colors"
                  >
                    <CloudUpload className="w-4 h-4 text-[#736C62]" />
                    <div>
                      <div className="font-medium leading-tight">ตั้งค่า Google Sheets</div>
                      <div className="text-[11px] text-[#837B70]">รองรับ Apps Script / Webhook</div>
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Settings */}
          <button
            type="button"
            onClick={() => onOpenSettings('sheets')}
            className="inline-flex items-center justify-center p-2 sm:px-3 sm:py-2 rounded-xl text-xs sm:text-sm font-medium bg-white text-[#423E38] border border-[#E4DDD2] hover:bg-[#F6F2EB] transition-colors relative"
            title="ตั้งค่า Google Sheets, AI API และจัดการข้อมูล"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden lg:inline ml-1.5">ตั้งค่า</span>
            {hasSheets && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#2F6A47] ring-2 ring-[#FAF8F4]" />
            )}
          </button>

          {/* Add manually */}
          <button
            type="button"
            onClick={onManualAdd}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-[#26221E] text-[#FAF8F4] hover:bg-[#3A342E] transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">เพิ่มสินค้า</span>
          </button>
        </div>
      </div>
    </header>
  );
}
