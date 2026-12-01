import type { AiChatMessage, AiReply, AiRequest, AiStatus } from '@shared/academic';
import {
  buildChatMessages,
  buildGuideInstruction,
  buildSystemPrompt,
} from '../../../api/_lib/prompts';
import { AiClientError } from './errors';

/**
 * Free / bring-your-own-key providers that can be called directly from the
 * desktop webview. Keeping this client-side means the app needs no server and
 * the key never leaves the user's device.
 */
export const DIRECT_PROVIDERS = ['gemini', 'groq', 'openrouter', 'custom'] as const;
export type DirectProvider = (typeof DIRECT_PROVIDERS)[number];

export interface DirectAiConfig {
  provider: DirectProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface DirectProviderDefaults {
  model: string;
  baseUrl: string;
  keyUrl: string;
}

export const DIRECT_PROVIDER_DEFAULTS: Record<DirectProvider, DirectProviderDefaults> = {
  gemini: {
    model: 'gemini-flash-lite-latest',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keyUrl: 'https://aistudio.google.com/apikey',
  },
  groq: {
    model: 'llama-3.3-70b-versatile',
    baseUrl: 'https://api.groq.com/openai/v1',
    keyUrl: 'https://console.groq.com/keys',
  },
  openrouter: {
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyUrl: 'https://openrouter.ai/keys',
  },
  custom: {
    model: 'llama3.2',
    baseUrl: 'http://localhost:11434/v1',
    keyUrl: '',
  },
};

const STORAGE_KEY = 'expose.ai.direct.v1';
const DEFAULT_TIMEOUT_MS = 75_000;
const MAX_OUTPUT_TOKENS = 2_600;

function isDirectProvider(value: unknown): value is DirectProvider {
  return typeof value === 'string' && (DIRECT_PROVIDERS as readonly string[]).includes(value);
}

export function defaultDirectAiConfig(provider: DirectProvider = 'gemini'): DirectAiConfig {
  const defaults = DIRECT_PROVIDER_DEFAULTS[provider];
  return {
    provider,
    apiKey: '',
    model: defaults.model,
    baseUrl: defaults.baseUrl,
  };
}

export function normalizeDirectAiConfig(config: DirectAiConfig): DirectAiConfig | null {
  if (!isDirectProvider(config.provider)) return null;
  const defaults = DIRECT_PROVIDER_DEFAULTS[config.provider];
  const apiKey = config.apiKey.trim();
  const model = config.model.trim() || defaults.model;
  const baseUrl = (config.baseUrl.trim() || defaults.baseUrl).replace(/\/+$/, '');
  if (config.provider !== 'custom' && !apiKey) return null;
  if (!/^https?:\/\//i.test(baseUrl)) return null;
  return { provider: config.provider, apiKey, model, baseUrl };
}

export function loadDirectAiConfig(): DirectAiConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DirectAiConfig>;
    if (!isDirectProvider(parsed.provider)) return null;
    return normalizeDirectAiConfig({
      provider: parsed.provider,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model: typeof parsed.model === 'string' ? parsed.model : '',
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
    });
  } catch {
    return null;
  }
}

export function saveDirectAiConfig(config: DirectAiConfig): void {
  const normalized = normalizeDirectAiConfig(config);
  if (!normalized) throw new Error('invalid_ai_config');
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
}

export function clearDirectAiConfig(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function directAiStatus(config: DirectAiConfig): AiStatus {
  return {
    configured: true,
    demo: false,
    provider: config.provider,
    model: config.model,
  };
}

interface ChatInput {
  system: string;
  messages: AiChatMessage[];
  maxTokens: number;
  temperature?: number;
}

export interface DirectCompletionRequest {
  system: string;
  messages: AiChatMessage[];
  maxTokens?: number;
  temperature?: number;
}

interface GeminiPayload {
  systemInstruction: { parts: Array<{ text: string }> };
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
  generationConfig: { temperature: number; maxOutputTokens: number };
}

interface OpenAiPayload {
  model: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  temperature: number;
  max_tokens: number;
}

function buildChatInput(request: AiRequest): ChatInput {
  const system = buildSystemPrompt(request);
  const messages =
    request.action === 'chat' && (request.messages?.length ?? 0) > 0
      ? buildChatMessages(request)
      : [{ role: 'user' as const, content: buildGuideInstruction(request) }];
  return { system, messages, maxTokens: MAX_OUTPUT_TOKENS };
}

function readProviderMessage(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const record = data as Record<string, unknown>;
  const error = record.error;
  if (error && typeof error === 'object') {
    const message = (error as Record<string, unknown>).message;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  if (typeof record.message === 'string' && record.message.trim()) return record.message.trim();
  return undefined;
}

function looksLikeAuthError(detail: string | undefined): boolean {
  if (!detail) return false;
  return /api[\s_-]?key.*(invalid|not valid|expired|incorrect|missing)|invalid[\s_-]?api[\s_-]?key|unauthenticated|authentication/i.test(
    detail,
  );
}

function statusError(status: number, data: unknown): AiClientError {
  const detail = readProviderMessage(data);
  if (looksLikeAuthError(detail)) return new AiClientError('unauthorized', detail);
  if (status === 400) return new AiClientError('invalid_request', detail);
  if (status === 401 || status === 403) return new AiClientError('unauthorized', detail);
  if (status === 404) return new AiClientError('not_found', detail);
  if (status === 429) return new AiClientError('rate_limited', detail);
  return new AiClientError('provider_error', detail);
}

async function postJson(
  url: string,
  body: unknown,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<unknown> {
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });
  const raw = await response.text();
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
  }
  if (!response.ok) throw statusError(response.status, data);
  return data;
}

async function callGemini(config: DirectAiConfig, input: ChatInput, signal: AbortSignal): Promise<string> {
  const baseUrl = config.baseUrl.replace(/\/+$/, '');
  const model = config.model.replace(/^models\//, '');
  const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
  const contents: GeminiPayload['contents'] = [];
  for (const message of input.messages) {
    if (!message.content.trim()) continue;
    const role = message.role === 'assistant' ? 'model' : 'user';
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts[0].text = `${last.parts[0].text}\n\n${message.content}`;
    } else {
      contents.push({ role, parts: [{ text: message.content }] });
    }
  }
  // Gemini requires the first turn to be from the user.
  if (contents[0]?.role === 'model') contents.shift();
  const payload: GeminiPayload = {
    systemInstruction: { parts: [{ text: input.system }] },
    contents,
    generationConfig: { temperature: input.temperature ?? 0.7, maxOutputTokens: input.maxTokens },
  };
  const data = await postJson(
    url,
    payload,
    {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'x-goog-api-key': config.apiKey,
    },
    signal,
  );
  const candidates = (data as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
  } | null)?.candidates;
  const content = (candidates?.[0]?.content?.parts ?? [])
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('')
    .trim();
  if (!content) throw new AiClientError('invalid_response', 'empty_response');
  return content;
}

async function callOpenAiCompatible(
  config: DirectAiConfig,
  input: ChatInput,
  signal: AbortSignal,
): Promise<string> {
  const baseUrl = config.baseUrl.replace(/\/+$/, '');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  if (config.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://github.com/hmachikh16-boop/Expose-AI';
    headers['X-Title'] = 'Expose AI';
  }
  const payload: OpenAiPayload = {
    model: config.model,
    messages: [{ role: 'system', content: input.system }, ...input.messages],
    temperature: input.temperature ?? 0.7,
    max_tokens: input.maxTokens,
  };
  const data = await postJson(`${baseUrl}/chat/completions`, payload, headers, signal);
  const content = (data as {
    choices?: Array<{ message?: { content?: unknown } }>;
  } | null)?.choices?.[0]?.message?.content;
  if (typeof content === 'string' && content.trim()) return content.trim();
  if (Array.isArray(content)) {
    const joined = content
      .map((part) =>
        part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string'
          ? (part as { text: string }).text
          : '',
      )
      .join('')
      .trim();
    if (joined) return joined;
  }
  throw new AiClientError('invalid_response', 'empty_response');
}

function normalizeError(error: unknown): AiClientError {
  if (error instanceof AiClientError) return error;
  if (error && typeof error === 'object' && (error as { name?: string }).name === 'AbortError') {
    return new AiClientError('timeout');
  }
  return new AiClientError('network_error');
}

async function callProvider(
  config: DirectAiConfig,
  input: ChatInput,
  signal: AbortSignal,
): Promise<string> {
  return config.provider === 'gemini'
    ? callGemini(config, input, signal)
    : callOpenAiCompatible(config, input, signal);
}

/**
 * Generic completion used by long-running features (full draft generation).
 * The caller can cancel through `externalSignal`; the timeout still applies.
 */
export async function requestDirectCompletion(
  request: DirectCompletionRequest,
  config: DirectAiConfig,
  timeoutMs = 120_000,
  externalSignal?: AbortSignal,
): Promise<string> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onAbort, { once: true });
  }
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const input: ChatInput = {
      system: request.system,
      messages: request.messages,
      maxTokens: request.maxTokens ?? MAX_OUTPUT_TOKENS,
      temperature: request.temperature,
    };
    return await callProvider(config, input, controller.signal);
  } catch (error) {
    throw normalizeError(error);
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onAbort);
  }
}

export async function requestDirectAi(
  request: AiRequest,
  config: DirectAiConfig,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<AiReply> {
  const input = buildChatInput(request);
  const content = await requestDirectCompletion(
    {
      system: input.system,
      messages: input.messages,
      maxTokens: input.maxTokens,
      temperature: input.temperature,
    },
    config,
    timeoutMs,
  );
  return {
    content,
    demo: false,
    provider: config.provider,
    model: config.model,
  };
}

/** Small, cheap request used by the "Test connection" button in Settings. */
export async function testDirectAiConnection(
  config: DirectAiConfig,
  timeoutMs = 30_000,
): Promise<void> {
  const content = await requestDirectCompletion(
    {
      system: 'You are a connectivity test. Follow the user instruction exactly.',
      messages: [{ role: 'user', content: 'Reply with exactly: OK' }],
      maxTokens: 256,
      temperature: 0,
    },
    config,
    timeoutMs,
  );
  if (!content.trim()) throw new AiClientError('invalid_response', 'empty_response');
}
