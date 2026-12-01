export type ServerEnv = Record<string, string | undefined>;

export interface AiConfig {
  configured: boolean;
  demo: boolean;
  provider: string;
  model: string;
  apiKey: string;
  baseUrl: string;
  timeoutMs: number;
}

const DEFAULT_MODELS: Record<string, string> = {
  openai: 'gpt-4o-mini',
  openrouter: 'openai/gpt-4o-mini',
  groq: 'llama-3.3-70b-versatile',
  mistral: 'mistral-small-latest',
  anthropic: 'claude-3-5-haiku-latest',
};

const DEFAULT_BASE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  mistral: 'https://api.mistral.ai/v1',
  anthropic: 'https://api.anthropic.com/v1',
};

const SUPPORTED = new Set(['openai', 'openrouter', 'groq', 'mistral', 'anthropic', 'custom']);

export function resolveAiConfig(env: ServerEnv): AiConfig {
  const requested = (env.AI_PROVIDER ?? 'openai').trim().toLowerCase();
  const apiKey = (env.AI_API_KEY ?? '').trim();
  const timeoutRaw = Number(env.AI_REQUEST_TIMEOUT_MS ?? 45000);
  const timeoutMs = Number.isFinite(timeoutRaw)
    ? Math.min(120000, Math.max(5000, timeoutRaw))
    : 45000;

  const provider = SUPPORTED.has(requested) ? requested : 'demo';
  const baseUrl =
    provider === 'custom'
      ? (env.AI_BASE_URL ?? '').trim().replace(/\/+$/, '')
      : DEFAULT_BASE_URLS[provider] ?? '';

  const configured =
    provider !== 'demo' &&
    apiKey.length > 0 &&
    baseUrl.startsWith('https://') &&
    Boolean(env.AI_MODEL?.trim() || DEFAULT_MODELS[provider] || provider === 'custom');

  if (!configured) {
    return {
      configured: false,
      demo: true,
      provider: 'demo',
      model: 'demo-guidance',
      apiKey: '',
      baseUrl: '',
      timeoutMs,
    };
  }

  return {
    configured: true,
    demo: false,
    provider,
    model: env.AI_MODEL?.trim() || DEFAULT_MODELS[provider] || 'default',
    apiKey,
    baseUrl,
    timeoutMs,
  };
}

export function publicAiStatus(config: AiConfig) {
  return {
    configured: config.configured,
    demo: config.demo,
    provider: config.provider,
    model: config.model,
  };
}
