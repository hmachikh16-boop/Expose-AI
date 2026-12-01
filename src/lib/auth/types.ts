import type { ResearchLanguage, StudyLevel } from '@shared/academic';

export interface AppUser {
  id: string;
  email: string;
  fullName: string;
  university: string;
  major: string;
  level: StudyLevel;
  preferredLanguage: ResearchLanguage;
  isDemo: boolean;
  createdAt: string;
}

export interface ProfileUpdate {
  fullName?: string;
  university?: string;
  major?: string;
  level?: StudyLevel;
  preferredLanguage?: ResearchLanguage;
}

export class AuthError extends Error {
  readonly code:
    | 'supabase_not_configured'
    | 'invalid_credentials'
    | 'email_confirmation_required'
    | 'unknown';

  constructor(code: AuthError['code'], message?: string) {
    super(message ?? code);
    this.name = 'AuthError';
    this.code = code;
  }
}

export interface SignUpResult {
  needsEmailConfirmation: boolean;
}
