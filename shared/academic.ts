/**
 * Academic domain enums shared by the browser app and the serverless AI layer.
 * Keep this file framework-free so it can be bundled by Vercel Functions.
 */
export const RESEARCH_LANGUAGES = ['ar', 'fr', 'en'] as const;
export type ResearchLanguage = (typeof RESEARCH_LANGUAGES)[number];

export const WORK_TYPES = ['expose', 'research', 'thesis', 'presentation'] as const;
export type WorkType = (typeof WORK_TYPES)[number];

export const STUDY_LEVELS = [
  'licence1',
  'licence2',
  'licence3',
  'master1',
  'master2',
  'doctorate',
  'other',
] as const;
export type StudyLevel = (typeof STUDY_LEVELS)[number];

export const PROJECT_STATUSES = ['draft', 'in_progress', 'completed'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const REFERENCE_TYPES = ['book', 'article', 'thesis', 'website', 'report', 'other'] as const;
export type ReferenceType = (typeof REFERENCE_TYPES)[number];

export const ASSISTANT_STEP_IDS = [
  'understand',
  'problem',
  'hypotheses',
  'outline',
  'introduction',
  'chapter',
  'analysis',
  'review',
  'conclusion',
] as const;
export type AssistantStepId = (typeof ASSISTANT_STEP_IDS)[number];

export const PRESENTATION_TEMPLATES = ['violet', 'academic', 'minimal'] as const;
export type PresentationTemplateId = (typeof PRESENTATION_TEMPLATES)[number];

/** Small, explicit contract between the client and /api/ai. */
export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiProjectContext {
  title: string;
  major: string;
  level: StudyLevel;
  university: string;
  workType: WorkType;
  chaptersCount: number;
  outline: string[];
  acceptedGuides: Array<{ step: AssistantStepId; content: string }>;
}

export interface AiRequest {
  action: 'guide' | 'chat';
  step: AssistantStepId;
  language: ResearchLanguage;
  project: AiProjectContext;
  note?: string;
  messages?: AiChatMessage[];
}

export interface AiReply {
  content: string;
  demo: boolean;
  provider: string;
  model?: string;
}

export interface AiStatus {
  configured: boolean;
  demo: boolean;
  provider: string;
  model: string;
}

export type AiErrorCode =
  | 'invalid_request'
  | 'not_configured'
  | 'unauthorized'
  | 'rate_limited'
  | 'timeout'
  | 'provider_error'
  | 'not_found'
  | 'method_not_allowed'
  | 'server_error';
