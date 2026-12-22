import type {
  AppSettings,
  CompetitorProduct,
  ExtractionResponse,
  Platform,
  ProductSpecification,
} from '../types/product';

function buildAiConfig(settings: AppSettings) {
  if (!settings.aiApiKey.trim()) return undefined;
  return {
    provider: settings.aiProvider,
    apiKey: settings.aiApiKey.trim(),
    model: settings.aiModel.trim() || undefined,
  };
}

export async function checkApiHealth(): Promise<{
  ok: boolean;
  serverAiConfigured?: { gemini: boolean; openai: boolean };
}> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false };
    return await res.json();
  } catch {
    return { ok: false };
  }
}

export async function extractProductByUrl(
  url: string,
  settings: AppSettings
): Promise<ExtractionResponse> {
  const res = await fetch('/api/extract/url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url,
      aiConfig: buildAiConfig(settings),
    }),
  });
  return await res.json();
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
  ldHint?: Record<string, unknown> | null;
  fromBookmarklet?: boolean;
  settings: AppSettings;
}): Promise<ExtractionResponse> {
  const res = await fetch('/api/extract/text', {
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
      ldHint: params.ldHint || null,
      fromBookmarklet: Boolean(params.fromBookmarklet),
      aiConfig: buildAiConfig(params.settings),
    }),
  });
  return await res.json();
}

export async function extractProductByImage(params: {
  imageBase64: string;
  mimeType: string;
  url?: string;
  platformHint?: Platform | null;
  settings: AppSettings;
}): Promise<ExtractionResponse> {
  const res = await fetch('/api/extract/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: params.imageBase64,
      mimeType: params.mimeType,
      url: params.url || '',
      platformHint: params.platformHint || '',
      aiConfig: buildAiConfig(params.settings),
    }),
  });
  return await res.json();
}

export async function syncProductsToGoogleSheets(params: {
  webhookUrl: string;
  secret?: string;
  products: CompetitorProduct[];
}): Promise<{ ok: boolean; message: string; syncedCount?: number }> {
  const res = await fetch('/api/integrations/sheets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      webhookUrl: params.webhookUrl,
      secret: params.secret || '',
      products: params.products,
    }),
  });
  return await res.json();
}
