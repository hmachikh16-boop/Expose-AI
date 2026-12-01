import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AiErrorCode } from '../../shared/academic';
import { publicAiStatus, resolveAiConfig, type ServerEnv } from './config';
import { buildDemoReply } from './demo';
import { buildChatMessages, buildGuideInstruction, buildSystemPrompt } from './prompts';
import { generateProviderReply, ProviderError } from './provider';
import { aiRequestSchema } from './validate';

const MAX_BODY_BYTES = 120_000;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 30;

interface RateEntry {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateEntry>();

function setHeaders(res: ServerResponse): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function send(res: ServerResponse, status: number, payload: unknown): void {
  setHeaders(res);
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

function fail(res: ServerResponse, status: number, code: AiErrorCode): void {
  send(res, status, { error: { code } });
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed !== undefined) {
    if (typeof preParsed === 'string') return JSON.parse(preParsed);
    if (Buffer.isBuffer(preParsed)) return JSON.parse(preParsed.toString('utf8'));
    return preParsed;
  }

  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('body_too_large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : null);
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function clientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (value?.split(',')[0] ?? req.socket.remoteAddress ?? 'unknown').trim();
}

function checkRateLimit(req: IncomingMessage): { allowed: boolean; retryAfter: number } {
  const key = clientIp(req);
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfter: 0 };
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true, retryAfter: 0 };
}

/**
 * Common implementation used by both the Vite dev middleware and the Vercel
 * Function. AI credentials never leave this server-side module.
 */
export async function handleAiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  env: ServerEnv,
): Promise<void> {
  const config = resolveAiConfig(env);
  const method = (req.method ?? 'GET').toUpperCase();

  if (method === 'GET') {
    send(res, 200, publicAiStatus(config));
    return;
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    fail(res, 405, 'method_not_allowed');
    return;
  }

  const rate = checkRateLimit(req);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfter));
    fail(res, 429, 'rate_limited');
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch {
    fail(res, 400, 'invalid_request');
    return;
  }

  const parsed = aiRequestSchema.safeParse(body);
  if (!parsed.success) {
    fail(res, 400, 'invalid_request');
    return;
  }
  const request = parsed.data;

  if (request.action === 'chat' && (!request.messages || request.messages.length === 0)) {
    fail(res, 400, 'invalid_request');
    return;
  }

  if (config.demo) {
    send(res, 200, buildDemoReply(request));
    return;
  }

  const system = buildSystemPrompt(request);
  const messages =
    request.action === 'guide'
      ? [{ role: 'user' as const, content: buildGuideInstruction(request) }]
      : buildChatMessages(request);

  try {
    const result = await generateProviderReply(
      {
        provider: config.provider,
        model: config.model,
        apiKey: config.apiKey,
        baseUrl: config.baseUrl,
        timeoutMs: config.timeoutMs,
      },
      system,
      messages,
    );
    send(res, 200, {
      content: result.content,
      demo: false,
      provider: config.provider,
      model: result.model,
    });
  } catch (error) {
    if (error instanceof ProviderError) {
      if (error.code === 'unauthorized') {
        fail(res, 502, 'unauthorized');
      } else if (error.code === 'rate_limited') {
        fail(res, 429, 'rate_limited');
      } else if (error.code === 'timeout') {
        fail(res, 504, 'timeout');
      } else {
        fail(res, 502, 'provider_error');
      }
      return;
    }
    console.error('[api/ai] provider failure', error instanceof Error ? error.message : 'unknown');
    fail(res, 500, 'server_error');
  }
}
