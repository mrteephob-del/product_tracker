import { useState, useEffect } from 'react';
import {
  X,
  CloudUpload,
  Sparkles,
  Database,
  Copy,
  Check,
  Trash2,
  Loader2,
  Download,
  Upload,
} from 'lucide-react';
import type { AppSettings, CompetitorProduct } from '../types/product';
import { GOOGLE_APPS_SCRIPT_TEMPLATE } from '../utils/export';
import { formatDateTimeThai } from '../utils/format';

interface SettingsModalProps {
  open: boolean;
  initialTab: 'sheets' | 'ai' | 'data';
  settings: AppSettings;
  serverAiAvailable: boolean;
  products: CompetitorProduct[];
  isSyncingSheets: boolean;
  onClose: () => void;
  onSaveSettings: (settings: AppSettings) => void;
  onSyncSheets: (overrideSettings?: AppSettings) => void;
  onClearAllData: () => void;
  onImportJson: (products: CompetitorProduct[]) => void;
}

export function SettingsModal({
  open,
  initialTab,
  settings,
  serverAiAvailable,
  products,
  isSyncingSheets,
  onClose,
  onSaveSettings,
  onSyncSheets,
  onClearAllData,
  onImportJson,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'sheets' | 'ai' | 'data'>(initialTab);
  const [local, setLocal] = useState<AppSettings>(settings);
  const [copiedScript, setCopiedScript] = useState(false);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    setLocal(settings);
  }, [settings, open]);

  if (!open) return null;

  async function handleCopyScript() {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // ignore
    }
  }

  function handleSaveAndClose(e: React.FormEvent) {
    e.preventDefault();
    onSaveSettings(local);
    onClose();
  }

  function handleExportJsonBackup() {
    const blob = new Blob([JSON.stringify(products, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pricelens-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '[]'));
        if (!Array.isArray(parsed)) {
          setImportError('รูปแบบไฟล์ JSON ไม่ถูกต้อง (ต้องเป็นรายการสินค้า)');
          return;
        }
        onImportJson(parsed);
        onClose();
      } catch {
        setImportError('ไม่สามารถอ่านไฟล์ JSON ได้');
      }
    };
    reader.readAsText(file);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ตั้งค่าและเชื่อมต่อระบบ"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-[#F8F5EF] rounded-3xl border border-[#E5DDD0] shadow-2xl flex flex-col overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#EAE3D7] flex items-center justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-[#1F1D1A]">
              ตั้งค่าและเชื่อมต่อระบบ
            </h3>
            <p className="text-xs text-[#7D756B]">
              Google Sheets Webhook, AI API สำหรับ Smart Fallback และจัดการข้อมูล Local Storage
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#7D756B] hover:text-[#1F1D1A] hover:bg-[#F4EFE7]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-5 sm:px-6 pt-4 bg-[#FAF8F4]">
          <div className="inline-flex p-1 rounded-2xl bg-[#EFEAE1] border border-[#E6DFD4]">
            <button
              type="button"
              onClick={() => setTab('sheets')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
                tab === 'sheets'
                  ? 'bg-white text-[#1F1D1A] shadow-xs'
                  : 'text-[#6B6359] hover:text-[#1F1D1A]'
              }`}
            >
              <CloudUpload className="w-3.5 h-3.5" />
              Google Sheets
            </button>
            <button
              type="button"
              onClick={() => setTab('ai')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
                tab === 'ai'
                  ? 'bg-white text-[#1F1D1A] shadow-xs'
                  : 'text-[#6B6359] hover:text-[#1F1D1A]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Smart Fallback
            </button>
            <button
              type="button"
              onClick={() => setTab('data')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all ${
                tab === 'data'
                  ? 'bg-white text-[#1F1D1A] shadow-xs'
                  : 'text-[#6B6359] hover:text-[#1F1D1A]'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              ข้อมูลในเครื่อง
            </button>
          </div>
        </div>

        {/* Body */}
        <form
          id="settings-form"
          onSubmit={handleSaveAndClose}
          className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4"
        >
          {/* TAB 1: GOOGLE SHEETS */}
          {tab === 'sheets' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                    Google Apps Script Web App URL / Webhook Endpoint
                  </label>
                  <input
                    type="url"
                    value={local.sheetsWebhookUrl}
                    onChange={(e) =>
                      setLocal((s) => ({ ...s, sheetsWebhookUrl: e.target.value }))
                    }
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                    Secret Token (ไม่บังคับ — ใช้ยืนยันตัวตนกับ Webhook)
                  </label>
                  <input
                    type="password"
                    value={local.sheetsSecret}
                    onChange={(e) =>
                      setLocal((s) => ({ ...s, sheetsSecret: e.target.value }))
                    }
                    placeholder="ตั้งค่าให้ตรงกับ SECRET_TOKEN ใน Apps Script"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F2ECE3]">
                  <div className="text-xs text-[#7D756B]">
                    {local.lastSyncedAt
                      ? `ซิงก์ล่าสุด: ${formatDateTimeThai(local.lastSyncedAt)}`
                      : 'ยังไม่เคยซิงก์ข้อมูลไปยัง Google Sheets'}
                  </div>
                  <button
                    type="button"
                    disabled={!local.sheetsWebhookUrl.trim() || isSyncingSheets}
                    onClick={() => {
                      onSaveSettings(local);
                      onSyncSheets(local);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-[#2F6A47] text-white hover:bg-[#26573A] disabled:opacity-45 transition-colors"
                  >
                    {isSyncingSheets ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CloudUpload className="w-3.5 h-3.5" />
                    )}
                    ส่งข้อมูล {products.length} รายการไป Google Sheets
                  </button>
                </div>
              </div>

              {/* Apps Script Template */}
              <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-[#1F1D1A]">
                      โค้ด Google Apps Script พร้อมใช้งาน (Code.gs)
                    </h4>
                    <p className="text-xs text-[#7D756B] mt-0.5">
                      นำไปวางใน Google Sheets → Extensions → Apps Script แล้ว Deploy เป็น Web App
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#F4F0E9] text-[#423E38] hover:bg-[#EAE3D7] shrink-0"
                  >
                    {copiedScript ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#2F6A47]" />
                        คัดลอกแล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        คัดลอกโค้ด
                      </>
                    )}
                  </button>
                </div>

                <pre className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#EAE3D7] text-[11px] leading-relaxed text-[#423E38] overflow-x-auto max-h-56 font-mono">
                  {GOOGLE_APPS_SCRIPT_TEMPLATE}
                </pre>
              </div>
            </div>
          )}

          {/* TAB 2: AI CONFIG */}
          {tab === 'ai' && (
            <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-[#FAF5EE] border border-[#EDE1D0] text-xs text-[#6B5A48] leading-relaxed">
                <strong>หมายเหตุ:</strong> การวางข้อความดิบทำงานได้ทันทีด้วย Smart Parser ในตัวโดยไม่ต้องใส่ Key
                แต่หากต้องการให้ <strong>AI อ่านรูปภาพแคปหน้าจอสินค้า (Screenshot Vision)</strong> อัตโนมัติ
                สามารถระบุ Gemini API Key หรือ OpenAI API Key ด้านล่าง (เก็บเฉพาะในเบราว์เซอร์ของคุณ)
              </div>

              {serverAiAvailable && (
                <div className="p-3 rounded-xl bg-[#F2F8F3] border border-[#D4E7DA] text-xs text-[#2F6A47]">
                  ตรวจพบ API Key ในไฟล์ <code className="font-mono">.env</code> ของเซิร์ฟเวอร์แล้ว (ใช้งานได้ทันทีโดยไม่ต้องกรอกซ้ำ)
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                  ผู้ให้บริการ AI
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setLocal((s) => ({
                        ...s,
                        aiProvider: 'gemini',
                        aiModel: 'gemini-2.5-flash',
                      }))
                    }
                    className={`p-3 rounded-xl border text-left transition-all ${
                      local.aiProvider === 'gemini'
                        ? 'bg-[#FAF5EE] border-[#B85D3B] text-[#1F1D1A]'
                        : 'bg-[#FCFBF8] border-[#E3DCD0] text-[#6B6359]'
                    }`}
                  >
                    <div className="text-xs font-semibold">Google Gemini</div>
                    <div className="text-[11px] text-[#837B70] mt-0.5">
                      แนะนำ (gemini-2.5-flash)
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLocal((s) => ({
                        ...s,
                        aiProvider: 'openai',
                        aiModel: 'gpt-4o-mini',
                      }))
                    }
                    className={`p-3 rounded-xl border text-left transition-all ${
                      local.aiProvider === 'openai'
                        ? 'bg-[#FAF5EE] border-[#B85D3B] text-[#1F1D1A]'
                        : 'bg-[#FCFBF8] border-[#E3DCD0] text-[#6B6359]'
                    }`}
                  >
                    <div className="text-xs font-semibold">OpenAI</div>
                    <div className="text-[11px] text-[#837B70] mt-0.5">
                      Vision &amp; JSON (gpt-4o-mini)
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                  API Key
                </label>
                <input
                  type="password"
                  value={local.aiApiKey}
                  onChange={(e) => setLocal((s) => ({ ...s, aiApiKey: e.target.value }))}
                  placeholder={
                    local.aiProvider === 'gemini' ? 'AIzaSy...' : 'sk-proj-...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#423E38] mb-1.5">
                  Model Name
                </label>
                <input
                  type="text"
                  value={local.aiModel}
                  onChange={(e) => setLocal((s) => ({ ...s, aiModel: e.target.value }))}
                  placeholder={
                    local.aiProvider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FCFBF8] border border-[#E3DCD0] text-sm text-[#1F1D1A] focus:outline-none focus:border-[#B85D3B] focus:bg-white"
                />
              </div>
            </div>
          )}

          {/* TAB 3: LOCAL STORAGE DATA */}
          {tab === 'data' && (
            <div className="bg-white rounded-2xl border border-[#E8E1D6] p-4 sm:p-5 space-y-4">
              <div className="text-xs text-[#736C62] leading-relaxed">
                ข้อมูลสินค้าทั้งหมด ({products.length} รายการ) ถูกจัดเก็บไว้ใน{' '}
                <code className="px-1.5 py-0.5 rounded bg-[#F4F0E9] text-[#423E38]">
                  LocalStorage
                </code>{' '}
                ของเบราว์เซอร์นี้ คุณสามารถสำรองข้อมูลเป็น JSON หรือนำเข้าข้อมูลกลับมาใช้งานได้
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleExportJsonBackup}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-[#F5F1EA] text-[#1F1D1A] hover:bg-[#ECE5D9] transition-colors"
                >
                  <Download className="w-4 h-4" />
                  สำรองข้อมูล (Export JSON)
                </button>

                <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium bg-[#F5F1EA] text-[#1F1D1A] hover:bg-[#ECE5D9] transition-colors cursor-pointer">
                  <Upload className="w-4 h-4" />
                  นำเข้าข้อมูล (Import JSON)
                  <input
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </label>
              </div>

              {importError && (
                <p className="text-xs text-[#C84B31]">{importError}</p>
              )}

              <div className="pt-3 border-t border-[#F2ECE3] flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('ต้องการลบข้อมูลสินค้าทั้งหมดใช่หรือไม่?')) {
                      onClearAllData();
                      onClose();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#FDF3F1] border border-[#F3D1C9] text-[#B83B22] hover:bg-[#FAE6E2]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  ล้างข้อมูลทั้งหมด
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 bg-white border-t border-[#EAE3D7] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-[#5E574E] bg-[#F5F1EA] hover:bg-[#ECE5D9]"
          >
            ปิด
          </button>
          <button
            type="submit"
            form="settings-form"
            className="px-5 py-2 rounded-xl text-sm font-medium bg-[#26221E] text-[#FAF8F4] hover:bg-[#3A342E]"
          >
            บันทึกการตั้งค่า
          </button>
        </div>
      </div>
    </div>
  );
}
