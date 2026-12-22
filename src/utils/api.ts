import type {
  AppSettings,
  CompetitorProduct,
  ExtractionResponse,
  Platform,
  ProductSpecification,
} from '../types/product';
import {
  clientExtractImage,
  clientExtractText,
  clientExtractUrl,
} from './clientExtractor';

function buildAiConfig(settings: AppSettings) {
  if (!settings.aiApiKey.trim()) return undefined;
  return {
    provider: settings.aiProvider,
    apiKey: settings.aiApiKey.trim(),
    model: settings.aiModel.trim() || undefined,
  };
}

let cachedBackendAvailable: boolean | null = null;

async function tryApiJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  if (cachedBackendAvailable === false) return null;
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      if (res.status === 404 || res.status === 405) {
        cachedBackendAvailable = false;
      }
      return null;
    }
    cachedBackendAvailable = true;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function checkApiHealth(): Promise<{
  ok: boolean;
  serverAiConfigured?: { gemini: boolean; openai: boolean };
}> {
  const data = await tryApiJson<{
    ok: boolean;
    serverAiConfigured?: { gemini: boolean; openai: boolean };
  }>('/api/health');
  return data || { ok: false };
}

export async function extractProductByUrl(
  url: string,
  settings: AppSettings
): Promise<ExtractionResponse> {
  const remote = await tryApiJson<ExtractionResponse>('/api/extract/url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url,
      aiConfig: buildAiConfig(settings),
    }),
  });
  if (remote) return remote;
  return clientExtractUrl(url);
}

export async function extractProductByText(params: {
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
  const remote = await tryApiJson<ExtractionResponse>('/api/extract/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: params.text,
      url: params.url || '',
      platformHint: params.platformHint || '',
      titleHint: params.titleHint || '',
      descriptionHint: params.descriptionHint || '',
      specificationsHint: params.specificationsHint || null,
      specsTextHint: params.specsTextHint || '',
      imageUrl: params.imageUrl || '',
      imagesHint: params.imagesHint || null,
      ldHint: params.ldHint || null,
      fromBookmarklet: Boolean(params.fromBookmarklet),
      aiConfig: buildAiConfig(params.settings),
    }),
  });
  if (remote) return remote;
  return clientExtractText(params);
}

export async function extractProductByImage(params: {
  imageBase64?: string;
  mimeType?: string;
  images?: { base64: string; mimeType: string }[];
  url?: string;
  platformHint?: Platform | null;
  settings: AppSettings;
}): Promise<ExtractionResponse> {
  const remote = await tryApiJson<ExtractionResponse>('/api/extract/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: params.imageBase64 || params.images?.[0]?.base64 || '',
      mimeType: params.mimeType || params.images?.[0]?.mimeType || 'image/png',
      images: params.images || [],
      url: params.url || '',
      platformHint: params.platformHint || '',
      aiConfig: buildAiConfig(params.settings),
    }),
  });
  if (remote) return remote;
  return clientExtractImage(params);
}

export async function syncProductsToGoogleSheets(params: {
  webhookUrl: string;
  secret?: string;
  products: CompetitorProduct[];
}): Promise<{ ok: boolean; message: string; syncedCount?: number }> {
  const remote = await tryApiJson<{
    ok: boolean;
    message: string;
    syncedCount?: number;
  }>('/api/integrations/sheets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      webhookUrl: params.webhookUrl,
      secret: params.secret || '',
      products: params.products,
    }),
  });
  if (remote) return remote;

  // Static hosting fallback (GitHub Pages): send directly to Google Apps Script via no-cors POST
  await fetch(params.webhookUrl, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'sync_products',
      secret: params.secret || '',
      exportedAt: new Date().toISOString(),
      count: params.products.length,
      products: params.products,
    }),
  });
  return {
    ok: true,
    syncedCount: params.products.length,
    message: `ส่งข้อมูลจำนวน ${params.products.length} รายการไปยัง Google Sheets Webhook แล้ว กรุณาตรวจสอบในชีตของคุณ`,
  };
}
