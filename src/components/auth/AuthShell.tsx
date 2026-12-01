import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpLeft, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { Logo } from '../ui/Logo';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  const { t } = useLanguage();

  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[1.02fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-950 p-10 text-white lg:flex lg:flex-col xl:p-14">
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(139,92,246,0.55),transparent_55%),radial-gradient(ellipse_at_90%_90%,rgba(192,132,252,0.32),transparent_50%)]"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 opacity-[0.14] [background-image:linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] [background-size:44px_44px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
          aria-hidden="true"
        />

        <div className="relative">
          <Link to="/" className="inline-flex" aria-label={t('app.name')}>
            <Logo inverted size="md" />
          </Link>
        </div>

        <div className="relative mt-auto max-w-lg pb-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-brand-100 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t('landing.badge')}
          </span>
          <h2 className="mt-6 font-display text-3xl font-extrabold leading-[1.35] tracking-tight text-white xl:text-[2.4rem]">
            {t('landing.heroTitle')}
            <span className="block text-brand-200">{t('landing.heroAccent')}</span>
          </h2>
          <p className="mt-4 text-sm leading-7 text-brand-100/80">{t('app.description')}</p>

          <ul className="mt-8 space-y-3 text-sm text-brand-50/90">
            {[t('landing.feature1Title'), t('landing.feature2Title'), t('landing.feature3Title')].map((item) => (
              <li key={item} className="flex items-center gap-3">
                <CheckCircle2 className="h-4.5 w-4.5 h-[18px] w-[18px] shrink-0 text-brand-300" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-10 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-300" aria-hidden="true" />
            <p className="text-xs leading-6 text-brand-100/75">{t('assistant.disclaimer')}</p>
          </div>
        </div>

        <div className="relative mt-10 flex items-center justify-between border-t border-white/10 pt-5 text-[11px] text-brand-200/60">
          <span>{t('landing.footerNote')}</span>
          <span>v1.0</span>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col">
        <header className="flex items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
          <Link to="/" className="lg:hidden" aria-label={t('app.name')}>
            <Logo size="sm" />
          </Link>
          <Link
            to="/"
            className="hidden items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-brand-700 lg:inline-flex"
          >
            <ArrowUpLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            {t('common.back')}
          </Link>
          <LanguageSwitcher compact />
        </header>

        <div className="flex flex-1 items-center justify-center px-5 pb-10 sm:px-8">
          <div className="w-full max-w-[430px] animate-fade-up">
            <div className="mb-7 text-center lg:text-start">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[1.75rem]">
                {title}
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted">{subtitle}</p>
            </div>
            <div className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-7">{children}</div>
            {footer ? <div className="mt-6 text-center text-sm text-muted">{footer}</div> : null}
          </div>
        </div>

        <footer className="px-5 pb-6 text-center text-[11px] text-slate-400">
          {t('app.copyright', { year: new Date().getFullYear() })}
        </footer>
      </main>
    </div>
  );
}
