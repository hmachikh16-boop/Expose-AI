import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Copy,
  Download,
  ImagePlus,
  LayoutTemplate,
  Maximize2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { PRESENTATION_TEMPLATES, type PresentationTemplateId } from '@shared/academic';
import type { Project, Slide } from '../../lib/projects/types';
import { createBlankSlide, createPresentation, nowIso } from '../../lib/projects/factory';
import { projectRootChapters } from '../../lib/projects/factory';
import { stripHtml } from '../../lib/projects/text';
import { exportPresentationPptx } from '../../lib/export';
import { presentationFormSchema } from '../../lib/validation';
import { compressImageFile } from '../../lib/utils';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Field';
import { Badge } from '../ui/Badge';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { cn, formatNumber } from '../../lib/utils';

interface PresentationPanelProps {
  project: Project;
  updateProject: (updater: (project: Project) => Project) => void;
}

const themePreview: Record<PresentationTemplateId, string> = {
  violet: 'from-brand-700 via-brand-600 to-brand-400',
  academic: 'from-slate-900 via-blue-900 to-blue-700',
  minimal: 'from-white via-brand-25 to-brand-100',
};

export function PresentationPanel({ project, updateProject }: PresentationPanelProps) {
  const { t, locale } = useLanguage();
  const { toast } = useToast();
  const [template, setTemplate] = useState<PresentationTemplateId>('violet');
  const [count, setCount] = useState(8);
  const [formError, setFormError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [presentIndex, setPresentIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Slide | null>(null);
  const [exporting, setExporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const presentation = project.presentation;
  const slides = presentation?.slides ?? [];
  const selected = slides.find((slide) => slide.id === selectedId) ?? slides[0];

  useEffect(() => {
    if (presentIndex === null) return;
    const forwardKey = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const backwardKey = forwardKey === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPresentIndex(null);
      if (event.key === forwardKey) setPresentIndex((current) => (current === null ? null : Math.min(slides.length - 1, current + 1)));
      if (event.key === backwardKey) setPresentIndex((current) => (current === null ? null : Math.max(0, current - 1)));
    };
    document.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [presentIndex, slides.length]);

  const replaceSlides = (nextSlides: Slide[]) => {
    updateProject((current) => ({
      ...current,
      presentation: {
        template: current.presentation?.template ?? template,
        slides: nextSlides,
        updatedAt: nowIso(),
      },
    }));
  };

  const patchSlide = (id: string, patch: Partial<Slide>) => {
    replaceSlides(
      slides.map((slide) => (slide.id === id ? { ...slide, ...patch } : slide)),
    );
  };

  const handleCreate = (event: FormEvent) => {
    event.preventDefault();
    const result = presentationFormSchema.safeParse({ template, count });
    if (!result.success) {
      setFormError(t('presentation.noSlides'));
      return;
    }
    setFormError('');
    const next = createPresentation(project, result.data.count, result.data.template);
    updateProject((current) => ({ ...current, presentation: next }));
    setSelectedId(next.slides[0]?.id ?? null);
    toast({ variant: 'success', title: t('presentation.created') });
  };

  const handleImport = () => {
    const roots = projectRootChapters(project);
    if (roots.length === 0) {
      toast({ variant: 'warning', title: t('presentation.noChapters') });
      return;
    }
    const chosen = roots.slice(0, 19);
    const imported: Slide[] = [
      {
        ...createBlankSlide(project.language, 1, project.title),
        body: `${project.university}\n${project.major} · ${project.level}`,
      },
      ...chosen.map((chapter, index) => ({
        ...createBlankSlide(project.language, index + 2, chapter.title),
        body: stripHtml(chapter.content).trim().slice(0, 600),
      })),
    ];
    updateProject((current) => ({
      ...current,
      presentation: {
        template: current.presentation?.template ?? template,
        slides: imported,
        updatedAt: nowIso(),
      },
    }));
    setSelectedId(imported[1]?.id ?? imported[0].id);
    toast({ variant: 'success', title: t('presentation.addedFromResearch', { count: imported.length }) });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportPresentationPptx(project);
      toast({ variant: 'success', title: t('presentation.exported') });
    } catch {
      toast({ variant: 'error', title: t('presentation.exportError') });
    } finally {
      setExporting(false);
    }
  };

  const uploadImage = async (file: File | undefined) => {
    if (!file || !selected) return;
    try {
      const src = await compressImageFile(file, 1200);
      patchSlide(selected.id, { image: src });
      toast({ variant: 'success', title: t('presentation.updated') });
    } catch {
      toast({ variant: 'error', title: t('presentation.imageError') });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (!presentation || slides.length === 0) {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <Card className="p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <LayoutTemplate className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">{t('presentation.createTitle')}</h2>
              <p className="mt-1 text-xs leading-6 text-muted">{t('presentation.createBody')}</p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-semibold text-ink">{t('presentation.templateLabel')}</p>
              <div className="space-y-2">
                {PRESENTATION_TEMPLATES.map((option) => (
                  <label
                    key={option}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition',
                      template === option ? 'border-brand-400 bg-brand-50/70 ring-4 ring-brand-500/10' : 'border-line hover:border-brand-200',
                    )}
                  >
                    <input type="radio" name="template" className="sr-only" checked={template === option} onChange={() => setTemplate(option)} />
                    <span className={cn('h-9 w-14 shrink-0 rounded-lg bg-gradient-to-br shadow-sm', themePreview[option])} aria-hidden="true" />
                    <span>
                      <span className="block text-xs font-bold text-ink">{t(`presentation.template.${option}`)}</span>
                      <span className="block text-[10px] leading-4 text-muted">{t(`presentation.template.${option}Desc`)}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <Field label={t('presentation.countLabel')} htmlFor="slide-count">
                <Select id="slide-count" value={count} onChange={(event) => setCount(Number(event.target.value))}>
                  {Array.from({ length: 20 }, (_, index) => index + 1).map((value) => (
                    <option key={value} value={value}>
                      {t('presentation.slidesCount', { count: value })}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="mt-4 rounded-2xl border border-brand-100 bg-brand-25/60 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-brand-900">
                  <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" />
                  {t('presentation.fromResearch')}
                </div>
                <p className="mt-1.5 text-[11px] leading-5 text-muted">{t('presentation.fromResearchHint')}</p>
                <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={handleImport}>
                  {t('presentation.fromResearch')}
                </Button>
              </div>

              {formError ? <p className="mt-3 text-xs font-semibold text-rose-600">{formError}</p> : null}

              <Button type="submit" className="mt-5 w-full">
                {t('presentation.create')}
              </Button>
            </div>
          </form>
        </Card>

        <EmptyState
          icon={LayoutTemplate}
          title={t('presentation.emptyTitle')}
          body={t('presentation.emptyBody')}
        />
      </div>
    );
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
      <Card className="overflow-hidden lg:sticky lg:top-6">
        <div className="flex items-center justify-between gap-2 border-b border-line bg-slate-50/60 px-4 py-3">
          <h2 className="font-display text-sm font-bold text-ink">{t('presentation.editorTitle')}</h2>
          <Badge variant="brand">{formatNumber(slides.length, locale)}</Badge>
        </div>
        <div className="max-h-[520px] space-y-1.5 overflow-y-auto p-2">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setSelectedId(slide.id)}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-start transition',
                selected?.id === slide.id ? 'bg-brand-50' : 'hover:bg-slate-50',
              )}
            >
              <span className={cn('grid h-8 w-11 shrink-0 place-items-center rounded-md bg-gradient-to-br text-[9px] font-bold text-white shadow-sm', themePreview[presentation.template])}>
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className={cn('min-w-0 flex-1 truncate text-[11px] font-semibold', selected?.id === slide.id ? 'text-brand-900' : 'text-ink')}>
                {slide.title || t('presentation.untitled')}
              </span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1.5 border-t border-line p-2">
          <Button size="sm" variant="soft" onClick={() => replaceSlides([...slides, createBlankSlide(project.language, slides.length + 1)])}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('presentation.addSlide')}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setPresentIndex(0)}>
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t('presentation.present')}
          </Button>
        </div>
      </Card>

      <div className="min-w-0 space-y-4">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-slate-50/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <Pencil className="h-4 w-4 text-brand-600" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold text-ink">{t('presentation.editorTitle')}</h2>
              <Badge variant="slate">{t('presentation.slideNumber', { n: slides.findIndex((slide) => slide.id === selected?.id) + 1 })}</Badge>
            </div>
            <div className="flex flex-wrap gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (!selected) return;
                  const copy = { ...selected, id: createBlankSlide(project.language, 1).id };
                  replaceSlides([...slides.slice(0, slides.indexOf(selected) + 1), copy, ...slides.slice(slides.indexOf(selected) + 1)]);
                  setSelectedId(copy.id);
                }}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t('presentation.duplicateSlide')}</span>
              </Button>
              <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => selected && setDeleteTarget(selected)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t('presentation.deleteSlide')}</span>
              </Button>
              <Button size="sm" onClick={() => void handleExport()} loading={exporting} disabled={exporting}>
                <Download className="h-4 w-4" aria-hidden="true" />
                {t('presentation.exportPptx')}
              </Button>
            </div>
          </div>

          {selected ? (
            <div className="grid gap-5 p-5 sm:grid-cols-2">
              <div className="space-y-4">
                <Field label={t('presentation.slideTitle')} htmlFor="slide-title">
                  <Input
                    id="slide-title"
                    value={selected.title}
                    onChange={(event) => patchSlide(selected.id, { title: event.target.value })}
                    placeholder={t('presentation.slideTitlePlaceholder')}
                  />
                </Field>
                <Field label={t('presentation.slideBody')} htmlFor="slide-body" hint={t('presentation.slideBodyHint')}>
                  <Textarea
                    id="slide-body"
                    value={selected.body}
                    onChange={(event) => patchSlide(selected.id, { body: event.target.value })}
                    className="min-h-40 leading-7"
                  />
                </Field>
                <Field label={t('presentation.slideNotes')} htmlFor="slide-notes">
                  <Textarea
                    id="slide-notes"
                    value={selected.notes}
                    onChange={(event) => patchSlide(selected.id, { notes: event.target.value })}
                    placeholder={t('presentation.slideNotesPlaceholder')}
                    className="min-h-20"
                  />
                </Field>
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-ink">{t('presentation.imageLabel')}</p>
                <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-line bg-slate-50">
                  {selected.image ? (
                    <img src={selected.image} alt={selected.title} className="h-full w-full object-contain" />
                  ) : (
                    <ImagePlus className="h-8 w-8 text-slate-300" aria-hidden="true" />
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    {selected.image ? t('presentation.replaceImage') : t('presentation.addImage')}
                  </Button>
                  {selected.image ? (
                    <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => patchSlide(selected.id, { image: undefined })}>
                      {t('presentation.removeImage')}
                    </Button>
                  ) : null}
                </div>
                <p className="mt-3 text-[10px] leading-5 text-muted">{t('presentation.savedHint')}</p>
              </div>
            </div>
          ) : (
            <EmptyState icon={LayoutTemplate} title={t('presentation.noSlides')} body={t('presentation.emptyBody')} />
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-ink">{t('presentation.preview')}</h2>
            <Button size="sm" variant="secondary" onClick={() => setPresentIndex(0)}>
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t('presentation.present')}
            </Button>
          </div>
          {selected ? (
            <div className={cn('mt-3 aspect-video overflow-hidden rounded-2xl bg-gradient-to-br p-6 shadow-inner sm:p-8', themePreview[presentation.template])} dir={project.language === 'ar' ? 'rtl' : 'ltr'}>
              <div className="flex h-full flex-col">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">{project.university}</p>
                <h3 className="mt-3 font-display text-xl font-extrabold text-white sm:text-2xl">{selected.title}</h3>
                <div className="mt-4 flex-1 overflow-hidden text-xs leading-6 text-white/90 sm:text-sm">
                  {selected.body.split(/\r?\n/).filter(Boolean).slice(0, 6).map((line, index) => (
                    <p key={`${line}-${index}`} className="flex gap-2">
                      <span aria-hidden="true">•</span>
                      <span>{line.replace(/^[-*•]\s*/, '')}</span>
                    </p>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
          <p className="mt-3 text-[10px] text-muted">{t('presentation.fullscreenHint')}</p>
        </Card>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(event) => void uploadImage(event.target.files?.[0])}
        aria-label={t('presentation.addImage')}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('presentation.deleteTitle')}
        body={t('presentation.deleteBody')}
        confirmLabel={t('common.delete')}
        onConfirm={() => {
          if (!deleteTarget) return;
          const next = slides.filter((slide) => slide.id !== deleteTarget.id);
          replaceSlides(next);
          setSelectedId(next[0]?.id ?? null);
          setDeleteTarget(null);
        }}
        onClose={() => setDeleteTarget(null)}
      />

      {presentIndex !== null && slides[presentIndex] ? (
        <div className="fixed inset-0 z-[95] flex flex-col bg-slate-950" role="dialog" aria-modal="true" aria-label={t('presentation.present')}>
          <div className="flex items-center justify-between px-4 py-3 text-white sm:px-8">
            <span className="text-xs font-semibold text-white/70">
              {t('presentation.slideNumber', { n: presentIndex + 1 })} / {slides.length}
            </span>
            <button type="button" onClick={() => setPresentIndex(null)} className="rounded-xl bg-white/10 p-2 text-white transition hover:bg-white/20" aria-label={t('presentation.exitPresent')}>
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center px-4 pb-6 sm:px-10">
            <div className={cn('flex aspect-video w-full max-w-6xl flex-col justify-center rounded-3xl bg-gradient-to-br p-8 shadow-2xl sm:p-16', themePreview[presentation.template])} dir={project.language === 'ar' ? 'rtl' : 'ltr'}>
              <p className="text-xs font-bold uppercase tracking-widest text-white/70">{project.university}</p>
              <h2 className="mt-5 font-display text-3xl font-extrabold text-white sm:text-5xl">{slides[presentIndex].title}</h2>
              <div className="mt-6 max-w-3xl space-y-2 text-sm leading-8 text-white/90 sm:text-lg">
                {slides[presentIndex].body.split(/\r?\n/).filter(Boolean).map((line, index) => (
                  <p key={`${line}-${index}`} className="flex gap-3">
                    <span aria-hidden="true">•</span>
                    <span>{line.replace(/^[-*•]\s*/, '')}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-center gap-3 pb-8">
            <Button variant="outlineWhite" size="sm" onClick={() => setPresentIndex((current) => Math.max(0, (current ?? 0) - 1))} disabled={presentIndex === 0}>
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              {t('presentation.prev')}
            </Button>
            <Button variant="outlineWhite" size="sm" onClick={() => setPresentIndex((current) => Math.min(slides.length - 1, (current ?? 0) + 1))} disabled={presentIndex === slides.length - 1}>
              {t('presentation.next')}
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
