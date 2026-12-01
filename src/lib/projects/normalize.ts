import {
  ASSISTANT_STEP_IDS,
  PRESENTATION_TEMPLATES,
  PROJECT_STATUSES,
  REFERENCE_TYPES,
  RESEARCH_LANGUAGES,
  STUDY_LEVELS,
  WORK_TYPES,
  type AssistantStepId,
  type PresentationTemplateId,
  type ProjectStatus,
  type ReferenceType,
  type ResearchLanguage,
  type StudyLevel,
  type WorkType,
} from '@shared/academic';
import {
  createBlankSlide,
  createFootnoteSettings,
  emptyAssistantStep,
  nowIso,
  projectWords,
} from './factory';
import type {
  AssistantChatMessage,
  AssistantState,
  AssistantStepState,
  Chapter,
  Footnote,
  FootnoteSettings,
  Presentation,
  Project,
  Reference,
  Slide,
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function bool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function iso(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const time = Date.parse(value);
    if (Number.isFinite(time)) return new Date(time).toISOString();
  }
  return fallback;
}

function normalizeChapter(value: unknown): Chapter | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  const title = str(value.title).slice(0, 300);
  if (!id || !title) return null;
  return {
    id,
    title,
    content: str(value.content).slice(0, 4_000_000),
    parentId: typeof value.parentId === 'string' ? value.parentId : null,
    order: typeof value.order === 'number' && Number.isFinite(value.order) ? value.order : 0,
  };
}

function normalizeReference(value: unknown): Reference | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  const title = str(value.title).slice(0, 500);
  if (!id || !title) return null;
  const url = str(value.url);
  return {
    id,
    author: str(value.author).slice(0, 300),
    title,
    year: str(value.year).slice(0, 10),
    url: /^(https?:\/\/|$)/i.test(url) ? url : '',
    type: pick<ReferenceType>(value.type, REFERENCE_TYPES, 'other'),
    verified: bool(value.verified),
    notes: str(value.notes).slice(0, 4000),
    publisher: str(value.publisher).slice(0, 300),
    place: str(value.place).slice(0, 300),
    edition: str(value.edition).slice(0, 100),
    page: str(value.page).slice(0, 100),
    createdAt: iso(value.createdAt, nowIso()),
  };
}

function normalizeFootnote(value: unknown): Footnote | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  const referenceId = str(value.referenceId);
  if (!id || !referenceId) return null;
  return {
    id,
    referenceId,
    page: str(value.page).slice(0, 100),
    customText: typeof value.customText === 'string' ? str(value.customText).slice(0, 1000) : undefined,
    createdAt: iso(value.createdAt, nowIso()),
  };
}

function normalizeFootnoteSettings(value: unknown, language: ResearchLanguage): FootnoteSettings {
  const defaults = createFootnoteSettings(language);
  const record = isRecord(value) ? value : {};
  return {
    style: record.style === 'french' || record.style === 'arabic' ? record.style : defaults.style,
    repeatRule:
      record.repeatRule === 'full' || record.repeatRule === 'short' || record.repeatRule === 'ibid'
        ? record.repeatRule
        : defaults.repeatRule,
    previousRule:
      record.previousRule === 'ibid' || record.previousRule === 'opcit' || record.previousRule === 'short'
        ? record.previousRule
        : defaults.previousRule,
    numberFormat:
      record.numberFormat === 'arabic-indic' || record.numberFormat === 'western'
        ? record.numberFormat
        : defaults.numberFormat,
    startNumber:
      typeof record.startNumber === 'number' && Number.isFinite(record.startNumber)
        ? Math.max(1, Math.min(99, Math.round(record.startNumber)))
        : defaults.startNumber,
    includeUrl: bool(record.includeUrl, defaults.includeUrl),
    pageLabel: str(record.pageLabel).slice(0, 30) || defaults.pageLabel,
    editionLabel: str(record.editionLabel).slice(0, 40) || defaults.editionLabel,
    sourceLabel: str(record.sourceLabel).slice(0, 40) || defaults.sourceLabel,
    customNote: str(record.customNote).slice(0, 4000),
  };
}

function normalizeSlide(value: unknown): Slide | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  if (!id) return null;
  const image = str(value.image);
  return {
    id,
    title: str(value.title).slice(0, 300),
    body: str(value.body).slice(0, 20_000),
    notes: str(value.notes).slice(0, 10_000),
    ...(/^(data:image\/(png|jpeg|jpg|webp);base64,|https?:\/\/)/i.test(image)
      ? { image: image.slice(0, 5_000_000) }
      : {}),
  };
}

function normalizePresentation(value: unknown): Presentation | undefined {
  if (!isRecord(value)) return undefined;
  const slides = Array.isArray(value.slides)
    ? value.slides.map(normalizeSlide).filter((slide): slide is Slide => slide !== null)
    : [];
  if (slides.length === 0) return undefined;
  return {
    template: pick<PresentationTemplateId>(value.template, PRESENTATION_TEMPLATES, 'violet'),
    slides,
    updatedAt: iso(value.updatedAt, nowIso()),
  };
}

function normalizeChatMessage(value: unknown): AssistantChatMessage | null {
  if (!isRecord(value)) return null;
  const content = str(value.content).slice(0, 20_000);
  if (!content) return null;
  const role = value.role === 'assistant' ? 'assistant' : value.role === 'user' ? 'user' : null;
  if (!role) return null;
  return {
    id: str(value.id) || `msg-${Math.random().toString(36).slice(2)}`,
    role,
    content,
    isDemo: bool(value.isDemo),
    createdAt: iso(value.createdAt, nowIso()),
  };
}

function normalizeAssistant(value: unknown): AssistantState {
  const record = isRecord(value) ? value : {};
  const rawSteps = isRecord(record.steps) ? record.steps : {};
  const steps = Object.fromEntries(
    ASSISTANT_STEP_IDS.map((stepId) => {
      const raw = rawSteps[stepId];
      if (!isRecord(raw)) return [stepId, emptyAssistantStep()];
      const messages = Array.isArray(raw.messages)
        ? raw.messages
            .map(normalizeChatMessage)
            .filter((message): message is AssistantChatMessage => message !== null)
            .slice(-40)
        : [];
      const state: AssistantStepState = {
        status:
          raw.status === 'generated' ||
          raw.status === 'accepted' ||
          raw.status === 'rejected'
            ? raw.status
            : 'idle',
        suggestion: str(raw.suggestion).slice(0, 30_000),
        isDemo: bool(raw.isDemo),
        messages,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
      };
      return [stepId, state];
    }),
  ) as Record<AssistantStepId, AssistantStepState>;
  return {
    steps,
    lastStep:
      typeof record.lastStep === 'string' &&
      (ASSISTANT_STEP_IDS as readonly string[]).includes(record.lastStep)
        ? (record.lastStep as AssistantStepId)
        : undefined,
  };
}

/**
 * Defensive normalisation for projects loaded from Supabase, localStorage or
 * a cache. Invalid core identity fields make the project unreadable; everything
 * else is repaired with safe defaults.
 */
export function normalizeProject(value: unknown): Project | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  const title = str(value.title).trim();
  if (!id || !title) return null;

  const rawChapters = Array.isArray(value.chapters)
    ? value.chapters.map(normalizeChapter).filter((chapter): chapter is Chapter => chapter !== null)
    : [];
  const chapterIds = new Set(rawChapters.map((chapter) => chapter.id));
  const chapters = rawChapters.map((chapter) => {
    if (chapter.parentId === chapter.id) return { ...chapter, parentId: null };
    if (chapter.parentId && !chapterIds.has(chapter.parentId)) return { ...chapter, parentId: null };
    return chapter;
  });

  const references = Array.isArray(value.references)
    ? value.references
        .map(normalizeReference)
        .filter((reference): reference is Reference => reference !== null)
    : [];

  const language = pick<ResearchLanguage>(value.language, RESEARCH_LANGUAGES, 'ar');
  const workType = pick<WorkType>(value.workType, WORK_TYPES, 'expose');
  const level = pick<StudyLevel>(value.level, STUDY_LEVELS, 'licence3');
  const status = pick<ProjectStatus>(value.status, PROJECT_STATUSES, 'draft');
  const createdAt = iso(value.createdAt, nowIso());
  const chaptersCount =
    typeof value.chaptersCount === 'number' && Number.isFinite(value.chaptersCount)
      ? Math.max(1, Math.min(12, Math.round(value.chaptersCount)))
      : Math.max(
          1,
          chapters.filter((chapter) => chapter.parentId === null).length - 2,
        );

  const project: Project = {
    schemaVersion: 1,
    id,
    title: title.slice(0, 300),
    major: str(value.major).slice(0, 300),
    level,
    university: str(value.university).slice(0, 300),
    language,
    workType,
    chaptersCount,
    status,
    createdAt,
    updatedAt: iso(value.updatedAt, createdAt),
    chapters,
    references,
    footnotes: Array.isArray(value.footnotes)
      ? value.footnotes.map(normalizeFootnote).filter((footnote): footnote is Footnote => footnote !== null)
      : [],
    footnoteSettings: normalizeFootnoteSettings(value.footnoteSettings, language),
    presentation: normalizePresentation(value.presentation),
    assistant: normalizeAssistant(value.assistant),
  };

  // Touch the helper to guarantee loaded content can always be counted safely.
  void projectWords(project);
  return project;
}

/** Ensures a brand-new presentation respects the project's language. */
export function ensurePresentationSlides(
  presentation: Presentation,
  language: ResearchLanguage,
): Presentation {
  if (presentation.slides.length > 0) return presentation;
  return {
    ...presentation,
    slides: [createBlankSlide(language, 1)],
    updatedAt: nowIso(),
  };
}
