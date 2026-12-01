import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clipboard,
  FilePlus2,
  Info,
  MessageSquare,
  Pencil,
  RotateCw,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { ASSISTANT_STEP_IDS, type AiReply, type AiRequest, type AssistantStepId } from '@shared/academic';
import type { AssistantChatMessage, AssistantStepState, Project } from '../../lib/projects/types';
import { getAiStatus, requestAiGuidance, AiClientError } from '../../lib/ai/client';
import { buildLocalDemoReply } from '../../lib/ai/localDemo';
import { createChapter, createReference, nowIso, projectRootChapters, projectWords } from '../../lib/projects/factory';
import { nextOrder, parseOutlineMarkdown } from '../../lib/projects/chapters';
import { guidanceToHtml } from '../../lib/projects/text';
import { useLanguage, type TranslateFn } from '../../i18n/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';
import { LibraryPicker } from '../library/LibraryPicker';
import { itemToReferenceInput } from '../../lib/library/helpers';
import { Card } from '../ui/Card';
import { Field, Select, Textarea } from '../ui/Field';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { Spinner } from '../ui/Spinner';
import { cn, formatDate } from '../../lib/utils';

interface AssistantPanelProps {
  project: Project;
  updateProject: (updater: (project: Project) => Project) => void;
}

function describeError(error: unknown, t: TranslateFn): string {
  const code = error instanceof AiClientError ? error.code : 'network_error';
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
  return map[code] ?? t('assistant.errorTitle');
}

function isRetryable(error: unknown): boolean {
  if (!(error instanceof AiClientError)) return true;
  return error.code === 'network_error' || error.code === 'timeout' || error.code === 'not_found';
}

export function AssistantPanel({ project, updateProject }: AssistantPanelProps) {
  const { t, locale } = useLanguage();
  const { toast } = useToast();
  const [step, setStep] = useState<AssistantStepId>(project.assistant.lastStep ?? 'understand');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryable, setRetryable] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editValue, setEditValue] = useState('');
  const [followInput, setFollowInput] = useState('');
  const [insertOpen, setInsertOpen] = useState(false);
  const [targetChapterId, setTargetChapterId] = useState('');
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; demo: boolean; provider: string } | null | 'loading'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    void getAiStatus(controller.signal).then((status) => {
      if (controller.signal.aborted) return;
      setAiStatus(status ? { configured: status.configured, demo: status.demo, provider: status.provider } : null);
    });
    return () => controller.abort();
  }, []);

  const stepState: AssistantStepState = project.assistant.steps[step] ?? {
    status: 'idle',
    suggestion: '',
    isDemo: false,
    messages: [],
  };
  const acceptedCount = ASSISTANT_STEP_IDS.filter((id) => project.assistant.steps[id]?.status === 'accepted').length;
  const progress = Math.round((acceptedCount / ASSISTANT_STEP_IDS.length) * 100);
  const words = projectWords(project);
  const roots = projectRootChapters(project);
  const useLocalDemo =
    aiStatus === null ||
    aiStatus === 'loading' ||
    (aiStatus.demo && aiStatus.provider === 'local-demo');

  const mutateStep = (updater: (state: AssistantStepState) => AssistantStepState) => {
    updateProject((current) => ({
      ...current,
      assistant: {
        ...current.assistant,
        lastStep: step,
        steps: {
          ...current.assistant.steps,
          [step]: {
            ...updater(current.assistant.steps[step] ?? { status: 'idle', suggestion: '', isDemo: false, messages: [] }),
            updatedAt: nowIso(),
          },
        },
      },
    }));
  };

  const buildRequest = (action: 'guide' | 'chat', chatMessage?: string): AiRequest => ({
    action,
    step,
    language: project.language,
    project: {
      title: project.title,
      major: project.major,
      level: project.level,
      university: project.university,
      workType: project.workType,
      chaptersCount: project.chaptersCount,
      outline: roots.map((chapter) => chapter.title),
      acceptedGuides: ASSISTANT_STEP_IDS.filter((id) => project.assistant.steps[id]?.status === 'accepted').map((id) => ({
        step: id,
        content: project.assistant.steps[id].suggestion,
      })),
    },
    ...(action === 'guide' ? { note: note.trim() || undefined } : {}),
    ...(action === 'chat'
      ? {
          messages: [
            ...stepState.messages.map((message) => ({ role: message.role, content: message.content })),
            { role: 'user' as const, content: chatMessage ?? '' },
          ],
        }
      : {}),
  });

  const applyReply = (reply: AiReply, mode: 'guide' | 'chat', userMessage?: string) => {
    if (mode === 'guide') {
      mutateStep((state) => ({ ...state, status: 'generated', suggestion: reply.content, isDemo: reply.demo }));
      setEditMode(false);
      return;
    }
    const userEntry: AssistantChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: userMessage ?? '',
      isDemo: false,
      createdAt: nowIso(),
    };
    const assistantEntry: AssistantChatMessage = {
      id: `${Date.now()}-a`,
      role: 'assistant',
      content: reply.content,
      isDemo: reply.demo,
      createdAt: nowIso(),
    };
    mutateStep((state) => ({ ...state, isDemo: state.isDemo || reply.demo, messages: [...state.messages, userEntry, assistantEntry] }));
  };

  const runLocalDemo = (mode: 'guide' | 'chat', userMessage?: string) => {
    const reply = buildLocalDemoReply(buildRequest(mode, userMessage));
    applyReply(reply, mode, userMessage);
    setError(null);
    toast({ variant: 'warning', title: t('assistant.errorFallback'), description: t('assistant.demoLocalNotice') });
  };

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      if (useLocalDemo) {
        runLocalDemo('guide');
      } else {
        const reply = await requestAiGuidance(buildRequest('guide'));
        applyReply(reply, 'guide');
      }
    } catch (cause) {
      const message = describeError(cause, t);
      setError(message);
      setRetryable(isRetryable(cause));
    } finally {
      setBusy(false);
    }
  };

  const handleChat = async (event: FormEvent) => {
    event.preventDefault();
    const message = followInput.trim();
    if (!message || chatBusy) return;
    setChatBusy(true);
    setFollowInput('');
    try {
      if (useLocalDemo) {
        runLocalDemo('chat', message);
      } else {
        const reply = await requestAiGuidance(buildRequest('chat', message));
        applyReply(reply, 'chat', message);
      }
    } catch (cause) {
      const userEntry: AssistantChatMessage = {
        id: `${Date.now()}-u`,
        role: 'user',
        content: message,
        isDemo: false,
        createdAt: nowIso(),
      };
      mutateStep((state) => ({ ...state, messages: [...state.messages, userEntry] }));
      setError(describeError(cause, t));
      setRetryable(isRetryable(cause));
    } finally {
      setChatBusy(false);
    }
  };

  const copySuggestion = async () => {
    try {
      await navigator.clipboard.writeText(stepState.suggestion);
      toast({ variant: 'success', title: t('assistant.copied') });
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    }
  };

  const insertNote = () => {
    if (!targetChapterId || !stepState.suggestion) return;
    updateProject((current) => ({
      ...current,
      chapters: current.chapters.map((chapter) =>
        chapter.id === targetChapterId
          ? {
              ...chapter,
              content: `${chapter.content}${chapter.content ? '\n' : ''}${guidanceToHtml(stepState.suggestion, t('assistant.suggestionTitle'))}`,
            }
          : chapter,
      ),
    }));
    setInsertOpen(false);
    toast({ variant: 'success', title: t('assistant.insertSuccess') });
  };

  const parsedOutline = useMemo(() => parseOutlineMarkdown(stepState.suggestion), [stepState.suggestion]);

  const applyOutline = () => {
    if (parsedOutline.length === 0) {
      toast({ variant: 'warning', title: t('assistant.outlineNoItems') });
      return;
    }
    const knownTitles = new Set(project.chapters.map((chapter) => chapter.title.trim().toLocaleLowerCase()));
    let order = nextOrder(project.chapters, null);
    const additions = [] as Project['chapters'];
    let addedChapters = 0;
    let addedSections = 0;

    for (const item of parsedOutline) {
      const key = item.title.trim().toLocaleLowerCase();
      if (!key || knownTitles.has(key)) continue;
      knownTitles.add(key);
      const chapter = createChapter(item.title, order, null);
      additions.push(chapter);
      order += 1;
      addedChapters += 1;
      for (const sectionTitle of item.sections) {
        const sectionKey = sectionTitle.trim().toLocaleLowerCase();
        if (!sectionKey || knownTitles.has(sectionKey)) continue;
        knownTitles.add(sectionKey);
        additions.push(createChapter(sectionTitle, 0, chapter.id));
        addedSections += 1;
      }
    }

    if (additions.length === 0) {
      setOutlineOpen(false);
      toast({ variant: 'info', title: t('assistant.outlineNoItems') });
      return;
    }
    updateProject((current) => ({ ...current, chapters: [...current.chapters, ...additions] }));
    setOutlineOpen(false);
    toast({
      variant: 'success',
      title: t('assistant.outlineApplied', { chapters: addedChapters, sections: addedSections }),
    });
  };

  const statusBadgeVariant = {
    idle: 'slate',
    generated: 'amber',
    accepted: 'green',
    rejected: 'rose',
  } as const;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[268px_minmax(0,1fr)]">
      <Card className="overflow-hidden lg:sticky lg:top-6">
        <div className="border-b border-line bg-slate-50/60 px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-ink">{t('assistant.statusTitle')}</h2>
            <Badge variant="brand">{progress}%</Badge>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-700 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1.5 text-[10px] text-muted">
            {t('assistant.progress', { done: acceptedCount, total: ASSISTANT_STEP_IDS.length })}
          </p>
          <p className="mt-1 text-[10px] leading-4 text-amber-700">{t('assistant.progressHint')}</p>
        </div>
        <div className="max-h-[420px] overflow-y-auto p-2 lg:max-h-none">
          {ASSISTANT_STEP_IDS.map((id, index) => {
            const state = project.assistant.steps[id] ?? { status: 'idle' as const };
            const active = id === step;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setStep(id);
                  setError(null);
                  setEditMode(false);
                }}
                className={cn(
                  'flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2.5 text-start transition',
                  active ? 'bg-brand-50' : 'hover:bg-slate-50',
                )}
                aria-current={active ? 'step' : undefined}
              >
                <span
                  className={cn(
                    'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold',
                    state.status === 'accepted'
                      ? 'bg-emerald-600 text-white'
                      : active
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 text-muted',
                  )}
                >
                  {state.status === 'accepted' ? <Check className="h-3 w-3" aria-hidden="true" /> : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-xs font-bold leading-5', active ? 'text-brand-900' : 'text-ink')}>
                    {t(`steps.${id}.title`)}
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-4 text-slate-400">
                    {t(`assistantStatus.${state.status ?? 'idle'}`)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="min-w-0 space-y-4">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-600">
                {t('assistant.stepLabel', { current: ASSISTANT_STEP_IDS.indexOf(step) + 1, total: ASSISTANT_STEP_IDS.length })}
              </p>
              <h2 className="mt-1 font-display text-lg font-extrabold text-ink">{t(`steps.${step}.title`)}</h2>
              <p className="mt-1 text-xs leading-6 text-muted">{t(`steps.${step}.desc`)}</p>
            </div>
            <Badge variant={statusBadgeVariant[stepState.status]}>{t(`assistantStatus.${stepState.status}`)}</Badge>
          </div>

          {aiStatus === 'loading' ? (
            <p className="mt-4 flex items-center gap-2 text-[11px] text-muted">
              <Spinner className="h-3.5 w-3.5" />
              {t('assistant.configLoading')}
            </p>
          ) : aiStatus?.demo ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <div>
                <p className="text-xs font-bold text-amber-950">{t('assistant.demoBannerTitle')}</p>
                <p className="mt-1 text-[11px] leading-5 text-amber-900/80">{t('assistant.demoBannerBody')}</p>
                <Link
                  to="/settings"
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-amber-950 underline decoration-amber-400 underline-offset-2 hover:text-brand-800"
                >
                  {t('assistant.configureFreeAi')}
                  <ArrowRight className="h-3 w-3 rtl:rotate-180" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : aiStatus ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-brand-100 bg-brand-50/70 px-3.5 py-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
              <div>
                <p className="text-xs font-bold text-brand-950">{t('assistant.liveBannerTitle')}</p>
                <p className="mt-1 text-[11px] leading-5 text-brand-900/70">{t('assistant.liveBannerBody')}</p>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 sm:flex-row sm:items-center">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <div className="flex-1">
                <p className="text-xs font-bold text-rose-950">{t('assistant.offlineTitle')}</p>
                <p className="mt-0.5 text-[11px] leading-5 text-rose-900/75">{t('assistant.offlineBody')}</p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => runLocalDemo('guide')}
                className="shrink-0 border-rose-200 text-rose-800"
              >
                {t('assistant.fallbackDemo')}
              </Button>
            </div>
          )}

          {acceptedCount === ASSISTANT_STEP_IDS.length && words === 0 ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
              <p className="text-xs font-bold text-amber-950">{t('assistant.emptyDocTitle')}</p>
              <p className="mt-1 text-[11px] leading-5 text-amber-900/80">{t('assistant.emptyDocBody')}</p>
              <Link
                to={`/projects/${project.id}?tab=editor`}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-amber-950 underline decoration-amber-400 underline-offset-2 hover:text-brand-800"
              >
                {t('assistant.openEditor')}
                <ArrowRight className="h-3 w-3 rtl:rotate-180" aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          <div className="mt-5">
            <Field label={t('assistant.noteTitle')} htmlFor="assistant-note" hint={t('assistant.noteAdded')}>
              <Textarea
                id="assistant-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={t('assistant.notePlaceholder')}
                className="min-h-24"
                disabled={busy}
              />
            </Field>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button onClick={() => void handleGenerate()} loading={busy} disabled={busy}>
                {busy ? t('assistant.generating') : stepState.suggestion ? t('assistant.regenerate') : t('assistant.generate')}
              </Button>
              {aiStatus === null ? (
                <Button variant="ghost" size="sm" onClick={() => runLocalDemo('guide')} disabled={busy}>
                  {t('assistant.fallbackDemo')}
                </Button>
              ) : null}
            </div>
          </div>

          {error ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3">
              <p className="flex items-start gap-2 text-xs font-semibold text-rose-800">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
              {retryable ? (
                <Button size="sm" variant="secondary" className="mt-2 border-rose-200" onClick={() => void handleGenerate()} disabled={busy}>
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('common.retry')}
                </Button>
              ) : null}
            </div>
          ) : null}
        </Card>

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-slate-50/50 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm font-bold text-ink">{t('assistant.suggestionTitle')}</h3>
              {stepState.status === 'generated' ? (
                <Badge variant="amber">{t('assistant.generatedBadge')}</Badge>
              ) : null}
              {stepState.status === 'accepted' ? (
                <Badge variant="green">{t('assistant.acceptedBadge')}</Badge>
              ) : null}
              {stepState.status === 'rejected' ? (
                <Badge variant="rose">{t('assistant.rejectedBadge')}</Badge>
              ) : null}
              {stepState.isDemo ? <Badge variant="amber">{t('assistant.demoBadge')}</Badge> : null}
            </div>
            {stepState.updatedAt ? (
              <span className="text-[10px] text-slate-400">
                {t('assistant.lastUpdated', { time: formatDate(stepState.updatedAt, locale, true) })}
              </span>
            ) : null}
          </div>

          <div className="p-5">
            {!stepState.suggestion ? (
              <div className="flex flex-col items-center py-8 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-bold text-ink">{t('assistant.idleTitle')}</p>
                <p className="mt-1.5 max-w-md text-xs leading-6 text-muted">{t('assistant.idleBody')}</p>
              </div>
            ) : editMode ? (
              <div className="space-y-3">
                <Textarea
                  value={editValue}
                  onChange={(event) => setEditValue(event.target.value)}
                  className="min-h-72 font-arabic leading-8"
                  aria-label={t('assistant.outputPlaceholder')}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      mutateStep((state) => ({ ...state, suggestion: editValue.trim(), status: 'generated' }));
                      setEditMode(false);
                    }}
                    disabled={!editValue.trim()}
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    {t('editor.apply')}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditMode(false)}>
                    {t('common.cancel')}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className={cn('markdown', stepState.status === 'rejected' && 'opacity-60')}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{stepState.suggestion}</ReactMarkdown>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                  <Button
                    size="sm"
                    variant={stepState.status === 'accepted' ? 'soft' : 'primary'}
                    onClick={() => mutateStep((state) => ({ ...state, status: 'accepted' }))}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {stepState.status === 'accepted' ? t('assistant.acceptedTitle') : t('assistant.accept')}
                  </Button>
                  <Button
                    size="sm"
                    variant={stepState.status === 'rejected' ? 'danger' : 'secondary'}
                    onClick={() => mutateStep((state) => ({ ...state, status: 'rejected' }))}
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    {stepState.status === 'rejected' ? t('assistant.rejectedTitle') : t('assistant.reject')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditValue(stepState.suggestion);
                      setEditMode(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    {t('assistant.editSuggestion')}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void copySuggestion()}>
                    <Clipboard className="h-4 w-4" aria-hidden="true" />
                    {t('assistant.copy')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setTargetChapterId(roots[0]?.id ?? '');
                      setInsertOpen(true);
                    }}
                    disabled={roots.length === 0}
                  >
                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                    {t('assistant.insert')}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setLibraryOpen(true)}>
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                    {t('library.assistantSearch')}
                  </Button>
                  {step === 'outline' && parsedOutline.length > 0 ? (
                    <Button size="sm" variant="soft" onClick={() => setOutlineOpen(true)}>
                      <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                      {t('assistant.outlineApply')}
                    </Button>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-brand-600" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-ink">{t('assistant.followTitle')}</h3>
          </div>

          {stepState.messages.length > 0 ? (
            <div className="mt-4 max-h-96 space-y-3 overflow-y-auto rounded-xl bg-slate-50/70 p-3">
              {stepState.messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-6',
                    message.role === 'user'
                      ? 'ms-auto bg-brand-600 text-white'
                      : 'bg-white text-ink shadow-sm ring-1 ring-line',
                  )}
                >
                  {message.role === 'assistant' ? (
                    <div className="markdown text-xs">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
                    </div>
                  ) : (
                    message.content
                  )}
                  {message.isDemo ? <span className="mt-1 block text-[9px] opacity-70">{t('assistant.demoBadge')}</span> : null}
                </div>
              ))}
            </div>
          ) : null}

          <form onSubmit={handleChat} className="mt-3 flex items-center gap-2">
            <input
              value={followInput}
              onChange={(event) => setFollowInput(event.target.value)}
              placeholder={t('assistant.followPlaceholder')}
              className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3.5 text-sm text-ink shadow-sm outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-500/10"
              aria-label={t('assistant.followPlaceholder')}
            />
            <Button type="submit" size="icon" loading={chatBusy} disabled={!followInput.trim()} aria-label={t('assistant.send')}>
              {!chatBusy ? <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> : null}
            </Button>
          </form>
          <p className="mt-3 text-[10px] leading-5 text-muted">{t('assistant.disclaimer')}</p>
        </Card>
      </div>

      <Modal
        open={insertOpen}
        onClose={() => setInsertOpen(false)}
        title={t('assistant.insert')}
        description={t('assistant.insertNote')}
        size="sm"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setInsertOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={insertNote} disabled={!targetChapterId}>{t('editor.insertReference')}</Button>
          </>
        }
      >
        <Field label={t('assistant.chooseChapter')} htmlFor="insert-chapter">
          <Select id="insert-chapter" value={targetChapterId} onChange={(event) => setTargetChapterId(event.target.value)}>
            {roots.map((chapter) => (
              <option key={chapter.id} value={chapter.id}>{chapter.title}</option>
            ))}
          </Select>
        </Field>
      </Modal>

      <Modal
        open={outlineOpen}
        onClose={() => setOutlineOpen(false)}
        title={t('assistant.outlineConfirmTitle')}
        description={t('assistant.outlineConfirmBody')}
        size="sm"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOutlineOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={applyOutline}>{t('assistant.outlineConfirm')}</Button>
          </>
        }
      >
        <ul className="space-y-1.5 text-xs text-ink">
          {parsedOutline.slice(0, 12).map((chapter) => (
            <li key={chapter.title} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span className="font-semibold">{chapter.title}</span>
              {chapter.sections.length > 0 ? (
                <span className="text-[10px] text-muted">({chapter.sections.length})</span>
              ) : null}
            </li>
          ))}
        </ul>
      </Modal>

      <Modal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        title={t('library.assistantSearch')}
        description={t('library.referenceAdded')}
        size="lg"
        closeLabel={t('common.close')}
      >
        <LibraryPicker
          onSelect={(item) => {
            const reference = createReference(itemToReferenceInput(item));
            updateProject((current) => ({ ...current, references: [...current.references, reference] }));
            setLibraryOpen(false);
            toast({ variant: 'success', title: t('library.addedToReference') });
          }}
        />
      </Modal>
    </div>
  );
}
