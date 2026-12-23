import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { CheckCircle2, AlertCircle, X, Loader2 } from 'lucide-react';
import type {
  AppSettings,
  CompetitorProduct,
  Platform,
  ProductDraft,
} from './types/product';
import {
  loadProducts,
  loadSettings,
  saveProducts,
  saveSettings,
} from './utils/storage';
import { exportToCsv, exportToExcel } from './utils/export';
import {
  checkApiHealth,
  extractProductByText,
  syncProductsToGoogleSheets,
} from './utils/api';
import {
  parseBookmarkletHash,
  type BookmarkletClipPayload,
} from './utils/bookmarklet';
import { createSnapshot, findMatchingProduct } from './utils/history';
import { Header } from './components/Header';
import { SmartIntakePanel } from './components/SmartIntakePanel';
import { SummaryStats } from './components/SummaryStats';
import { ProductTable } from './components/ProductTable';
import { ProductFormModal } from './components/ProductFormModal';
import { CompareModal } from './components/CompareModal';
import { SettingsModal } from './components/SettingsModal';
import { BookmarkletModal } from './components/BookmarkletModal';
import { HistoryModal } from './components/HistoryModal';
import { RefreshQueueModal } from './components/RefreshQueueModal';
import { BrandLogo } from './components/BrandLogo';

interface ToastState {
  id: number;
  type: 'success' | 'error';
  message: string;
}

export default function App() {
  const [products, setProducts] = useState<CompetitorProduct[]>(() => loadProducts());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [serverAiAvailable, setServerAiAvailable] = useState(false);

  const [activeDraft, setActiveDraft] = useState<ProductDraft | null>(null);
  const [matchedProductId, setMatchedProductId] = useState<string | null>(null);
  const [draftBanner, setDraftBanner] = useState('');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [compareOpen, setCompareOpen] = useState(false);
  const [historyProductId, setHistoryProductId] = useState<string | null>(null);
  const [refreshQueueOpen, setRefreshQueueOpen] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'sheets' | 'ai' | 'data'>('sheets');
  const [bookmarkletOpen, setBookmarkletOpen] = useState(false);
  const [isProcessingClip, setIsProcessingClip] = useState(false);
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const productsRef = useRef(products);
  productsRef.current = products;

  useEffect(() => {
    saveProducts(products);
  }, [products]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    checkApiHealth().then((res) => {
      if (res.serverAiConfigured?.gemini || res.serverAiConfigured?.openai) {
        setServerAiAvailable(true);
      }
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeDraft) {
          setActiveDraft(null);
          setMatchedProductId(null);
        } else if (historyProductId) setHistoryProductId(null);
        else if (refreshQueueOpen) setRefreshQueueOpen(false);
        else if (compareOpen) setCompareOpen(false);
        else if (bookmarkletOpen) setBookmarkletOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeDraft,
    historyProductId,
    refreshQueueOpen,
    compareOpen,
    bookmarkletOpen,
    settingsOpen,
  ]);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      const id = Date.now();
      setToast({ id, type, message });
      setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, 4200);
    },
    []
  );

  const openDraftWithDuplicateDetection = useCallback(
    (incoming: ProductDraft, message: string) => {
      const existing = findMatchingProduct(productsRef.current, incoming.productUrl);
      if (existing) {
        setMatchedProductId(existing.id);
        setDraftBanner(
          'พบสินค้านี้ในรายการของคุณแล้ว — ตรวจสอบส่วนต่างราคา/ยอดขายแล้วกดอัปเดตเพื่อเก็บลงประวัติ'
        );
        setActiveDraft({
          ...incoming,
          id: existing.id,
          productName: incoming.productName || existing.productName,
          shopName: incoming.shopName || existing.shopName,
          category: incoming.category || existing.category,
          tags: incoming.tags.length > 0 ? incoming.tags : existing.tags,
          notes: incoming.notes || existing.notes,
          sizeText: incoming.sizeText || existing.sizeText,
          sizeQuantity: incoming.sizeQuantity ?? existing.sizeQuantity,
          sizeUnit: incoming.sizeUnit || existing.sizeUnit,
          specifications:
            incoming.specifications.length > 0
              ? incoming.specifications
              : existing.specifications,
          description: incoming.description || existing.description,
          imageUrl: incoming.imageUrl || existing.imageUrl,
          images:
            incoming.images && incoming.images.length > 0
              ? incoming.images
              : existing.images,
        });
      } else {
        setMatchedProductId(null);
        setDraftBanner(message);
        setActiveDraft(incoming);
      }
    },
    []
  );

  const processBookmarkletClip = useCallback(
    async (clip: BookmarkletClipPayload) => {
      setIsProcessingClip(true);
      try {
        const res = await extractProductByText({
          text: clip.x,
          url: clip.u,
          titleHint: clip.t,
          descriptionHint: clip.desc || '',
          specificationsHint: clip.specs && clip.specs.length > 0 ? clip.specs : null,
          specsTextHint: clip.specsText || '',
          imageUrl: clip.i,
          imagesHint: clip.imgs && clip.imgs.length > 0 ? clip.imgs : null,
          ldHint: clip.ld || null,
          fromBookmarklet: true,
          settings: settingsRef.current,
        });

        const d = res.data || {};
        const mergedImages =
          Array.isArray(d.images) && d.images.length > 0
            ? d.images
            : clip.imgs && clip.imgs.length > 0
              ? clip.imgs
              : d.imageUrl || clip.i
                ? [d.imageUrl || clip.i || '']
                : [];
        openDraftWithDuplicateDetection(
          {
            productName: d.productName || clip.t || '',
            platform: (d.platform as Platform) || 'shopee',
            productUrl: d.productUrl || clip.u || '',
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
            specifications: Array.isArray(d.specifications)
              ? d.specifications
              : clip.specs || [],
            description: d.description || clip.desc || '',
            category: d.category || '',
            tags: Array.isArray(d.tags) ? d.tags : [],
            notes: d.notes || '',
            imageUrl: d.imageUrl || clip.i || mergedImages[0] || '',
            images: mergedImages,
            source: 'bookmarklet',
          },
          res.message || 'ดึงข้อมูลจาก Bookmarklet เรียบร้อยแล้ว กรุณาตรวจสอบก่อนบันทึก'
        );
        showToast('รับข้อมูลสินค้าจาก Bookmarklet เรียบร้อยแล้ว');
      } catch {
        showToast('ไม่สามารถแกะข้อมูลจาก Bookmarklet ได้ กรุณาลองอีกครั้ง', 'error');
      } finally {
        setIsProcessingClip(false);
      }
    },
    [showToast, openDraftWithDuplicateDetection]
  );

  // Listen to incoming #clip=... hash from the Bookmarklet on initial load and subsequent clicks
  useEffect(() => {
    const consumeHashIfPresent = () => {
      const clip = parseBookmarkletHash(window.location.hash);
      if (!clip) return;
      // Clear hash cleanly so page reload won't re-open the same clip
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
      processBookmarkletClip(clip);
    };

    consumeHashIfPresent();
    window.addEventListener('hashchange', consumeHashIfPresent);
    return () => window.removeEventListener('hashchange', consumeHashIfPresent);
  }, [processBookmarkletClip]);

  const existingCategories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products]
  );

  const selectedProducts = useMemo(
    () => products.filter((p) => selectedIds.includes(p.id)),
    [products, selectedIds]
  );

  const categoryFilteredProducts = useMemo(
    () =>
      categoryFilter === 'all'
        ? products
        : products.filter((p) => (p.category || 'อื่นๆ') === categoryFilter),
    [products, categoryFilter]
  );

  function handleOpenManualAdd() {
    setMatchedProductId(null);
    setDraftBanner('กรอกข้อมูลสินค้าคู่แข่งใหม่ ระบบจะคำนวณส่วนลดและราคาต่อหน่วยให้อัตโนมัติ');
    setActiveDraft({
      productName: '',
      platform: 'shopee',
      productUrl: '',
      normalPrice: null,
      promoPrice: null,
      discountPercent: 0,
      promoDetails: '',
      sizeText: '',
      sizeQuantity: null,
      sizeUnit: 'กรัม',
      pricePerUnit: null,
      rating: null,
      soldCount: null,
      shopName: '',
      specifications: [],
      description: '',
      category: 'อาหารเสริม',
      tags: [],
      notes: '',
      source: 'manual',
    });
  }

  function handleEditProduct(product: CompetitorProduct) {
    setMatchedProductId(null);
    setDraftBanner('แก้ไขรายละเอียดและกดบันทึกเพื่ออัปเดตตารางเปรียบเทียบ');
    setActiveDraft({
      ...product,
      screenshotPreview: undefined,
    });
  }

  function handleSaveDraft(draft: ProductDraft, recordSnapshot: boolean) {
    const now = new Date().toISOString();
    const nextSnap = createSnapshot({
      recordedAt: now,
      normalPrice: draft.normalPrice,
      promoPrice: draft.promoPrice,
      discountPercent: draft.discountPercent,
      soldCount: draft.soldCount,
      rating: draft.rating,
      promoDetails: draft.promoDetails,
    });

    if (draft.id) {
      setProducts((prev) =>
        prev.map((item) => {
          if (item.id !== draft.id) return item;
          const prevHistory = Array.isArray(item.history) ? item.history : [];
          let updatedHistory = prevHistory;
          if (recordSnapshot || prevHistory.length === 0) {
            updatedHistory = [...prevHistory, nextSnap];
          } else {
            // Update the latest snapshot's values in place without creating a new time point
            const lastIdx = prevHistory.length - 1;
            updatedHistory = prevHistory.map((s, idx) =>
              idx === lastIdx
                ? {
                    ...s,
                    normalPrice: draft.normalPrice,
                    promoPrice: draft.promoPrice,
                    discountPercent: draft.discountPercent,
                    soldCount: draft.soldCount,
                    rating: draft.rating,
                    promoDetails: draft.promoDetails,
                  }
                : s
            );
          }

          return {
            ...item,
            productName: draft.productName,
            platform: draft.platform,
            productUrl: draft.productUrl,
            normalPrice: draft.normalPrice,
            promoPrice: draft.promoPrice,
            discountPercent: draft.discountPercent,
            promoDetails: draft.promoDetails,
            sizeText: draft.sizeText,
            sizeQuantity: draft.sizeQuantity,
            sizeUnit: draft.sizeUnit,
            pricePerUnit: draft.pricePerUnit,
            rating: draft.rating,
            soldCount: draft.soldCount,
            shopName: draft.shopName,
            specifications: draft.specifications,
            description: draft.description,
            category: draft.category,
            tags: draft.tags,
            notes: draft.notes,
            imageUrl: draft.imageUrl,
            images: draft.images,
            history: updatedHistory,
            updatedAt: now,
          };
        })
      );
      showToast(
        recordSnapshot
          ? 'อัปเดตข้อมูลและบันทึกจุดประวัติใหม่เรียบร้อยแล้ว'
          : 'อัปเดตข้อมูลสินค้าเรียบร้อยแล้ว'
      );
    } else {
      const newProduct: CompetitorProduct = {
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `prod-${Date.now()}`,
        productName: draft.productName,
        platform: draft.platform,
        productUrl: draft.productUrl,
        normalPrice: draft.normalPrice,
        promoPrice: draft.promoPrice,
        discountPercent: draft.discountPercent,
        promoDetails: draft.promoDetails,
        sizeText: draft.sizeText,
        sizeQuantity: draft.sizeQuantity,
        sizeUnit: draft.sizeUnit,
        pricePerUnit: draft.pricePerUnit,
        rating: draft.rating,
        soldCount: draft.soldCount,
        shopName: draft.shopName,
        specifications: draft.specifications,
        description: draft.description,
        category: draft.category || 'อื่นๆ',
        tags: draft.tags,
        notes: draft.notes,
        imageUrl: draft.imageUrl,
        images: draft.images,
        history: [nextSnap],
        source: draft.source,
        createdAt: now,
        updatedAt: now,
      };
      setProducts((prev) => [newProduct, ...prev]);
      showToast('บันทึกสินค้าคู่แข่งลงตารางเรียบร้อยแล้ว');
    }

    setActiveDraft(null);
    setMatchedProductId(null);
  }

  function handleDeleteSnapshot(productId: string, snapshotId: string) {
    setProducts((prev) =>
      prev.map((item) => {
        if (item.id !== productId) return item;
        const remaining = (item.history || []).filter((s) => s.id !== snapshotId);
        if (remaining.length === 0) return item;
        const sorted = [...remaining].sort(
          (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
        );
        const latest = sorted[sorted.length - 1];
        return {
          ...item,
          normalPrice: latest.normalPrice,
          promoPrice: latest.promoPrice,
          discountPercent: latest.discountPercent,
          soldCount: latest.soldCount,
          rating: latest.rating,
          promoDetails: latest.promoDetails,
          history: sorted,
          updatedAt: latest.recordedAt,
        };
      })
    );
    showToast('ลบจุดประวัตินั้นเรียบร้อยแล้ว');
  }

  function handleDeleteProduct(id: string) {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setSelectedIds((prev) => prev.filter((sid) => sid !== id));
    showToast('ลบรายการสินค้าเรียบร้อยแล้ว');
  }

  function handleToggleSelect(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  }

  async function handleExportExcel() {
    try {
      await exportToExcel(products);
      showToast(`ดาวน์โหลดไฟล์ Excel (${products.length} รายการ) เรียบร้อยแล้ว`);
    } catch {
      showToast('ไม่สามารถสร้างไฟล์ Excel ได้ กรุณาลองใหม่อีกครั้ง', 'error');
    }
  }

  function handleExportCsv() {
    exportToCsv(products);
    showToast(`ดาวน์โหลดไฟล์ CSV (${products.length} รายการ) เรียบร้อยแล้ว`);
  }

  async function handleSyncSheets(overrideSettings?: AppSettings) {
    const active = overrideSettings || settings;
    if (!active.sheetsWebhookUrl.trim()) {
      setSettingsTab('sheets');
      setSettingsOpen(true);
      return;
    }
    setIsSyncingSheets(true);
    try {
      const res = await syncProductsToGoogleSheets({
        webhookUrl: active.sheetsWebhookUrl.trim(),
        secret: active.sheetsSecret.trim(),
        products,
      });
      if (res.ok) {
        setSettings((prev) => ({
          ...prev,
          lastSyncedAt: new Date().toISOString(),
        }));
        showToast(res.message || 'ส่งข้อมูลเข้า Google Sheets สำเร็จ');
      } else {
        showToast(res.message || 'ส่งข้อมูลไป Google Sheets ไม่สำเร็จ', 'error');
      }
    } catch {
      showToast('ไม่สามารถเชื่อมต่อ Google Sheets Webhook ได้', 'error');
    } finally {
      setIsSyncingSheets(false);
    }
  }

  function handleOpenSettings(tab: 'sheets' | 'ai' | 'data' = 'sheets') {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }

  return (
    <div className="min-h-screen flex flex-col text-[#1C1917]">
      <Header
        productCount={products.length}
        settings={settings}
        serverAiAvailable={serverAiAvailable}
        isSyncingSheets={isSyncingSheets}
        onExportExcel={handleExportExcel}
        onExportCsv={handleExportCsv}
        onSyncSheets={() => handleSyncSheets()}
        onOpenSettings={handleOpenSettings}
        onOpenBookmarklet={() => setBookmarkletOpen(true)}
        onManualAdd={handleOpenManualAdd}
      />

      {isProcessingClip && (
        <div className="bg-[#26221E] text-[#FAF8F4] text-xs py-2.5 px-4 flex items-center justify-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E59D7B]" />
          <span>กำลังรับและแกะข้อมูลสินค้าจาก Bookmarklet...</span>
        </div>
      )}

      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 ${
          selectedIds.length > 0 ? 'pb-24' : ''
        }`}
      >
        {/* 1. Smart URL Input & Smart Fallback */}
        <SmartIntakePanel
          settings={settings}
          serverAiAvailable={serverAiAvailable}
          productCount={products.length}
          onExtracted={(draft, message) => {
            openDraftWithDuplicateDetection(draft, message);
          }}
          onOpenSettings={handleOpenSettings}
          onOpenBookmarklet={() => setBookmarkletOpen(true)}
        />

        {/* 2. Actionable Competitor Insights */}
        <SummaryStats
          allProducts={products}
          activeProducts={categoryFilteredProducts}
          selectedCategory={categoryFilter}
          onSelectCategory={setCategoryFilter}
          onInspectProduct={handleEditProduct}
          onOpenRefreshQueue={() => setRefreshQueueOpen(true)}
        />

        {/* 3. Dashboard & Comparison Table */}
        <ProductTable
          products={products}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
          selectedIds={selectedIds}
          onToggleSelect={handleToggleSelect}
          onClearSelection={() => setSelectedIds([])}
          onOpenCompare={() => setCompareOpen(true)}
          onOpenHistory={(p) => setHistoryProductId(p.id)}
          onEdit={handleEditProduct}
          onDelete={handleDeleteProduct}
          onOpenBookmarklet={() => setBookmarkletOpen(true)}
          onManualAdd={handleOpenManualAdd}
        />
      </main>

      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 border-t border-[#ECE5D9] text-xs text-[#665E55] flex flex-col sm:flex-row items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2">
          <BrandLogo size="sm" />
          <span>
            <strong className="font-semibold text-[#423E38]">PriceLens</strong> — Competitor Product Tracker • บันทึกข้อมูลอัตโนมัติในเบราว์เซอร์ (LocalStorage)
          </span>
        </span>
        <span>รองรับ Shopee, TikTok Shop, Export Excel/CSV และ Google Sheets Webhook</span>
      </footer>

      {/* Preview & Edit Form Modal */}
      <ProductFormModal
        draft={activeDraft}
        matchedProduct={
          matchedProductId
            ? products.find((p) => p.id === matchedProductId) || null
            : null
        }
        bannerMessage={draftBanner}
        existingCategories={existingCategories}
        onClose={() => {
          setActiveDraft(null);
          setMatchedProductId(null);
        }}
        onSwitchToNewRecord={() => {
          setMatchedProductId(null);
          setDraftBanner('สลับเป็นบันทึกเป็นรายการ/ตัวเลือกใหม่แยกต่างหากแล้ว');
          setActiveDraft((prev) => (prev ? { ...prev, id: undefined } : prev));
        }}
        onSave={handleSaveDraft}
      />

      {/* Price & Sales History Modal */}
      <HistoryModal
        product={
          historyProductId
            ? products.find((p) => p.id === historyProductId) || null
            : null
        }
        onClose={() => setHistoryProductId(null)}
        onDeleteSnapshot={handleDeleteSnapshot}
        onEditProduct={handleEditProduct}
      />

      {/* Weekly Refresh Queue Modal */}
      <RefreshQueueModal
        open={refreshQueueOpen}
        products={products}
        onClose={() => setRefreshQueueOpen(false)}
        onManualUpdate={handleEditProduct}
      />

      {/* Side-by-side Compare Modal */}
      {compareOpen && (
        <CompareModal
          products={selectedProducts}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {/* Bookmarklet 1-Click Clipper Modal */}
      <BookmarkletModal
        open={bookmarkletOpen}
        onClose={() => setBookmarkletOpen(false)}
        onSimulateClip={processBookmarkletClip}
      />

      {/* Settings Modal (Google Sheets / AI / Data) */}
      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        settings={settings}
        serverAiAvailable={serverAiAvailable}
        products={products}
        isSyncingSheets={isSyncingSheets}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={(next) => {
          setSettings(next);
          showToast('บันทึกการตั้งค่าเรียบร้อยแล้ว');
        }}
        onSyncSheets={handleSyncSheets}
        onClearAllData={() => {
          setProducts([]);
          setSelectedIds([]);
          showToast('ล้างข้อมูลสินค้าทั้งหมดแล้ว');
        }}
        onImportJson={(imported) => {
          setProducts(imported);
          setSelectedIds([]);
          showToast(`นำเข้าข้อมูลสำเร็จ (${imported.length} รายการ)`);
        }}
      />

      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm animate-toast-in">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-lg border text-sm font-medium ${
              toast.type === 'error'
                ? 'bg-[#FDF3F1] text-[#A9361F] border-[#F1C9BF]'
                : 'bg-[#26221E] text-[#FAF8F4] border-[#3C3630]'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#7AD39D]" />
            )}
            <span className="leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-1 opacity-70 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
