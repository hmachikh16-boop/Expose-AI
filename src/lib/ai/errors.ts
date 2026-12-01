import type { AiErrorCode } from '@shared/academic';

/**
 * Stable, translatable error raised by every AI client path.
 * `detail` keeps the provider's message for diagnostics without leaking it into
 * the main UI (the UI maps `code` to a localized message).
 */
export class AiClientError extends Error {
  readonly code: AiErrorCode | 'network_error' | 'invalid_response';
  readonly detail?: string;

  constructor(code: AiClientError['code'], detail?: string) {
    super(detail || code);
    this.name = 'AiClientError';
    this.code = code;
    this.detail = detail;
  }
}
