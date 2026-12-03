import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import DOMPurify from 'dompurify';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wand2,
  XCircle,
} from 'lucide-react';
import type { Project, Reference } from '../../lib/projects/types';
import { projectRootChapters, projectWords } from '../../lib/projects/factory';
import { AiClientError } from '../../lib/ai/errors';
import { loadDirectAiConfig } from '../../lib/ai/direct';
import { DraftError } from '../../lib/draft/errors';
import { generateFullDraft, type DraftProgress, type DraftResult } from '../../lib/draft/generate';
import { useLanguage, type TranslateFn } from '../../i18n/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { Button, buttonStyles } from '../ui/Button';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Spinner } from '../ui/Spinner';
import { formatNumber } from '../../lib/utils';

interface DraftPanelProps {
  project: Project;
  updateProject: (updater: (project: Project) => Project) => void;
}

interface DraftPanelState {
  busy: boolean;
  progress: DraftProgress | null;
  result: DraftResult | null;
  error: string | null;
  expandedId: string | null;
  sourceOpen: string | null;
  replaceOpen: boolean;
  sourceCount: number;
  sourceType: 'article' | 'book';
  targetPages: number;
}

function describeError(error: unknown, t: TranslateFn): string {
  if (error instanceof DraftError) {
    const map: Record<string, string> = {
      not_configured: t('draft.errorNotConfigured'),
      source_search_failed: t('draft.errorSourceSearch'),
      invalid_plan: t('draft.errorPlan'),
      invalid_sources: t('draft.errorSourceSearch'),
      ai_failed: t('draft.errorAi'),
      empty_result: t('draft.errorEmpty'),
      cancelled: t('draft.errorCancelled'),
    };
    return map[error.code] ?? t('draft.errorGeneric');
  }
  if (error instanceof AiClientError) {
    const map: Record<string, string> = {
      invalid_request: t('assistant.errorInvalid'),
      not_configured: t('assistant.demoBannerBody'),
      unauthorized: t('assistant.errorUnauthorized'),
      rate_limited: t('assistant.errorRate'),
      timeout: t('assistant.errorTimeout'),
      provider_error: t('assistant.errorProvider'),
      not_found: t('assistant.errorNetwork'),
      method_not_allowed: t('assistant.errorServer'),
      server_error: t('assistant.errorServer'),
      network_error: t('assistant.errorNetwork'),
      invalid_response: t('assistant.errorProvider'),
    };
    return map[error.code] ?? t('draft.errorGeneric');
  }
  return t('draft.errorGeneric');
}

function phaseLabel(phase: DraftProgress['phase'], t: TranslateFn): string {
  const map: Record<DraftProgress['phase'], string> = {
    planning: t('draft.phasePlanning'),
    searching: t('draft.phaseSearching'),
    selecting: t('draft.phaseSelecting'),
    writing: t('draft.phaseWriting'),
    assembling: t('draft.phaseAssembling'),
    done: t('draft.phaseDone'),
  };
  return map[phase];
}

function phasePercent(progress: DraftProgress): number {
  const base: Record<DraftProgress['phase'], number> = {
    planning: 4,
    searching: 14,
    selecting: 22,
    writing: 22 + Math.round((progress.current / Math.max(progress.total, 1)) * 60),
    assembling: 88,
    done: 100,
  };
  return base[progress.phase];
}

function normalizeDoi(url: string): string {
  const match = url.match(/10\.\d{4,9}\/[^\s?#]+/i);
  return match ? match[0].toLowerCase().replace(/[.,;:]+$/, '') : '';
}

function remapReferences(result: DraftResult, project: Project): {
  references: Reference[];
  referenceIdMap: Map<string, string>;
} {
  const referenceIdMap = new Map<string, string>();
  const nextReferences: Reference[] = [];
  for (const reference of result.references) {
    const doi = normalizeDoi(reference.url);
    const existing = project.references.find(
      (item) =>
        (doi && normalizeDoi(item.url) === doi) ||
        (item.title.trim().toLocaleLowerCase() === reference.title.trim().toLocaleLowerCase() && item.year === reference.year),
    );
    if (existing) {
      nextReferences.push(existing);
      referenceIdMap.set(reference.id, existing.id);
    } else {
      nextReferences.push(reference);
      referenceIdMap.set(reference.id, reference.id);
    }
  }
  return { references: nextReferences, referenceIdMap };
}

function remapHtml(html: string, referenceIdMap: Map<string, string>): string {
  return html.replace(/data-reference-id="([^"]+)"/g, (_match, id: string) => {
    const mapped = referenceIdMap.get(id);
    return mapped ? `data-reference-id="${mapped}"` : `data-reference-id="${id}"`;
  });
}

export function DraftPanel({ project, updateProject }: DraftPanelProps) {
  const { t, locale } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const config = useMemo(() => loadDirectAiConfig(), []);

  const [state, setState] = useState<DraftPanelState>({
    busy: false,
    progress: null,
    result: null,
    error: null,
    expandedId: null,
    sourceOpen: null,
    replaceOpen: false,
    sourceCount: 12,
    sourceType: 'book',
    targetPages: 5,
  });
  const abortRef = useRef<AbortController | null>(null);

  const bodyCount = project.chaptersCount;
  const hasContent = projectWords(project) > 0;

  const runGeneration = async () => {
    if (state.busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setState((current) => ({ ...current, busy: true, error: null, result: null, progress: null }));
    try {
      const result = await generateFullDraft({
        project,
        chapterCount: bodyCount,
        sourceCount: state.sourceCount,
        sourceType: state.sourceType,
        targetPages: state.targetPages,
        onProgress: (progress) => setState((current) => ({ ...current, progress })),
        signal: controller.signal,
      });
      setState((current) => ({
        ...current,
        busy: false,
        progress: null,
        result,
        expandedId: result.sections[0]?.id ?? null,
      }));
      toast({ variant: 'success', title: t('draft.generatedTitle'), description: t('draft.generatedBody') });
    } catch (cause) {
      if (controller.signal.aborted) {
        setState((current) => ({ ...current, busy: false, progress: null, error: t('draft.errorCancelled') }));
        return;
      }
      setState((current) => ({ ...current, busy: false, progress: null, error: describeError(cause, t) }));
    } finally {
      abortRef.current = null;
    }
  };

  const cancelGeneration = () => {
    abortRef.current?.abort();
  };

  const insertResult = () => {
    if (!state.result) return;
    const result = state.result;
    updateProject((current) => {
      const { references, referenceIdMap } = remapReferences(result, current);
      const sections = result.sections;
      const rootsNow = projectRootChapters(current);
      const chapters = current.chapters.map((chapter) => {
        const rootIndex = rootsNow.findIndex((root) => root.id === chapter.id);
        if (rootIndex < 0) return chapter;
        const section = sections[rootIndex];
        if (!section) return chapter;
        return {
          ...chapter,
          title: section.title,
          content: remapHtml(section.html, referenceIdMap),
        };
      });
      const remappedFootnotes = result.footnotes.map((note) => ({
        ...note,
        referenceId: referenceIdMap.get(note.referenceId) ?? note.referenceId,
      }));
      return {
        ...current,
        chapters,
        references,
        footnotes: remappedFootnotes,
        status: 'in_progress',
        updatedAt: new Date().toISOString(),
      };
    });
    setState((current) => ({ ...current, result: null, replaceOpen: false }));
    toast({ variant: 'success', title: t('draft.insertedTitle'), description: t('draft.insertedBody') });
    navigate(`/projects/${project.id}?tab=editor`);
  };

  const confirmInsert = () => {
    if (hasContent) {
      setState((current) => ({ ...current, replaceOpen: true }));
      return;
    }
    insertResult();
  };

  if (!config) {
    return (
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-700">
            <AlertIcon />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-extrabold text-ink">{t('draft.notConfiguredTitle')}</h2>
            <p className="mt-1.5 text-xs leading-6 text-muted">{t('draft.notConfiguredBody')}</p>
            <Link to="/settings" className={buttonStyles('primary', 'sm') + ' mt-3'}>
              {t('draft.configureAi')}
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-600">
              <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t('draft.aiDraftBadge')}
            </div>
            <h2 className="mt-1 font-display text-lg font-extrabold text-ink">{t('draft.title')}</h2>
            <p className="mt-1.5 max-w-3xl text-xs leading-6 text-muted">{t('draft.subtitle')}</p>
          </div>
          <Badge variant="brand">{t('draft.generatedWith', { provider: config.provider, model: config.model })}</Badge>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-slate-50/70 px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{t('draft.chaptersLabel')}</p>
            <p className="mt-1 text-sm font-extrabold text-ink">{formatNumber(bodyCount, locale)}</p>
            <p className="mt-0.5 text-[10px] leading-4 text-muted">{t('draft.chaptersHint')}</p>
          </div>
          <div className="rounded-xl border border-line bg-slate-50/70 px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{t('draft.pagesLabel')}</p>
            <select
              value={state.targetPages}
              onChange={(event) =>
                setState((current) => ({ ...current, targetPages: Number(event.target.value) || 5 }))
              }
              disabled={state.busy}
              className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5 text-sm font-bold text-ink outline-none focus:border-brand-400"
              aria-label={t('draft.pagesLabel')}
            >
              {[4, 5, 6, 8, 10, 12, 15, 20].map((count) => (
                <option key={count} value={count}>
                  {formatNumber(count, locale)}
                </option>
              ))}
            </select>
            <p className="mt-0.5 text-[10px] leading-4 text-muted">{t('draft.pagesHint')}</p>
          </div>
          <div className="rounded-xl border border-line bg-slate-50/70 px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{t('draft.sourcesLabel')}</p>
            <select
              value={state.sourceCount}
              onChange={(event) =>
                setState((current) => ({ ...current, sourceCount: Number(event.target.value) || 12 }))
              }
              disabled={state.busy}
              className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5 text-sm font-bold text-ink outline-none focus:border-brand-400"
              aria-label={t('draft.sourcesLabel')}
            >
              {[8, 10, 12, 14, 16].map((count) => (
                <option key={count} value={count}>
                  {formatNumber(count, locale)}
                </option>
              ))}
            </select>
            <p className="mt-0.5 text-[10px] leading-4 text-muted">{t('draft.sourcesHint')}</p>
          </div>
          <div className="rounded-xl border border-line bg-slate-50/70 px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{t('draft.sourceTypeLabel')}</p>
            <select
              value={state.sourceType}
              onChange={(event) =>
                setState((current) => ({ ...current, sourceType: event.target.value as 'article' | 'book' }))
              }
              disabled={state.busy}
              className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5 text-sm font-bold text-ink outline-none focus:border-brand-400"
              aria-label={t('draft.sourceTypeLabel')}
            >
              <option value="book">{t('draft.sourceTypeBooks')}</option>
              <option value="article">{t('draft.sourceTypeArticles')}</option>
            </select>
            <p className="mt-0.5 text-[10px] leading-4 text-muted">{t('draft.sourceTypeHint')}</p>
          </div>
          <Button onClick={() => void runGeneration()} loading={state.busy} disabled={state.busy}>
            {state.busy ? (
              <>
                <Spinner className="h-4 w-4" />
                {t('draft.generating')}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {state.result ? t('draft.regenerate') : t('draft.generate')}
              </>
            )}
          </Button>
          {state.busy ? (
            <Button variant="ghost" size="sm" onClick={cancelGeneration}>
              {t('draft.cancel')}
            </Button>
          ) : null}
        </div>

        {state.progress ? (
          <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50/60 px-3.5 py-3">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-brand-900">
              <span>{phaseLabel(state.progress.phase, t)}</span>
              <span>{phasePercent(state.progress)}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-700 transition-all"
                style={{ width: `${phasePercent(state.progress)}%` }}
              />
            </div>
            {state.progress.label ? (
              <p className="mt-2 truncate text-[11px] leading-5 text-brand-900/80">
                {state.progress.phase === 'writing'
                  ? t('draft.writingSection', { section: state.progress.label })
                  : state.progress.label}
              </p>
            ) : null}
          </div>
        ) : null}

        {state.error ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3">
            <p className="flex items-start gap-2 text-xs font-semibold text-rose-800">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {state.error}
            </p>
            {!state.busy ? (
              <Button size="sm" variant="secondary" className="mt-2 border-rose-200" onClick={() => void runGeneration()}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {t('common.retry')}
              </Button>
            ) : null}
          </div>
        ) : null}

        <p className="mt-4 text-[10px] leading-5 text-muted">{t('draft.disclaimer')}</p>
      </Card>

      {state.result ? (
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-extrabold text-ink">{t('draft.resultTitle')}</h3>
              <p className="mt-1 text-xs leading-5 text-muted">{t('draft.resultBody')}</p>
            </div>
            <Badge variant="green">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              {t('draft.realSources')}
            </Badge>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-line bg-slate-50/70 px-3 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{t('common.words')}</p>
              <p className="mt-1 text-lg font-extrabold text-ink">{formatNumber(state.result.words, locale)}</p>
            </div>
            <div className="rounded-xl border border-line bg-slate-50/70 px-3 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{t('common.chapters')}</p>
              <p className="mt-1 text-lg font-extrabold text-ink">{formatNumber(state.result.sections.length, locale)}</p>
            </div>
            <div className="rounded-xl border border-line bg-slate-50/70 px-3 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{t('common.references')}</p>
              <p className="mt-1 text-lg font-extrabold text-ink">{formatNumber(state.result.references.length, locale)}</p>
            </div>
            <div className="rounded-xl border border-line bg-slate-50/70 px-3 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{t('draft.footnoteCount')}</p>
              <p className="mt-1 text-lg font-extrabold text-ink">{formatNumber(state.result.footnotes.length, locale)}</p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {state.result.sections.map((section) => {
              const expanded = state.expandedId === section.id;
              return (
                <div key={section.id} className="rounded-xl border border-line bg-white">
                  <button
                    type="button"
                    onClick={() => setState((current) => ({ ...current, expandedId: expanded ? null : section.id }))}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink">{section.title}</p>
                      <p className="mt-0.5 text-[10px] text-muted">
                        {formatNumber(section.words, locale)} {t('common.words')} · {section.citationCount} {t('draft.citations')}
                      </p>
                    </div>
                    {expanded ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                    )}
                  </button>
                  {expanded ? (
                    <div className="border-t border-line px-4 py-4">
                      <div
                        className="markdown max-w-none text-sm leading-7 text-ink"
                        dir={project.language === 'ar' ? 'rtl' : 'ltr'}
                        dangerouslySetInnerHTML={{
                          __html: DOMPurify.sanitize(section.html, {
                            ADD_DATA_URI_TAGS: ['img'],
                            ADD_ATTR: ['data-footnote-id', 'data-reference-id', 'data-number'],
                          }),
                        }}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="mt-5">
            <h4 className="text-xs font-bold text-ink">{t('draft.sourcesTitle')}</h4>
            <div className="mt-2 space-y-2">
              {state.result.references.map((reference) => (
                <div key={reference.id} className="rounded-xl border border-line bg-slate-50/70 px-3.5 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-ink">{reference.title}</p>
                      <p className="mt-0.5 text-[10px] leading-4 text-muted">
                        {reference.author}
                        {reference.year ? ` · ${reference.year}` : ''}
                        {reference.publisher ? ` · ${reference.publisher}` : ''}
                      </p>
                      {reference.url ? (
                        <a
                          href={reference.url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-brand-700 underline-offset-2 hover:underline"
                        >
                          {t('draft.openSource')}
                          <ArrowRight className="h-3 w-3 rtl:rotate-180" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                    <Badge variant={reference.verified ? 'green' : 'slate'}>
                      {reference.verified ? t('draft.verified') : t('references.unverified')}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <Button onClick={confirmInsert} disabled={state.busy}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t('draft.insert')}
            </Button>
            <Button variant="ghost" onClick={() => void runGeneration()} disabled={state.busy}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {t('draft.regenerate')}
            </Button>
            <Button variant="ghost" onClick={() => setState((current) => ({ ...current, result: null }))} disabled={state.busy}>
              {t('common.cancel')}
            </Button>
          </div>

          <p className="mt-3 text-[10px] leading-5 text-muted">{t('draft.reviewHint')}</p>
        </Card>
      ) : null}

      <ConfirmDialog
        open={state.replaceOpen}
        title={t('draft.replaceTitle')}
        body={t('draft.replaceBody')}
        confirmLabel={t('draft.insert')}
        onConfirm={insertResult}
        onClose={() => setState((current) => ({ ...current, replaceOpen: false }))}
      />
    </div>
  );
}

function AlertIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
    </svg>
  );
}
