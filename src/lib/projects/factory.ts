import type {
  AssistantState,
  AssistantStepState,
  Chapter,
  FootnoteSettings,
  Project,
  ProjectInput,
  ProjectSummary,
  Presentation,
  PresentationTemplateId,
  Reference,
  ResearchLanguage,
} from './types';
import { ASSISTANT_STEP_IDS } from '@shared/academic';
import { countWords, stripHtml } from './text';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

const chapterWords: Record<ResearchLanguage, { intro: string; chapter: (n: string) => string; conclusion: string }> = {
  ar: {
    intro: 'المقدمة',
    chapter: (n) => `الفصل ${n}`,
    conclusion: 'الخاتمة',
  },
  fr: {
    intro: 'Introduction',
    chapter: (n) => `Chapitre ${n}`,
    conclusion: 'Conclusion',
  },
  en: {
    intro: 'Introduction',
    chapter: (n) => `Chapter ${n}`,
    conclusion: 'Conclusion',
  },
};

const arabicOrdinals = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'العاشر',
];

export function defaultChapterTitle(language: ResearchLanguage, index: number): string {
  if (index === 0) return chapterWords[language].intro;
  if (language === 'ar') {
    return `الفصل ${arabicOrdinals[index - 1] ?? index}`;
  }
  return chapterWords[language].chapter(String(index));
}

export function defaultIntroTitle(language: ResearchLanguage): string {
  return chapterWords[language].intro;
}

export function defaultConclusionTitle(language: ResearchLanguage): string {
  return chapterWords[language].conclusion;
}

export function createChapter(
  title: string,
  order: number,
  parentId: string | null = null,
  content = '',
): Chapter {
  return { id: createId(), title, content, parentId, order };
}

export function createFootnoteSettings(language: ResearchLanguage): FootnoteSettings {
  return {
    style: language === 'fr' ? 'french' : 'arabic',
    repeatRule: 'short',
    previousRule: 'ibid',
    numberFormat: language === 'ar' ? 'arabic-indic' : 'western',
    startNumber: 1,
    includeUrl: false,
    pageLabel: language === 'fr' ? 'p.' : 'ص.',
    editionLabel: language === 'fr' ? 'éd.' : 'الطبعة',
    sourceLabel: language === 'fr' ? 'In' : 'في',
    customNote: '',
  };
}

export function emptyAssistantStep(): AssistantStepState {
  return { status: 'idle', suggestion: '', isDemo: false, messages: [] };
}

export function createAssistantState(): AssistantState {
  const steps = Object.fromEntries(
    ASSISTANT_STEP_IDS.map((id) => [id, emptyAssistantStep()]),
  ) as AssistantState['steps'];
  return { steps };
}

const presentationTitle: Record<ResearchLanguage, (index: number) => string> = {
  ar: (index) => (index === 1 ? 'شريحة الغلاف' : `الشريحة ${index}`),
  fr: (index) => (index === 1 ? 'Diapositive de titre' : `Diapositive ${index}`),
  en: (index) => (index === 1 ? 'Title slide' : `Slide ${index}`),
};

export function createBlankSlide(language: ResearchLanguage, index: number, title = '') {
  return {
    id: createId(),
    title: title || presentationTitle[language](index),
    body: '',
    notes: '',
  };
}

export function createPresentation(
  project: Pick<Project, 'language' | 'title'>,
  slideCount: number,
  template: PresentationTemplateId,
): Presentation {
  const count = Math.min(20, Math.max(1, Math.round(slideCount)));
  const slides = Array.from({ length: count }, (_, index) => {
    const slide = createBlankSlide(project.language, index + 1);
    if (index === 0) slide.title = project.title;
    return slide;
  });
  return { template, slides, updatedAt: nowIso() };
}

export function createReference(input: Omit<Reference, 'id' | 'createdAt'>): Reference {
  return { ...input, id: createId(), createdAt: nowIso() };
}

export function createProject(input: ProjectInput): Project {
  const language = input.language;
  const count = Math.min(12, Math.max(1, Math.round(input.chaptersCount)));
  const chapters: Chapter[] = [
    createChapter(defaultIntroTitle(language), 0),
    ...Array.from({ length: count }, (_, index) =>
      createChapter(defaultChapterTitle(language, index + 1), index + 1),
    ),
    createChapter(defaultConclusionTitle(language), count + 1),
  ];

  return {
    schemaVersion: 1,
    id: createId(),
    title: input.title.trim(),
    major: input.major.trim(),
    level: input.level,
    university: input.university.trim(),
    language,
    workType: input.workType,
    chaptersCount: count,
    status: 'draft',
    createdAt: nowIso(),
    updatedAt: nowIso(),
    chapters,
    references: [],
    footnotes: [],
    footnoteSettings: createFootnoteSettings(language),
    assistant: createAssistantState(),
  };
}

export function projectWords(project: Project): number {
  return project.chapters.reduce((total, chapter) => total + countWords(stripHtml(chapter.content)), 0);
}

export function projectRootChapters(project: Project): Chapter[] {
  return project.chapters
    .filter((chapter) => chapter.parentId === null)
    .sort((a, b) => a.order - b.order);
}

export function projectProgress(project: Project): number {
  const roots = projectRootChapters(project);
  if (roots.length === 0) return 0;
  const started = roots.filter((chapter) => countWords(stripHtml(chapter.content)) >= 40).length;
  return Math.min(100, Math.round((started / roots.length) * 100));
}

export function summarizeProject(project: Project): ProjectSummary {
  return {
    id: project.id,
    title: project.title,
    workType: project.workType,
    language: project.language,
    status: project.status,
    updatedAt: project.updatedAt,
    createdAt: project.createdAt,
    chapters: projectRootChapters(project).length,
    references: project.references.length,
    words: projectWords(project),
    progress: projectProgress(project),
    hasPresentation: Boolean(project.presentation && project.presentation.slides.length > 0),
  };
}

export function markProjectEdited(project: Project): Project {
  return {
    ...project,
    status: project.status === 'completed' ? 'completed' : 'in_progress',
    updatedAt: nowIso(),
  };
}
