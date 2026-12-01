import { describe, expect, it } from 'vitest';
import { publicAiStatus, resolveAiConfig } from './config';
import { buildDemoReply } from './demo';
import type { AiRequest } from '../../shared/academic';

describe('AI server configuration', () => {
  it('reports demo mode when no key is configured and never exposes the key', () => {
    const config = resolveAiConfig({ AI_PROVIDER: 'openai' });
    expect(config.demo).toBe(true);
    expect(config.configured).toBe(false);
    expect(config.apiKey).toBe('');
    expect(publicAiStatus(config)).toEqual({
      configured: false,
      demo: true,
      provider: 'demo',
      model: 'demo-guidance',
    });
  });

  it('resolves an OpenAI-compatible provider with a default model', () => {
    const config = resolveAiConfig({ AI_PROVIDER: 'groq', AI_API_KEY: 'sk-test' });
    expect(config.configured).toBe(true);
    expect(config.demo).toBe(false);
    expect(config.model).toBe('llama-3.3-70b-versatile');
    expect(publicAiStatus(config)).not.toHaveProperty('apiKey');
  });

  it('gives explicit demo guidance in the requested language', () => {
    const request: AiRequest = {
      action: 'guide',
      step: 'understand',
      language: 'ar',
      project: {
        title: 'التحول الرقمي',
        major: 'الإعلام',
        level: 'licence3',
        university: 'جامعة الجزائر',
        workType: 'research',
        chaptersCount: 3,
        outline: [],
        acceptedGuides: [],
      },
    };
    const reply = buildDemoReply(request);
    expect(reply.demo).toBe(true);
    expect(reply.provider).toBe('demo');
    expect(reply.content).toContain('وضع تجريبي');
  });
});
