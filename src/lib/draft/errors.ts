export type DraftErrorCode =
  | 'not_configured'
  | 'source_search_failed'
  | 'invalid_plan'
  | 'invalid_sources'
  | 'ai_failed'
  | 'empty_result'
  | 'cancelled';

export class DraftError extends Error {
  readonly code: DraftErrorCode;

  constructor(code: DraftErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'DraftError';
    this.code = code;
  }
}
