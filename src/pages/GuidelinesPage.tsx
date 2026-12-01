import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  ExternalLink,
  Lightbulb,
  ListChecks,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { guidelinesContent } from '../content/guidelines';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { buttonStyles } from '../components/ui/Button';
import { cn } from '../lib/utils';

export function GuidelinesPage() {
  const { t, language } = useLanguage();
  const content = guidelinesContent[language];
  const minutes = Math.max(5, Math.round(content.sections.reduce((total, section) => total + section.points.length, 0) / 4));

  return (
    <div className="page-container py-7 sm:py-9">
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-brand-700">
        <ArrowRight className="h-4 w-4 rotate-180 rtl:rotate-0" aria-hidden="true" />
        {t('guidelines.back')}
      </Link>

      <div className="mt-4 max-w-3xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-600">{t('nav.guidelines')}</p>
        <h1 className="page-title mt-1">{t('guidelines.title')}</h1>
        <p className="page-subtitle">{t('guidelines.subtitle')}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted">
          <Badge variant="brand">
            <BookOpen className="h-3 w-3" aria-hidden="true" />
            {content.sections.length} {t('common.chapter')}
          </Badge>
          <Badge variant="slate">{t('guidelines.readTime', { minutes })}</Badge>
        </div>
      </div>

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6">
          <Card className="overflow-hidden">
            <div className="border-b border-line bg-slate-50/60 px-4 py-3">
              <p className="text-xs font-bold text-ink">{t('guidelines.onThisPage')}</p>
            </div>
            <nav className="p-2" aria-label={t('guidelines.onThisPage')}>
              {content.sections.map((section, index) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-muted transition hover:bg-brand-25 hover:text-brand-800"
                >
                  <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-md bg-brand-50 text-[9px] font-bold text-brand-700">
                    {index + 1}
                  </span>
                  <span className="leading-5">{section.title}</span>
                </a>
              ))}
            </nav>
          </Card>
          <div className="mt-3 rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3 text-[11px] leading-5 text-brand-900/75">
            {t('guidelines.externalNote')}
          </div>
        </aside>

        <div className="space-y-5">
          <Card className="border-brand-100 bg-brand-25/60 p-5">
            <p className="text-sm leading-7 text-ink">{t('guidelines.intro')}</p>
          </Card>

          {content.sections.map((section, index) => (
            <Card key={section.id} id={section.id} className="scroll-mt-24 overflow-hidden">
              <div className="flex items-start gap-3 border-b border-line bg-slate-50/50 px-5 py-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600 font-display text-sm font-extrabold text-white">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-ink sm:text-lg">{section.title}</h2>
                  <p className="mt-1 text-xs leading-6 text-muted">{section.summary}</p>
                </div>
              </div>
              <div className="p-5">
                <ul className="space-y-2.5">
                  {section.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-sm leading-6 text-ink">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
                      {point}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-100 bg-amber-50/70 px-3.5 py-3">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <p className="text-xs leading-6 text-amber-950/80">
                    <span className="font-bold">{t('guidelines.tip')}:</span> {section.tip}
                  </p>
                </div>
              </div>
            </Card>
          ))}

          <div className="grid gap-5 md:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center gap-2">
                <ListChecks className="h-5 w-5 text-brand-600" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-ink">{t('guidelines.checklist')}</h2>
              </div>
              <ul className="mt-4 space-y-2">
                {content.checklist.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs leading-6 text-ink">
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-md bg-emerald-50 text-emerald-600">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-ink">{t('guidelines.aiNote')}</h2>
              </div>
              <p className="mt-3 text-xs leading-6 text-muted">{t('guidelines.aiNoteBody')}</p>
              <div className="mt-4 space-y-2">
                {content.sources.map((source) => (
                  <a
                    key={source.url}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start gap-2.5 rounded-xl border border-line p-3 transition hover:border-brand-200 hover:bg-brand-25"
                  >
                    <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
                    <span>
                      <span className="block text-xs font-bold text-ink group-hover:text-brand-800">{source.name}</span>
                      <span className="block text-[11px] leading-5 text-muted">{source.description}</span>
                    </span>
                  </a>
                ))}
              </div>
              <p className="mt-3 text-[10px] text-slate-400">{t('guidelines.sources')}</p>
            </Card>
          </div>

          <div className={cn('flex justify-center pt-2')}>
            <Link to="/projects/new" className={buttonStyles('primary', 'md')}>
              {t('dashboard.emptyCta')}
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
