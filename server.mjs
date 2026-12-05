import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');

const PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0';

const DEFAULT_GEMINI_MODEL = 'gemini-4-neon';
const FALLBACK_GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
const MAX_PROMPT_CHARS = 24_000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const GEMINI_TIMEOUT_MS = 20_000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.pdf': 'application/pdf',
  '.bcmap': 'application/octet-stream',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
      totalBytes += buf.length;
      if (totalBytes <= MAX_BODY_BYTES) {
        chunks.push(buf);
      }
    });
    req.on('end', () => {
      if (chunks.length === 0 || totalBytes > MAX_BODY_BYTES) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function buildPromptExcerpt(text, pages) {
  if (Array.isArray(pages) && pages.length > 0) {
    const priorityRegex =
      /(공고일|주택관리번호|공급위치|총자산|자동차|도시근로자|월평균소득|제53조|60세|소형|중복|통장|순위확인서|예비입주자|접수|발표|배점|감점)/;

    const validPages = pages
      .filter(
        (p) =>
          typeof p?.pageNumber === 'number' &&
          typeof p?.text === 'string' &&
          p.text.trim().length > 0
      )
      .sort((a, b) => a.pageNumber - b.pageNumber);

    const prioritized = [
      ...validPages.filter((p) => p.pageNumber <= 3 || priorityRegex.test(p.text)),
      ...validPages.filter((p) => p.pageNumber > 3 && !priorityRegex.test(p.text)),
    ];

    const selected = [];
    let usedChars = 0;
    for (const p of prioritized) {
      const block = `[p.${p.pageNumber}]\n${p.text.trim()}`;
      if (usedChars + block.length > MAX_PROMPT_CHARS) {
        const remaining = MAX_PROMPT_CHARS - usedChars;
        if (remaining > 400) {
          selected.push(block.slice(0, remaining));
        }
        break;
      }
      selected.push(block);
      usedChars += block.length + 2;
    }

    if (selected.length > 0) {
      return selected.join('\n\n');
    }
  }

  return text.trim().slice(0, MAX_PROMPT_CHARS);
}

function buildGeminiPrompt(excerpt) {
  return `당신은 대한민국 주택청약 입주자모집공고문 정밀 분석기입니다.
아래 공고문 본문(페이지 표기 [p.N] 포함)에서 확인되는 사실만 추출하여 순수 JSON 객체로 반환하세요.
문서에 없는 값은 추측하지 말고 null을 넣으세요.

반환 JSON 스키마:
{
  "noticeTitle": string | null,
  "complexName": string | null,
  "housingManageNo": string | null,
  "announcementDate": string | null,
  "region": "metro" | "non-metro" | "shrinking" | null,
  "supplyType": "private-general" | "elderly-parent-special" | "public-rental-national" | null,
  "exclusiveAreaSqm": number | null,
  "totalAssetLimitManwon": number | null,
  "carValueLimitManwon": number | null,
  "schedule": {
    "firstPriorityApply": string | null,
    "secondPriorityApply": string | null,
    "docTargetAnnounce": string | null,
    "winnerAnnounce": string | null
  },
  "highlights": [
    {
      "page": number | null,
      "category": "qualification" | "trap" | "schedule" | "asset",
      "text": string
    }
  ]
}

공고문 본문:
${excerpt}`;
}

function extractJsonObject(rawText) {
  const trimmed = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  if (!trimmed) return null;

  const unwrap = (val) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return val;
    }
    if (
      Array.isArray(val) &&
      val.length > 0 &&
      val[0] &&
      typeof val[0] === 'object' &&
      !Array.isArray(val[0])
    ) {
      return val[0];
    }
    return null;
  };

  try {
    return unwrap(JSON.parse(trimmed));
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return unwrap(JSON.parse(trimmed.slice(start, end + 1)));
      } catch {
        return null;
      }
    }
  }
  return null;
}

async function callGeminiEndpoint(
  endpoint,
  model,
  provider,
  apiKey,
  prompt,
  signal,
  useZeroThinking = true
) {
  const generationConfig = {
    temperature: 0.1,
    responseMimeType: 'application/json',
  };
  if (useZeroThinking) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig,
    }),
    signal,
  });

  if (!upstream.ok) {
    if (upstream.status === 400 && useZeroThinking) {
      return callGeminiEndpoint(
        endpoint,
        model,
        provider,
        apiKey,
        prompt,
        signal,
        false
      );
    }
    return { ok: false, status: upstream.status, model, provider };
  }

  const payload = await upstream.json();
  const rawText =
    payload?.candidates?.[0]?.content?.parts
      ?.map((part) => (typeof part.text === 'string' ? part.text : ''))
      .join('') ?? '';

  const data = extractJsonObject(rawText);
  if (!data) {
    return { ok: false, status: 502, model, provider };
  }

  return { ok: true, status: 200, model, provider, data };
}

async function invokeSingleModel(apiKey, model, prompt, signal) {
  const encodedModel = encodeURIComponent(model);
  const developerEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`;
  const vertexEndpoint = `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodedModel}:generateContent`;

  if (apiKey.startsWith('AQ.')) {
    const devResult = await callGeminiEndpoint(
      developerEndpoint,
      model,
      'developer',
      apiKey,
      prompt,
      signal
    );
    if (devResult.ok) return devResult;

    if (devResult.status === 401 || devResult.status === 403) {
      const vertexResult = await callGeminiEndpoint(
        vertexEndpoint,
        model,
        'vertex',
        apiKey,
        prompt,
        signal
      );
      return vertexResult.ok ? vertexResult : devResult;
    }

    return devResult;
  }

  return callGeminiEndpoint(
    developerEndpoint,
    model,
    'developer',
    apiKey,
    prompt,
    signal
  );
}

async function invokeGeminiWithAutoRouting(apiKey, requestedModel, prompt, signal) {
  const candidates = [
    requestedModel,
    ...FALLBACK_GEMINI_MODELS.filter((m) => m !== requestedModel),
  ];

  let lastResult = {
    ok: false,
    status: 500,
    model: requestedModel,
    provider: 'developer',
  };

  for (const candidate of candidates) {
    if (signal.aborted) break;
    const result = await invokeSingleModel(apiKey, candidate, prompt, signal);
    lastResult = result;
    if (result.ok) {
      return result;
    }
    if (result.status !== 429 && result.status !== 404 && result.status !== 503) {
      return result;
    }
  }

  return lastResult;
}

async function handleAnalyzeNotice(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 200, { aiEnhanced: false, reason: 'method_not_allowed' });
    return;
  }

  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const model = (process.env.GEMINI_MODEL ?? '').trim() || DEFAULT_GEMINI_MODEL;

  if (!apiKey) {
    sendJson(res, 200, { aiEnhanced: false, reason: 'missing_key' });
    return;
  }

  const body = await readJsonBody(req);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) {
    sendJson(res, 200, { aiEnhanced: false, reason: 'empty_text' });
    return;
  }

  const excerpt = buildPromptExcerpt(text, body.pages);
  const prompt = buildGeminiPrompt(excerpt);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const outcome = await invokeGeminiWithAutoRouting(
      apiKey,
      model,
      prompt,
      controller.signal
    );

    if (!outcome.ok || !outcome.data) {
      const reason =
        outcome.status === 402 || outcome.status === 429
          ? 'quota_or_billing'
          : outcome.status === 502
            ? 'invalid_response'
            : 'upstream_error';
      sendJson(res, 200, {
        aiEnhanced: false,
        model,
        reason,
        upstreamStatus: outcome.status,
      });
      return;
    }

    sendJson(res, 200, {
      aiEnhanced: true,
      model: outcome.model,
      ...(outcome.model !== model ? { requestedModel: model } : {}),
      provider: outcome.provider,
      data: outcome.data,
    });
  } catch {
    sendJson(res, 200, { aiEnhanced: false, reason: 'upstream_error' });
  } finally {
    clearTimeout(timeout);
  }
}

function serveFile(req, res, filePath, cacheControl) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const stat = statSync(filePath);

  res.statusCode = 200;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Length', String(stat.size));
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end('Internal Server Error');
    } else {
      res.destroy();
    }
  });
  stream.pipe(res);
}

function handleStaticRequest(req, res, rawUrl) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.end('Method Not Allowed');
    return;
  }

  const rawPath = rawUrl.split('?')[0] || '/';
  let pathname;
  try {
    pathname = decodeURIComponent(rawPath);
  } catch {
    res.statusCode = 400;
    res.end('Bad Request');
    return;
  }

  // Reject path traversal segments, null bytes, backslashes, or dotfiles (e.g. /.env, /.git)
  if (
    pathname.includes('\0') ||
    pathname.includes('\\') ||
    /(^|\/)\.\.(\/|$)/.test(pathname) ||
    /(^|\/)\.[^/]+/.test(pathname)
  ) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Forbidden');
    return;
  }

  const normalizedRel = pathname.replace(/^\/+/, '');
  const candidatePath = path.resolve(DIST_DIR, normalizedRel || 'index.html');

  // Defense-in-depth path containment check
  if (
    candidatePath !== DIST_DIR &&
    !candidatePath.startsWith(DIST_DIR + path.sep)
  ) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  if (existsSync(candidatePath) && statSync(candidatePath).isFile()) {
    const isImmutableAsset = pathname.startsWith('/assets/');
    const isIndex = candidatePath === INDEX_HTML;
    const cacheControl = isImmutableAsset
      ? 'public, max-age=31536000, immutable'
      : isIndex
        ? 'no-cache'
        : 'public, max-age=3600';
    serveFile(req, res, candidatePath, cacheControl);
    return;
  }

  // SPA fallback only for non-API routes without a file extension
  const hasFileExtension = path.extname(pathname).length > 0;
  if (!pathname.startsWith('/api/') && !hasFileExtension && existsSync(INDEX_HTML)) {
    serveFile(req, res, INDEX_HTML, 'no-cache');
    return;
  }

  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end('Not Found');
}

const server = createServer(async (req, res) => {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0] || '/';

  if (pathname === '/healthz') {
    if (req.method === 'HEAD') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end();
      return;
    }
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/analyze-notice') {
    await handleAnalyzeNotice(req, res);
    return;
  }

  handleStaticRequest(req, res, rawUrl);
});

server.listen(PORT, HOST, () => {
  console.log(`cheongyak-check server listening on http://${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
