import type { AiErrorCode, AiReply, AiRequest, AiStatus } from '@shared/academic';
import { directAiStatus, loadDirectAiConfig, requestDirectAi } from './direct';
import { AiClientError } from './errors';
import { buildLocalDemoReply } from './localDemo';

export { AiClientError } from './errors';

const REQUEST_TIMEOUT_MS = 75_000;

async function readErrorCode(response: Response): Promise<AiErrorCode> {
  try {
    const data = (await response.json()) as { error?: { code?: string } };
    const code = data.error?.code;
    const known: AiErrorCode[] = [
      'invalid_request',
      'not_configured',
      'unauthorized',
      'rate_limited',
      'timeout',
      'provider_error',
      'not_found',
      'method_not_allowed',
      'server_error',
    ];
    if (code && (known as string[]).includes(code)) return code as AiErrorCode;
  } catch {
    // response was not JSON
  }
  if (response.status === 429) return 'rate_limited';
  if (response.status === 504) return 'timeout';
  if (response.status === 401 || response.status === 403) return 'unauthorized';
  if (response.status === 404) return 'not_found';
  return 'server_error';
}

function localDemoStatus(): AiStatus {
  return {
    configured: false,
    demo: true,
    provider: 'local-demo',
    model: 'template',
  };
}

export async function getAiStatus(signal?: AbortSignal): Promise<AiStatus | null> {
  // A locally configured free provider works offline and needs no server.
  const direct = loadDirectAiConfig();
  if (direct) return directAiStatus(direct);

  try {
    const response = await fetch('/api/ai', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
      cache: 'no-store',
    });
    if (!response.ok) return localDemoStatus();
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) return localDemoStatus();
    const data = (await response.json()) as Partial<AiStatus>;
    if (typeof data.configured !== 'boolean' || typeof data.demo !== 'boolean') return localDemoStatus();
    return {
      configured: data.configured,
      demo: data.demo,
      provider: typeof data.provider === 'string' ? data.provider : 'unknown',
      model: typeof data.model === 'string' ? data.model : 'unknown',
    };
  } catch {
    return localDemoStatus();
  }
}

export async function requestAiGuidance(payload: AiRequest): Promise<AiReply> {
  const direct = loadDirectAiConfig();
  if (direct) {
    // The user explicitly configured a provider: surface its errors instead of
    // silently replacing a live answer with a demo template.
    return requestDirectAi(payload, direct);
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch('/api/ai', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new AiClientError('network_error');
    }

    if (!response.ok) {
      throw new AiClientError(await readErrorCode(response));
    }

    const data = (await response.json()) as Partial<AiReply>;
    if (typeof data.content !== 'string' || !data.content.trim()) {
      throw new AiClientError('invalid_response');
    }
    return {
      content: data.content,
      demo: data.demo === true,
      provider: typeof data.provider === 'string' ? data.provider : 'unknown',
      model: typeof data.model === 'string' ? data.model : undefined,
    };
  } catch (error) {
    if (error instanceof AiClientError) {
      if (error.code === 'network_error' || error.code === 'not_found') {
        return buildLocalDemoReply(payload);
      }
      throw error;
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new AiClientError('timeout');
    }
    // No server in the desktop build: fall back to the transparent local demo.
    return buildLocalDemoReply(payload);
  } finally {
    window.clearTimeout(timeout);
  }
}
