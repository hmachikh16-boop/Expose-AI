import type { Footnote, Project, Reference } from '../projects/types';
import { createReference, defaultChapterTitle } from '../projects/factory';
import { countWords, stripHtml } from '../projects/text';
import {
  loadDirectAiConfig,
  requestDirectCompletion,
  type DirectAiConfig,
} from '../ai/direct';
import { DraftError } from './errors';
import { markdownToHtml, type CitationSourceMap } from './markdown';
import { rankCandidates, searchOpenAlex, type SourceCandidate } from './openalex';

export type DraftPhase = 'planning' | 'searching' | 'selecting' | 'writing' | 'assembling' | 'done';

export interface DraftProgress {
  phase: DraftPhase;
  current: number;
  total: number;
  label?: string;
}

export interface DraftSection {
  id: string;
  kind: 'intro' | 'chapter' | 'conclusion';
  title: string;
  html: string;
  words: number;
  citationCount: number;
  referenceIds: string[];
}

export interface DraftResult {
  id: string;
  createdAt: string;
  provider: string;
  model: string;
  sections: DraftSection[];
  references: Reference[];
  footnotes: Footnote[];
  words: number;
}

export interface GenerateDraftOptions {
  project: Project;
  chapterCount?: number;
  sourceCount?: number;
  sourceType?: 'article' | 'book';
  targetPages?: number;
  onProgress?: (progress: DraftProgress) => void;
  signal?: AbortSignal;
}

interface PlanChapter {
  title: string;
  sections: string[];
}

interface DraftPlan {
  queries: string[];
  introTitle: string;
  chapters: PlanChapter[];
  conclusionTitle: string;
}

interface SelectionResponse {
  ids?: unknown;
}

const MAX_SECTION_TOKENS = 4_096;
const REQUEST_TIMEOUT_MS = 120_000;
const MIN_SOURCE_COUNT = 6;
const MAX_SOURCE_COUNT = 16;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function sectionKind(index: number, total: number): DraftSection['kind'] {
  if (index === 0) return 'intro';
  if (index === total - 1) return 'conclusion';
  return 'chapter';
}

function languageName(language: Project['language']): string {
  if (language === 'ar') return 'Arabic';
  if (language === 'fr') return 'French';
  return 'English';
}

function levelName(project: Project): string {
  if (project.language === 'ar') {
    const labels: Record<Project['level'], string> = {
      licence1: 'السنة الأولى ليسانس',
      licence2: 'السنة الثانية ليسانس',
      licence3: 'السنة الثالثة ليسانس',
      master1: 'السنة الأولى ماستر',
      master2: 'السنة الثانية ماستر',
      doctorate: 'دكتوراه',
      other: 'مستوى آخر',
    };
    return labels[project.level];
  }
  return project.level;
}

export function parseJsonLoose<T>(text: string): T | null {
  const trimmed = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // Some models wrap JSON in prose; try the outermost object.
  }
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1)) as T;
    } catch {
      return null;
    }
  }
  return null;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DraftError('cancelled'));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DraftError('cancelled'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function ask(
  config: DirectAiConfig,
  system: string,
  user: string,
  maxTokens: number,
  temperature: number,
  signal?: AbortSignal,
): Promise<string> {
  if (signal?.aborted) throw new DraftError('cancelled');
  const content = await requestDirectCompletion(
    {
      system,
      messages: [{ role: 'user', content: user }],
      maxTokens,
      temperature,
    },
    config,
    REQUEST_TIMEOUT_MS,
    signal,
  );
  if (!content.trim()) throw new DraftError('ai_failed', 'empty_completion');
  return content.trim();
}

async function askJson<T>(
  config: DirectAiConfig,
  system: string,
  user: string,
  maxTokens: number,
  temperature: number,
  signal?: AbortSignal,
): Promise<T> {
  const content = await ask(config, system, user, maxTokens, temperature, signal);
  const parsed = parseJsonLoose<T>(content);
  if (!parsed) throw new DraftError('invalid_plan', 'invalid_json');
  return parsed;
}

function planPrompt(project: Project, chapterCount: number): { system: string; user: string } {
  const language = languageName(project.language);
  return {
    system:
      'You are an experienced academic research planner for Algerian university students. ' +
      'Return ONLY valid JSON. Never add markdown fences or commentary.',
    user: `Plan a complete research paper.

Title: ${project.title}
Field: ${project.major}
Level: ${levelName(project)}
University: ${project.university}
Work type: ${project.workType}
Text language: ${language}
Number of body chapters: ${chapterCount}

Return JSON with exactly this shape:
{
  "queries": ["4 to 6 short English search queries for OpenAlex"],
  "introTitle": "title of the introduction in ${language}",
  "chapters": [
    { "title": "chapter title in ${language}", "sections": ["2 to 4 subsection titles in ${language}"] }
  ],
  "conclusionTitle": "title of the conclusion in ${language}"
}

Rules:
- Produce exactly ${chapterCount} chapter objects.
- Chapter titles must be specific to the paper, not generic placeholders.
- The search queries must be in English and target the scientific literature (include the country/region when relevant).
- Do not invent references, authors, years or facts.`,
  };
}

function normalizePlan(plan: DraftPlan, project: Project, chapterCount: number, existingChapters: string[]): DraftPlan {
  const rawQueries = Array.isArray(plan.queries) ? plan.queries : [];
  const queries = [...new Set(rawQueries.map((query) => String(query).trim()).filter((query) => query.length >= 3))].slice(0, 6);
  if (queries.length < 2) queries.push(`${project.title} review`, `${project.major} research`);

  const rawChapters = Array.isArray(plan.chapters) ? plan.chapters : [];
  const chapters: PlanChapter[] = [];
  for (let index = 0; index < chapterCount; index += 1) {
    const item = rawChapters[index];
    const fallbackTitle = existingChapters[index] || defaultChapterTitle(project.language, index + 1);
    const title = String(item?.title ?? '').trim() || fallbackTitle;
    const sections = Array.isArray(item?.sections)
      ? item.sections.map((section) => String(section).trim()).filter(Boolean).slice(0, 4)
      : [];
    chapters.push({ title: title.slice(0, 180), sections });
  }

  return {
    queries,
    introTitle: String(plan.introTitle ?? '').trim() || (project.language === 'ar' ? 'المقدمة' : 'Introduction'),
    chapters,
    conclusionTitle:
      String(plan.conclusionTitle ?? '').trim() || (project.language === 'ar' ? 'الخاتمة' : 'Conclusion'),
  };
}

async function buildPlan(
  project: Project,
  chapterCount: number,
  existingChapters: string[],
  config: DirectAiConfig,
  signal?: AbortSignal,
): Promise<DraftPlan> {
  const prompt = planPrompt(project, chapterCount);
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const raw = await askJson<DraftPlan>(
        config,
        prompt.system,
        attempt === 0
          ? prompt.user
          : `${prompt.user}\n\nPrevious answer was invalid. Return ONLY the JSON object, without any text before or after it.`,
        1_600,
        0.35,
        signal,
      );
      return normalizePlan(raw, project, chapterCount, existingChapters);
    } catch (error) {
      lastError = error;
      if (signal?.aborted) throw new DraftError('cancelled');
    }
  }
  if (lastError instanceof DraftError) throw lastError;
  throw new DraftError('invalid_plan');
}

function sourceAuthorLine(candidate: SourceCandidate, language: Project['language']): string {
  if (candidate.authors.length === 0) {
    return language === 'ar' ? 'مؤلف غير معروف' : 'Auteur inconnu';
  }
  if (candidate.authors.length <= 3) return candidate.authors.join(language === 'ar' ? '، ' : ', ');
  const suffix = language === 'ar' ? ' وآخرون' : ' et al.';
  return `${candidate.authors.slice(0, 3).join(language === 'ar' ? '، ' : ', ')}${suffix}`;
}

function buildEdition(candidate: SourceCandidate, language: Project['language']): string {
  if (candidate.type !== 'article') return '';
  const volumeLabel = language === 'ar' ? 'المجلد' : 'vol.';
  const issueLabel = language === 'ar' ? 'العدد' : 'no.';
  return [
    candidate.volume ? `${volumeLabel} ${candidate.volume}` : '',
    candidate.issue ? `${issueLabel} ${candidate.issue}` : '',
  ]
    .filter(Boolean)
    .join(language === 'ar' ? '، ' : ', ');
}

async function chooseSources(
  candidates: SourceCandidate[],
  sourceCount: number,
  project: Project,
  queries: string[],
  config: DirectAiConfig,
  signal?: AbortSignal,
): Promise<SourceCandidate[]> {
  const ranked = rankCandidates(candidates, [...queries, project.title]).slice(0, 30);
  if (ranked.length <= sourceCount) return ranked;

  const lines = ranked
    .map(
      (candidate, index) =>
        `${index + 1}. [${candidate.openAlexId}] ${candidate.title} (${candidate.year}) — ${candidate.venue}. ` +
        `${candidate.abstract.slice(0, 380)}`,
    )
    .join('\n');

  const prompt = `Choose the ${sourceCount} most relevant and credible academic sources for this research paper.

Title: ${project.title}
Field: ${project.major}
Country/region: ${project.university}

Candidates:
${lines}

Return ONLY JSON: {"ids":["W123","W456"]}
Rules:
- Use only IDs that appear above. Never invent an ID.
- Prefer peer-reviewed articles about the paper's topic.
- Prefer sources about Algeria, North Africa or the Mediterranean when available.
- Prefer recent sources, but keep seminal reviews when they are essential.
- Return exactly ${sourceCount} IDs when possible.`;

  try {
    const response = await askJson<SelectionResponse>(
      config,
      'You select real academic sources. Return only valid JSON and never invent identifiers.',
      prompt,
      900,
      0.2,
      signal,
    );
    const wanted = new Set(
      (Array.isArray(response.ids) ? response.ids : [])
        .map((id) => String(id).replace(/^https?:\/\/openalex\.org\//i, '').trim())
        .filter((id) => /^W\d+$/i.test(id)),
    );
    const selected = ranked.filter((candidate) => wanted.has(candidate.openAlexId));
    if (selected.length >= Math.min(5, sourceCount)) return selected.slice(0, sourceCount);
  } catch (error) {
    if (signal?.aborted) throw new DraftError('cancelled');
    // Fall through to the deterministic ranking.
  }

  const selected = ranked.slice(0, sourceCount);
  const algerian = ranked.filter((candidate) => /alger/i.test(`${candidate.title} ${candidate.abstract}`));
  for (const candidate of algerian) {
    if (selected.length >= sourceCount) break;
    if (!selected.some((item) => item.openAlexId === candidate.openAlexId)) selected.push(candidate);
  }
  return selected.slice(0, sourceCount);
}

function buildReferences(
  sources: SourceCandidate[],
  project: Project,
): { references: Reference[]; sourceMap: CitationSourceMap } {
  const references: Reference[] = [];
  const sourceMap: CitationSourceMap = {};
  sources.forEach((candidate, index) => {
    const reference = createReference({
      author: sourceAuthorLine(candidate, project.language),
      title: candidate.title,
      year: candidate.year,
      url: candidate.url,
      type: candidate.type,
      verified: true,
      notes: `OpenAlex ${candidate.openAlexId} · DOI ${candidate.doi}`,
      publisher: candidate.venue || (candidate.type === 'thesis' ? project.university : ''),
      place: '',
      edition: buildEdition(candidate, project.language),
      page: candidate.pages,
    });
    references.push(reference);
    sourceMap[`S${index + 1}`] = { referenceId: reference.id };
  });
  return { references, sourceMap };
}

function sourcesBlock(sources: SourceCandidate[]): string {
  return sources
    .map(
      (source, index) =>
        `S${index + 1} | ${source.authors.slice(0, 3).join('; ') || '—'} | ${source.title} | ${source.year} | ` +
        `${source.venue || '—'} | ${source.pages || '—'} | DOI: ${source.doi}\n` +
        `   Abstract: ${source.abstract || 'No abstract available.'}`,
    )
    .join('\n');
}

function writingSystem(project: Project): string {
  if (project.language === 'ar') {
    return `أنت باحث أكاديمي جزائري متمكن، تكتب مسودة أولية لبحث جامعي بالعربية الفصحى بأسلوب علمي رصين ومترابط.

قواعد إلزامية:
1. استخدم فقط المصادر المذكورة في قائمة المصادر. لا تضف أي مرجع من عندك.
2. بعد كل معلومة أو فكرة مستمدة من مصدر، أضف علامة توثيق بالشكل [[S1|رقم الصفحة]] أو [[S1]] إذا لم تكن الصفحة معروفة.
3. لا تختلق أرقاماً أو إحصاءات أو نتائج أو أسماء باحثين. إذا لم توجد معلومة في المصادر، اكتب تحليلاً عاماً دون رقم.
4. لا تكتب قائمة مراجع أو مصادر في نهاية النص.
5. لا تستخدم جداول أو صوراً.
6. استخدم عناوين فرعية ### عند الحاجة، وفقرات واضحة.
7. لا تبدأ النص بعنوان القسم.
8. التزم بالطول المطلوب، واكتب فقرات مترابطة لا نقاطاً مختصرة.
9. أدرج 1-2 اقتباساً مباشراً («...») من المصادر في كل قسم، متبوعاً بعلامة [[S1|صفحات]]، لتوثيق النص.`;
  }
  return `You are an experienced academic writer. Write the initial draft of a university research paper in ${languageName(project.language)} with a precise, formal academic style.

Mandatory rules:
1. Use only the sources listed below. Never add or invent a reference.
2. After every claim taken from a source, add a citation marker like [[S1|page]] or [[S1]] when the page is unknown.
3. Never invent numbers, statistics, findings or author names.
4. Do not write a bibliography or a reference list at the end.
5. Do not use tables or images.
6. Use ### subheadings when useful and write clear paragraphs.
7. Do not start with the section title.
8. Respect the requested length and write connected paragraphs, not bullet points.
9. Include 1-2 short direct quotes ("...") from the sources in each section, followed by [[S1|pages]], to document the text.`;
}

function sectionWordTarget(kind: DraftSection['kind'], targetPages: number | undefined, totalSections: number): { min: number; max: number } {
  if (!targetPages) {
    if (kind === 'intro') return { min: 550, max: 750 };
    if (kind === 'conclusion') return { min: 400, max: 600 };
    return { min: 750, max: 1000 };
  }
  const totalWords = Math.max(900, Math.round(targetPages * 275));
  const intro = Math.max(250, Math.round(totalWords * 0.16));
  const conclusion = Math.max(220, Math.round(totalWords * 0.14));
  const bodySections = Math.max(1, totalSections - 2);
  const body = Math.max(280, Math.round((totalWords - intro - conclusion) / bodySections));
  const base = kind === 'intro' ? intro : kind === 'conclusion' ? conclusion : body;
  return { min: Math.max(180, Math.round(base * 0.85)), max: Math.max(260, Math.round(base * 1.15)) };
}

function writingInstructions(kind: DraftSection['kind'], project: Project, target: { min: number; max: number }): string {
  const range = project.language === 'ar' ? `${target.min} إلى ${target.max} كلمة` : `${target.min} to ${target.max} words`;
  if (project.language === 'ar') {
    if (kind === 'intro') {
      return `اكتب مقدمة أكاديمية تتضمن: السياق، الإشكالية، أسئلة البحث، الفرضيات، المنهج، وخطة البحث. استشهد بـ 3 إلى 5 مصادر. أدرج اقتباسين مباشرين قصيرين ("...") من المصادر. الطول: ${range}.`;
    }
    if (kind === 'conclusion') {
      return `اكتب خاتمة تلخص النتائج، تجيب عن الإشكالية، تقيم الفرضيات، وتقدم توصيات وآفاقًا. لا تضف معلومات جديدة. استشهد بـ 2 إلى 3 مصادر عند الحاجة. أدرج اقتباسًا مباشرًا قصيرًا (واحدًا) من مصدر. الطول: ${range}.`;
    }
    return `اكتب فصلاً أكاديميًا مترابطًا بعناوين فرعية. حلّل بدل الاكتفاء بالوصف. اربطه بالإشكالية والفرضيات. استشهد بـ 4 إلى 6 مصادر. أدرج 1-2 اقتباسين مباشرين قصيرين ("...") من المصادر متبوعين بـ [[S1|صفحة]]. الطول: ${range}.`;
  }
  if (kind === 'intro') {
    return `Write an academic introduction with context, problem statement, research questions, hypotheses, method and paper structure. Cite 3 to 5 sources. Include 1-2 short direct quotes ("...") from sources. Length: ${range}.`;
  }
  if (kind === 'conclusion') {
    return `Write a conclusion summarizing findings, answering the problem, assessing hypotheses and giving recommendations and perspectives. Do not add new information. Cite 2 to 3 sources when needed. Include one short direct quote. Length: ${range}.`;
  }
  return `Write a coherent chapter with subheadings. Analyse rather than merely describe. Link it to the problem statement. Cite 4 to 6 sources. Include 1-2 short direct quotes ("...") from sources, followed by [[S1|pages]]. Length: ${range}.`;
}

function writingUserPrompt(
  project: Project,
  plan: DraftPlan,
  sectionTitle: string,
  index: number,
  total: number,
  sources: SourceCandidate[],
  previousTail: string,
  targetPages: number | undefined,
): string {
  const kind = sectionKind(index, total);
  const target = sectionWordTarget(kind, targetPages, total);
  const outline = plan.chapters
    .map((chapter, chapterIndex) => `${chapterIndex + 1}. ${chapter.title} — ${chapter.sections.join('؛ ')}`)
    .join('\n');
  const current = index > 0 && index <= plan.chapters.length ? plan.chapters[index - 1] : undefined;
  const sectionLabel =
    kind === 'intro' ? plan.introTitle : kind === 'conclusion' ? plan.conclusionTitle : current?.title ?? sectionTitle;

  if (project.language === 'ar') {
    return `عنوان البحث: ${project.title}
التخصص: ${project.major}
المستوى: ${levelName(project)}
الجامعة: ${project.university}
نوع العمل: ${project.workType}

المطلوب الآن: ${sectionLabel}
نوع القسم: ${kind === 'intro' ? 'مقدمة' : kind === 'conclusion' ? 'خاتمة' : 'فصل'}

الخطة العامة:
${outline}

${current?.sections?.length ? `عناوين فرعية مقترحة لهذا الفصل:\n${current.sections.map((section) => `- ${section}`).join('\n')}` : ''}

المصادر المتاحة (استخدم رموزها فقط):
${sourcesBlock(sources)}

${previousTail ? `آخر ما كُتب في القسم السابق (للسياق فقط، لا تنسخه):\n${previousTail}\n` : ''}

التعليمات: ${writingInstructions(kind, project, target)}

اكتب الآن نص القسم كاملاً. لا تضع عنوان القسم في البداية، ولا تكتب قائمة مراجع.`;
  }

  return `Paper title: ${project.title}
Field: ${project.major}
Level: ${levelName(project)}
University: ${project.university}
Work type: ${project.workType}

Write now: ${sectionLabel}
Section type: ${kind}

Outline:
${outline}

${current?.sections?.length ? `Suggested subheadings:\n${current.sections.map((section) => `- ${section}`).join('\n')}` : ''}

Available sources (use these codes only):
${sourcesBlock(sources)}

${previousTail ? `End of the previous section (context only, do not copy):\n${previousTail}\n` : ''}

Instructions: ${writingInstructions(kind, project, target)}

Write the full section now. Do not start with the section title and do not add a bibliography.`;
}

async function writeSection(
  project: Project,
  plan: DraftPlan,
  sources: SourceCandidate[],
  sourceMap: CitationSourceMap,
  index: number,
  total: number,
  previousTail: string,
  config: DirectAiConfig,
  startNumber: number,
  targetPages: number | undefined,
  signal?: AbortSignal,
): Promise<{ section: DraftSection; footnotes: Footnote[]; nextNumber: number }> {
  const kind = sectionKind(index, total);
  const chapter = index > 0 && index <= plan.chapters.length ? plan.chapters[index - 1] : undefined;
  const title =
    kind === 'intro'
      ? plan.introTitle
      : kind === 'conclusion'
        ? plan.conclusionTitle
        : chapter?.title ?? defaultChapterTitle(project.language, index);
  const prompt = writingUserPrompt(project, plan, title, index, total, sources, previousTail, targetPages);

  let best: { html: string; footnotes: Footnote[]; nextNumber: number; citationCount: number; referenceIds: string[]; words: number } | null =
    null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const content = await ask(
      config,
      writingSystem(project),
      attempt === 0
        ? prompt
        : `${prompt}\n\nملاحظة تصحيحية: النص السابق كان قصيراً أو خالياً من الإحالات. أعد كتابته مع 4 إحالات على الأقل وطول كافٍ.`,
      MAX_SECTION_TOKENS,
      attempt === 0 ? 0.65 : 0.55,
      signal,
    );
    const conversion = markdownToHtml(content, sourceMap, startNumber, title);
    const words = countWords(stripHtml(conversion.html));
    if (!best || words > best.words || conversion.citationCount > best.citationCount) {
      best = {
        html: conversion.html,
        footnotes: conversion.footnotes,
        nextNumber: conversion.nextNumber,
        citationCount: conversion.citationCount,
        referenceIds: conversion.citedReferenceIds,
        words,
      };
    }
    if (words >= 250 && conversion.citationCount > 0) break;
  }

  if (!best || !best.html.trim()) throw new DraftError('empty_result');

  const section: DraftSection = {
    id: `${Date.now().toString(36)}-${index}`,
    kind,
    title,
    html: best.html,
    words: countWords(stripHtml(best.html)),
    citationCount: best.citationCount,
    referenceIds: [...new Set(best.referenceIds)],
  };
  return { section, footnotes: best.footnotes, nextNumber: best.nextNumber };
}

/**
 * End-to-end pipeline: plan the paper, retrieve real DOI-backed sources from
 * OpenAlex, select them, write each section with inline citation markers, and
 * return a reviewable draft. Nothing is written to the project until the user
 * explicitly confirms in the UI.
 */
export async function generateFullDraft(options: GenerateDraftOptions): Promise<DraftResult> {
  const config = loadDirectAiConfig();
  if (!config) throw new DraftError('not_configured');

  const { project, signal, onProgress } = options;
  const chapterCount = clamp(options.chapterCount ?? project.chaptersCount, 1, 8);
  const sourceCount = clamp(options.sourceCount ?? 12, MIN_SOURCE_COUNT, MAX_SOURCE_COUNT);
  const sourceType = options.sourceType ?? 'book';
  const targetPages = options.targetPages ? clamp(options.targetPages, 3, 30) : undefined;
  const typeFilter = sourceType === 'book' ? 'book|book-chapter' : 'article';

  const progress = (next: DraftProgress) => onProgress?.(next);
  progress({ phase: 'planning', current: 0, total: 1 });

  const existingRoots = project.chapters
    .filter((chapter) => chapter.parentId === null)
    .sort((a, b) => a.order - b.order);
  const existingBodyTitles = existingRoots.slice(1, -1).map((chapter) => chapter.title);

  const plan = await buildPlan(project, chapterCount, existingBodyTitles, config, signal);

  progress({ phase: 'searching', current: 0, total: plan.queries.length });
  const candidates = await searchOpenAlex(plan.queries, signal, 10, typeFilter);
  if (candidates.length < 4) throw new DraftError('invalid_sources');

  progress({ phase: 'selecting', current: 0, total: 1 });
  const selected = await chooseSources(
    candidates,
    Math.min(sourceCount, candidates.length),
    project,
    plan.queries,
    config,
    signal,
  );
  if (selected.length < 4) throw new DraftError('invalid_sources');

  const { references, sourceMap } = buildReferences(selected, project);
  const totalSections = plan.chapters.length + 2;
  const sections: DraftSection[] = [];
  const footnotes: Footnote[] = [];
  let nextNumber = project.footnoteSettings.startNumber;
  let previousTail = '';

  for (let index = 0; index < totalSections; index += 1) {
    const kind = sectionKind(index, totalSections);
    const label =
      kind === 'intro'
        ? plan.introTitle
        : kind === 'conclusion'
          ? plan.conclusionTitle
          : plan.chapters[index - 1]?.title ?? '';
    progress({ phase: 'writing', current: index + 1, total: totalSections, label });

    const result = await writeSection(
      project,
      plan,
      selected,
      sourceMap,
      index,
      totalSections,
      previousTail,
      config,
      nextNumber,
      targetPages,
      signal,
    );
    sections.push(result.section);
    footnotes.push(...result.footnotes);
    nextNumber = result.nextNumber;
    previousTail = stripHtml(result.section.html).slice(-700);

    if (index < totalSections - 1) {
      await delay(1_200, signal);
    }
  }

  progress({ phase: 'assembling', current: 0, total: 1 });
  const words = sections.reduce((total, section) => total + section.words, 0);
  if (sections.length === 0 || words < 250) throw new DraftError('empty_result');

  const result: DraftResult = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    provider: config.provider,
    model: config.model,
    sections,
    references,
    footnotes,
    words,
  };
  progress({ phase: 'done', current: 1, total: 1 });
  return result;
}
