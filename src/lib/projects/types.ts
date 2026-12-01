import type {
  AssistantStepId,
  PresentationTemplateId,
  ProjectStatus,
  ReferenceType,
  ResearchLanguage,
  StudyLevel,
  WorkType,
} from '@shared/academic';

export type {
  AssistantStepId,
  PresentationTemplateId,
  ProjectStatus,
  ReferenceType,
  ResearchLanguage,
  StudyLevel,
  WorkType,
} from '@shared/academic';

export interface Chapter {
  id: string;
  title: string;
  content: string;
  parentId: string | null;
  order: number;
}

export interface Reference {
  id: string;
  author: string;
  title: string;
  year: string;
  url: string;
  type: ReferenceType;
  verified: boolean;
  notes: string;
  publisher?: string;
  place?: string;
  edition?: string;
  page?: string;
  createdAt: string;
}

export type AssistantStepStatus = 'idle' | 'generated' | 'accepted' | 'rejected';

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isDemo: boolean;
  createdAt: string;
}

export interface AssistantStepState {
  status: AssistantStepStatus;
  suggestion: string;
  isDemo: boolean;
  messages: AssistantChatMessage[];
  updatedAt?: string;
}

export type AssistantState = {
  steps: Record<AssistantStepId, AssistantStepState>;
  lastStep?: AssistantStepId;
};

export type FootnoteStyle = 'arabic' | 'french';
export type FootnoteRepeatRule = 'full' | 'short' | 'ibid';
export type FootnotePreviousRule = 'ibid' | 'opcit' | 'short';
export type FootnoteNumberFormat = 'western' | 'arabic-indic';

export interface FootnoteSettings {
  style: FootnoteStyle;
  repeatRule: FootnoteRepeatRule;
  previousRule: FootnotePreviousRule;
  numberFormat: FootnoteNumberFormat;
  startNumber: number;
  includeUrl: boolean;
  pageLabel: string;
  editionLabel: string;
  sourceLabel: string;
  customNote: string;
}

export interface Footnote {
  id: string;
  referenceId: string;
  page: string;
  customText?: string;
  createdAt: string;
}

export interface Slide {
  id: string;
  title: string;
  body: string;
  image?: string;
  notes: string;
}

export interface Presentation {
  template: PresentationTemplateId;
  slides: Slide[];
  updatedAt: string;
}

export interface Project {
  schemaVersion: 1;
  id: string;
  title: string;
  major: string;
  level: StudyLevel;
  university: string;
  language: ResearchLanguage;
  workType: WorkType;
  chaptersCount: number;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  chapters: Chapter[];
  references: Reference[];
  footnotes: Footnote[];
  footnoteSettings: FootnoteSettings;
  presentation?: Presentation;
  assistant: AssistantState;
}

export interface ProjectInput {
  title: string;
  major: string;
  level: StudyLevel;
  university: string;
  language: ResearchLanguage;
  workType: WorkType;
  chaptersCount: number;
}

export interface ProjectSummary {
  id: string;
  title: string;
  workType: WorkType;
  language: ResearchLanguage;
  status: ProjectStatus;
  updatedAt: string;
  createdAt: string;
  chapters: number;
  references: number;
  words: number;
  progress: number;
  hasPresentation: boolean;
}

export interface ChapterTreeNode extends Chapter {
  children: Chapter[];
}
