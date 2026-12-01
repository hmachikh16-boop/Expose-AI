import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AiRequest } from '@shared/academic';
import {
  clearDirectAiConfig,
  defaultDirectAiConfig,
  directAiStatus,
  loadDirectAiConfig,
  normalizeDirectAiConfig,
  requestDirectAi,
  saveDirectAiConfig,
} from './direct';
import { getAiStatus, requestAiGuidance } from './client';

const request: AiRequest = {
  action: 'guide',
  step: 'understand',
  language: 'ar',
  project: {
    title: 'أثر التحول الرقمي على التعليم العالي',
    major: 'علوم التربية',
    level: 'master1',
    university: 'جامعة الجزائر',
    workType: 'research',
    chaptersCount: 4,
    outline: ['الإطار المفاهيمي'],
    acceptedGuides: [],
  },
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const fetchMock = vi.fn();

function installMemoryStorage(): Storage {
  const data = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
    setItem: (key: string, value: string) => {
      data.set(key, String(value));
    },
  };
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
  return storage;
}

beforeEach(() => {
  installMemoryStorage();
  clearDirectAiConfig();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearDirectAiConfig();
});

describe('direct AI configuration', () => {
  it('requires a key for hosted providers but allows a keyless local server', () => {
    expect(
      normalizeDirectAiConfig({
        provider: 'gemini',
        apiKey: '',
        model: 'gemini-flash-lite-latest',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      }),
    ).toBeNull();

    expect(
      normalizeDirectAiConfig({
        provider: 'custom',
        apiKey: '',
        model: 'llama3.2',
        baseUrl: 'http://localhost:11434/v1/',
      }),
    ).toEqual({
      provider: 'custom',
      apiKey: '',
      model: 'llama3.2',
      baseUrl: 'http://localhost:11434/v1',
    });
  });

  it('stores the provider locally and clears it without touching other settings', () => {
    window.localStorage.setItem('expose.language', 'fr');
    saveDirectAiConfig({
      provider: 'groq',
      apiKey: 'gsk_test',
      model: 'llama-3.3-70b-versatile',
      baseUrl: 'https://api.groq.com/openai/v1/',
    });

    expect(loadDirectAiConfig()).toEqual({
      provider: 'groq',
      apiKey: 'gsk_test',
      model: 'llama-3.3-70b-versatile',
      baseUrl: 'https://api.groq.com/openai/v1',
    });
    expect(directAiStatus(loadDirectAiConfig()!).demo).toBe(false);

    clearDirectAiConfig();
    expect(loadDirectAiConfig()).toBeNull();
    expect(window.localStorage.getItem('expose.language')).toBe('fr');
  });

  it('reports the local provider as configured without calling the network', async () => {
    saveDirectAiConfig({
      provider: 'openrouter',
      apiKey: 'sk-or-test',
      model: 'meta-llama/llama-3.3-70b-instruct:free',
      baseUrl: 'https://openrouter.ai/api/v1',
    });

    const status = await getAiStatus();

    expect(status).toMatchObject({ configured: true, demo: false, provider: 'openrouter' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('direct AI requests', () => {
  it('calls the Gemini generateContent endpoint and reads the reply', async () => {
    const config = defaultDirectAiConfig('gemini');
    config.apiKey = 'test-key';
    fetchMock.mockResolvedValue(
      jsonResponse({ candidates: [{ content: { parts: [{ text: 'إرشاد تجريبي' }] } }] }),
    );

    const reply = await requestDirectAi(request, config);

    expect(reply).toMatchObject({ content: 'إرشاد تجريبي', demo: false, provider: 'gemini' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent',
    );
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
    const body = JSON.parse(String(init.body)) as {
      systemInstruction: { parts: Array<{ text: string }> };
      contents: Array<{ role: string }>;
    };
    expect(body.systemInstruction.parts[0].text).toContain('Exposé AI');
    expect(body.contents[0].role).toBe('user');
  });

  it('calls an OpenAI-compatible provider with a bearer token', async () => {
    const config = normalizeDirectAiConfig({
      provider: 'groq',
      apiKey: 'gsk_test',
      model: 'llama-3.3-70b-versatile',
      baseUrl: 'https://api.groq.com/openai/v1',
    })!;
    fetchMock.mockResolvedValue(jsonResponse({ choices: [{ message: { content: 'OK' } }] }));

    const reply = await requestDirectAi(request, config);

    expect(reply).toMatchObject({ content: 'OK', demo: false, provider: 'groq' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer gsk_test');
    const body = JSON.parse(String(init.body)) as { model: string; messages: Array<{ role: string }> };
    expect(body.model).toBe('llama-3.3-70b-versatile');
    expect(body.messages[0].role).toBe('system');
  });

  it('maps provider authentication failures to a translatable code', async () => {
    const config = defaultDirectAiConfig('gemini');
    config.apiKey = 'wrong';
    fetchMock.mockResolvedValue(jsonResponse({ error: { message: 'API key not valid. Please pass a valid API key.' } }, 400));

    await expect(requestDirectAi(request, config)).rejects.toMatchObject({ code: 'unauthorized' });
  });

  it('falls back to the explicit local demo when no server exists', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to parse URL from /api/ai'));

    const reply = await requestAiGuidance(request);

    expect(reply.demo).toBe(true);
    expect(reply.provider).toBe('local-demo');
    expect(reply.content).toContain('توجيه تجريبي');
  });
});
