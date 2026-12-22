import {
  extractFromImage,
  extractFromText,
  extractFromUrl,
} from './extractor.mjs';

const MAX_BODY_BYTES = 14 * 1024 * 1024; // 14MB for base64 screenshots

function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return Promise.resolve(req.body ? JSON.parse(req.body) : {});
    }
    return Promise.resolve(req.body || {});
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('ขนาดไฟล์ใหญ่เกินกำหนด (สูงสุด 10MB)'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export async function handleApiRequest(req, res) {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = urlObj.pathname;

  if (!pathname.startsWith('/api/')) {
    return false;
  }

  // CORS headers for flexibility
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-AI-API-Key');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }

  try {
    if (pathname === '/api/health' && req.method === 'GET') {
      sendJson(res, 200, {
        ok: true,
        serverAiConfigured: {
          gemini: Boolean(process.env.GEMINI_API_KEY),
          openai: Boolean(process.env.OPENAI_API_KEY),
        },
        timestamp: new Date().toISOString(),
      });
      return true;
    }

    if (pathname === '/api/extract/url' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await extractFromUrl(body.url || '', body.aiConfig || {});
      sendJson(res, 200, result);
      return true;
    }

    if (pathname === '/api/extract/text' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await extractFromText({
        text: body.text || '',
        url: body.url || '',
        platformHint: body.platformHint || '',
        titleHint: body.titleHint || '',
        descriptionHint: body.descriptionHint || '',
        specificationsHint: body.specificationsHint || null,
        specsTextHint: body.specsTextHint || '',
        imageUrl: body.imageUrl || '',
        imagesHint: body.imagesHint || null,
        ldHint: body.ldHint || null,
        fromBookmarklet: Boolean(body.fromBookmarklet),
        aiConfig: body.aiConfig || {},
      });
      sendJson(res, 200, result);
      return true;
    }

    if (pathname === '/api/extract/image' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await extractFromImage({
        imageBase64: body.imageBase64 || '',
        mimeType: body.mimeType || 'image/png',
        images: Array.isArray(body.images) ? body.images : [],
        url: body.url || '',
        platformHint: body.platformHint || '',
        aiConfig: body.aiConfig || {},
      });
      sendJson(res, 200, result);
      return true;
    }

    if (pathname === '/api/integrations/sheets' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const webhookUrl = (body.webhookUrl || '').trim();
      if (!webhookUrl || !/^https?:\/\//i.test(webhookUrl)) {
        sendJson(res, 400, {
          ok: false,
          message: 'กรุณาระบุ Webhook / Google Apps Script URL ที่ถูกต้อง',
        });
        return true;
      }

      const payload = {
        action: body.action || 'sync_products',
        secret: body.secret || '',
        exportedAt: new Date().toISOString(),
        count: Array.isArray(body.products) ? body.products.length : 0,
        products: body.products || [],
      };

      const upstream = await fetch(webhookUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: {
          'Content-Type': 'application/json',
          ...(body.secret ? { 'X-Webhook-Secret': body.secret } : {}),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      const responseText = await upstream.text().catch(() => '');
      let parsed = null;
      try {
        parsed = JSON.parse(responseText);
      } catch {
        // Apps Script may return plain text
      }

      if (!upstream.ok) {
        sendJson(res, 502, {
          ok: false,
          status: upstream.status,
          message: `ปลายทางตอบกลับข้อผิดพลาด (${upstream.status}): ${responseText.slice(0, 160)}`,
        });
        return true;
      }

      sendJson(res, 200, {
        ok: true,
        status: upstream.status,
        syncedCount: payload.count,
        message: parsed?.message || `ส่งข้อมูลจำนวน ${payload.count} รายการไปยัง Google Sheets สำเร็จ`,
        remoteResponse: parsed || responseText.slice(0, 200),
      });
      return true;
    }

    sendJson(res, 404, { ok: false, message: 'API route not found' });
    return true;
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      message: err?.message || 'Internal server error',
    });
    return true;
  }
}
