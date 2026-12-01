import type { AiChatMessage } from '../../shared/academic';

export class ProviderError extends Error {
  readonly code: 'unauthorized' | 'rate_limited' | 'timeout' | 'provider_error';
  readonly status?: number;

  constructor(
    code: 'unauthorized' | 'rate_limited' | 'timeout' | 'provider_error',
    status?: number,
  ) {
    super(code);
    this.name = 'ProviderError';
    this.code = code;
    this.status = status;
  }
}

export interface ProviderConfig {
  provider: string;
  model: string;
  apiKey: string;
  baseUrl: string;
  timeoutMs: number;
}

interface ChatResponse {
  choices?: Array<{ message?: { content?: unknown } }>;
  error?: { message?: unknown };
}

interface AnthropicResponse {
  content?: Array<{ type?: string; text?: unknown }>;
  error?: { message?: unknown };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) throw new ProviderError('timeout');
    throw new ProviderError('provider_error');
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateProviderReply(
  config: ProviderConfig,
  system: string,
  messages: AiChatMessage[],
): Promise<{ content: string; model: string }> {
  if (config.provider === 'anthropic') {
    return generateAnthropic(config, system, messages);
  }
  return generateOpenAiCompatible(config, system, messages);
}

async function generateOpenAiCompatible(
  config: ProviderConfig,
  system: string,
  messages: AiChatMessage[],
): Promise<{ content: string; model: string }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey}`,
  };
  if (config.provider === 'openrouter') {
    headers['X-Title'] = 'Expose AI';
  }

  const response = await fetchWithTimeout(
    `${config.baseUrl}/chat/completions`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model,
        temperature: 0.5,
        max_tokens: 1800,
        messages: [
          { role: 'system', content: system },
          ...messages.map((message) => ({ role: message.role, content: message.content })),
        ],
      }),
    },
    config.timeoutMs,
  );

  if (!response.ok) {
    throw new ProviderError(mapStatus(response.status), response.status);
  }

  const data = (await response.json().catch(() => null)) as ChatResponse | null;
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new ProviderError('provider_error', response.status);
  }
  return { content: content.trim(), model: config.model };
}

async function generateAnthropic(
  config: ProviderConfig,
  system: string,
  messages: AiChatMessage[],
): Promise<{ content: string; model: string }> {
  const response = await fetchWithTimeout(
    `${config.baseUrl}/messages`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 1800,
        temperature: 0.5,
        system,
        messages: messages.map((message) => ({
          role: message.role,
          content: message.content,
        })),
      }),
    },
    config.timeoutMs,
  );

  if (!response.ok) {
    throw new ProviderError(mapStatus(response.status), response.status);
  }

  const data = (await response.json().catch(() => null)) as AnthropicResponse | null;
  const content =
    data?.content
      ?.filter((part) => part.type === 'text' && typeof part.text === 'string')
      .map((part) => part.text)
      .join('\n') ?? '';
  if (!content.trim()) throw new ProviderError('provider_error', response.status);
  return { content: content.trim(), model: config.model };
}

function mapStatus(status: number): 'unauthorized' | 'rate_limited' | 'timeout' | 'provider_error' {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 429) return 'rate_limited';
  if (status === 408) return 'timeout';
  return 'provider_error';
}
