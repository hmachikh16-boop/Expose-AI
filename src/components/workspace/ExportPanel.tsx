import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  FileText,
  LayoutTemplate,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type { Project } from '../../lib/projects/types';
import { projectRootChapters, projectWords } from '../../lib/projects/factory';
import { exportProjectPdf, exportProjectDocx, exportPresentationPptx, printProject } from '../../lib/export';
import { useStandards } from '../../features/standards/StandardsContext';
import { indexMarkupFor, resolveStandards, styleOverridesFor } from '../../features/standards/apply';
import { buildFootnoteBibliography, buildFootnoteEntries, renumberFootnotes } from '../../lib/footnotes/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { formatNumber } from '../../lib/utils';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { cn } from '../../lib/utils';

interface ExportPanelProps {
  project: Project;
  updateProject: (updater: (project: Project) => Project) => void;
}

type ExportKind = 'pdf' | 'docx' | 'pptx' | 'print';

export function ExportPanel({ project, updateProject }: ExportPanelProps) {
  void updateProject;
  const { t, locale } = useLanguage();
  const { toast } = useToast();
  const { profile, catalog } = useStandards();
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [includeReferences, setIncludeReferences] = useState(true);
  const [includeTitlePage, setIncludeTitlePage] = useState(true);

  const words = projectWords(project);
  const chapters = projectRootChapters(project).length;
  const ready = words > 0;
  const unverified = project.references.filter((reference) => !reference.verified).length;
  const hasPresentation = Boolean(project.presentation && project.presentation.slides.length > 0);
  const applied = resolveStandards(profile, catalog, project.language);
  const numberedProject = renumberFootnotes(project);
  const footnoteEntries = buildFootnoteEntries(numberedProject, project.language);
  const footnotePayload = footnoteEntries.map((entry) => ({ id: entry.id, text: entry.text }));
  const options = {
    includeReferences,
    includeTitlePage,
    locale,
    bibliographyLabel: t('export.bibliography'),
    styleOverrides: applied.hasInstitutionRules ? styleOverridesFor(applied) : undefined,
    indexHtml: applied.hasInstitutionRules ? indexMarkupFor(project, applied) : undefined,
    footnotes: footnotePayload,
    footnoteDirection: project.language === 'ar' ? ('rtl' as const) : ('ltr' as const),
    footnoteBibliography: buildFootnoteBibliography(project, project.language),
    applied: applied.hasInstitutionRules
      ? {
          marginsCm: applied.marginsCm,
          fontSizePt: applied.fontSizePt,
          lineSpacing: applied.lineSpacing,
          includeIndex: applied.includeIndex,
          indexTitle: applied.indexTitle,
        }
      : undefined,
  };

  const run = async (kind: Exclude<ExportKind, 'print'>) => {
    setBusy(kind);
    try {
      if (kind === 'pdf') await exportProjectPdf(numberedProject, options);
      if (kind === 'docx') await exportProjectDocx(numberedProject, options);
      if (kind === 'pptx') await exportPresentationPptx(numberedProject);
      toast({ variant: 'success', title: t('export.success') });
    } catch {
      toast({ variant: 'error', title: t('export.error') });
    } finally {
      setBusy(null);
    }
  };

  const cards: Array<{
    kind: Exclude<ExportKind, 'print'>;
    title: string;
    desc: string;
    icon: typeof FileText;
    tone: string;
    badge: string;
    disabled?: boolean;
  }> = [
    {
      kind: 'pdf',
      title: t('export.cardPdfTitle'),
      desc: t('export.cardPdfDesc'),
      icon: FileText,
      tone: 'bg-rose-50 text-rose-600',
      badge: 'PDF',
      disabled: words === 0,
    },
    {
      kind: 'docx',
      title: t('export.cardDocxTitle'),
      desc: t('export.cardDocxDesc'),
      icon: FileDown,
      tone: 'bg-sky-50 text-sky-600',
      badge: 'DOCX',
      disabled: words === 0,
    },
    {
      kind: 'pptx',
      title: t('export.cardPptxTitle'),
      desc: t('export.cardPptxDesc'),
      icon: LayoutTemplate,
      tone: 'bg-brand-50 text-brand-600',
      badge: 'PPTX',
      disabled: !hasPresentation,
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-ink">{t('export.title')}</h2>
            <p className="mt-1 max-w-2xl text-xs leading-6 text-muted">{t('export.subtitle')}</p>
          </div>
          <Badge variant={ready ? 'green' : 'amber'}>
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            {ready ? t('export.ready') : t('export.notReady')}
          </Badge>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: t('export.chaptersCount', { count: formatNumber(chapters, locale) }), value: chapters },
            { label: t('export.referencesCount', { count: formatNumber(project.references.length, locale) }), value: project.references.length },
            { label: t('export.wordsCount', { count: formatNumber(words, locale) }), value: words },
            { label: t('footnotes.count', { count: formatNumber(footnoteEntries.length, locale) }), value: footnoteEntries.length },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-line bg-slate-50/60 px-3 py-3">
              <p className="font-display text-lg font-extrabold text-ink sm:text-xl">{formatNumber(stat.value, locale)}</p>
              <p className="truncate text-[10px] text-muted">{stat.label}</p>
            </div>
          ))}
        </div>

        {unverified > 0 ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <p className="text-[11px] font-semibold leading-5 text-amber-900">
              {t('export.unverifiedWarning', { count: unverified })}
            </p>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-slate-50/60 px-3.5 py-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden="true" />
            {t('standards.appliedTitle')}
          </span>
          <span className={applied.hasInstitutionRules ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-700'}>
            {applied.hasInstitutionRules ? t('standards.sourceInstitution') : t('standards.sourceGeneral')}
          </span>
          <Link to="/standards" className="font-bold text-brand-700 hover:underline">
            {t('nav.standards')}
          </Link>
        </div>

        {words === 0 ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[11px] font-semibold text-rose-800">
            {t('export.noContent')}
          </div>
        ) : null}

        <div className="mt-5 border-t border-line pt-5">
          <h3 className="font-display text-sm font-bold text-ink">{t('export.optionsTitle')}</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line p-3.5 transition hover:border-brand-200">
              <input type="checkbox" checked={includeTitlePage} onChange={(event) => setIncludeTitlePage(event.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
              <span>
                <span className="block text-xs font-bold text-ink">{t('export.titlePage')}</span>
                <span className="mt-0.5 block text-[10px] leading-5 text-muted">{t('export.titlePageHint')}</span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line p-3.5 transition hover:border-brand-200">
              <input type="checkbox" checked={includeReferences} onChange={(event) => setIncludeReferences(event.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
              <span>
                <span className="block text-xs font-bold text-ink">{t('export.includeReferences')}</span>
                <span className="mt-0.5 block text-[10px] leading-5 text-muted">{t('export.unverifiedBadge')}</span>
              </span>
            </label>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.kind} className={cn('flex flex-col p-5', card.disabled && 'opacity-70')}>
            <div className="flex items-start justify-between gap-2">
              <span className={cn('grid h-11 w-11 place-items-center rounded-xl', card.tone)}>
                <card.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <Badge variant="slate">{card.badge}</Badge>
            </div>
            <h3 className="mt-4 font-display text-sm font-bold text-ink">{card.title}</h3>
            <p className="mt-1.5 flex-1 text-[11px] leading-6 text-muted">{card.desc}</p>
            {card.kind === 'pptx' && !hasPresentation ? (
              <Link
                to={`/projects/${project.id}?tab=presentation`}
                className="mt-4 inline-flex h-10 items-center justify-center rounded-xl border border-line bg-white text-xs font-bold text-brand-700 transition hover:bg-brand-25"
              >
                {t('export.buildPresentation')}
              </Link>
            ) : (
              <Button
                className="mt-4 w-full"
                variant={card.kind === 'pdf' ? 'primary' : 'secondary'}
                onClick={() => void run(card.kind)}
                loading={busy === card.kind}
                disabled={card.disabled || busy !== null}
              >
                {busy === card.kind ? t('export.exporting') : t('export.export')}
              </Button>
            )}
          </Card>
        ))}
      </div>

      {cards.some((card) => card.kind === 'pdf' && busy === 'pdf') ? (
        <p className="text-center text-xs font-semibold text-brand-700">{t('export.pdfProgress')}</p>
      ) : null}

      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Printer className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold text-ink">{t('export.print')}</p>
            <p className="mt-1 text-[11px] leading-5 text-muted">{t('export.printHint')}</p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setBusy('print');
            try {
              printProject(numberedProject, options);
              toast({ variant: 'info', title: t('export.preparing') });
            } catch {
              toast({ variant: 'error', title: t('export.error') });
            } finally {
              setBusy(null);
            }
          }}
          disabled={words === 0}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          {t('export.print')}
        </Button>
      </Card>

      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-white px-4 py-3 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          {t('export.exportHint')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden="true" />
          {t('export.pdfNote')}
        </span>
      </div>
    </div>
  );
}
