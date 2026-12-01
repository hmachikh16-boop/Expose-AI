import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  FileDown,
  FolderKanban,
  GraduationCap,
  Languages,
  LayoutDashboard,
  Library,
  Menu,
  Mic2,
  Plus,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { Logo } from '../components/ui/Logo';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { Badge } from '../components/ui/Badge';
import { buttonStyles } from '../components/ui/Button';
import { cn } from '../lib/utils';

const features = [
  { key: 'landing.feature1Title', desc: 'landing.feature1Desc', icon: Wand2 },
  { key: 'landing.feature2Title', desc: 'landing.feature2Desc', icon: BookOpen },
  { key: 'landing.feature3Title', desc: 'landing.feature3Desc', icon: Library },
  { key: 'landing.feature4Title', desc: 'landing.feature4Desc', icon: Mic2 },
  { key: 'landing.feature5Title', desc: 'landing.feature5Desc', icon: FileDown },
  { key: 'landing.feature6Title', desc: 'landing.feature6Desc', icon: Languages },
] as const;

const steps = [
  { title: 'landing.how1Title', desc: 'landing.how1Desc', icon: FolderKanban },
  { title: 'landing.how2Title', desc: 'landing.how2Desc', icon: Sparkles },
  { title: 'landing.how3Title', desc: 'landing.how3Desc', icon: BookOpen },
  { title: 'landing.how4Title', desc: 'landing.how4Desc', icon: GraduationCap },
] as const;

const ethicsPoints = [
  'landing.ethicsPoint1',
  'landing.ethicsPoint2',
  'landing.ethicsPoint3',
] as const;

export function LandingPage() {
  const { t } = useLanguage();
  const { user, isDemo } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const primaryHref = user ? '/dashboard' : '/signup';

  return (
    <div className="min-h-dvh bg-canvas">
      <header
        className={cn(
          'sticky top-0 z-50 border-b transition duration-200',
          scrolled ? 'border-line bg-white/85 shadow-sm backdrop-blur-xl' : 'border-transparent bg-transparent',
        )}
      >
        <div className="page-container flex h-16 items-center justify-between gap-4 sm:h-[72px]">
          <Link to="/" aria-label={t('app.name')}>
            <Logo />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label={t('nav.main')}>
            <a href="#features" className="rounded-xl px-3 py-2 text-sm font-semibold text-muted transition hover:bg-brand-50 hover:text-brand-800">
              {t('landing.navFeatures')}
            </a>
            <a href="#how" className="rounded-xl px-3 py-2 text-sm font-semibold text-muted transition hover:bg-brand-50 hover:text-brand-800">
              {t('landing.navHow')}
            </a>
            <Link to="/guidelines" className="rounded-xl px-3 py-2 text-sm font-semibold text-muted transition hover:bg-brand-50 hover:text-brand-800">
              {t('nav.guidelines')}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden lg:block">
              <LanguageSwitcher compact />
            </div>
            {user ? (
              <Link to="/dashboard" className={buttonStyles('primary', 'md', 'hidden sm:inline-flex')}>
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                {t('nav.dashboard')}
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden rounded-xl px-3 py-2 text-sm font-bold text-ink transition hover:bg-white sm:inline-flex">
                  {t('landing.login')}
                </Link>
                <Link to="/signup" className={buttonStyles('primary', 'md', 'hidden sm:inline-flex')}>
                  {t('landing.start')}
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="rounded-xl border border-line bg-white p-2.5 text-ink shadow-sm md:hidden"
              aria-label={menuOpen ? t('nav.closeMenu') : t('common.menu')}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div className="border-t border-line bg-white px-4 py-4 shadow-pop md:hidden">
            <nav className="space-y-1" aria-label={t('nav.main')}>
              <a
                href="#features"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-brand-50"
              >
                {t('landing.navFeatures')}
              </a>
              <a
                href="#how"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-brand-50"
              >
                {t('landing.navHow')}
              </a>
              <Link
                to="/guidelines"
                onClick={() => setMenuOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-brand-50"
              >
                {t('nav.guidelines')}
              </Link>
              <div className="my-2 border-t border-line" />
              <div className="flex items-center justify-between gap-3 px-1 py-1">
                <LanguageSwitcher compact />
                {user ? (
                  <Link to="/dashboard" className={buttonStyles('primary', 'sm')}>
                    {t('nav.dashboard')}
                  </Link>
                ) : (
                  <Link to="/login" className={buttonStyles('secondary', 'sm')}>
                    {t('landing.login')}
                  </Link>
                )}
              </div>
              {!user ? (
                <Link to="/signup" className={buttonStyles('primary', 'md', 'mt-2 w-full')}>
                  {t('landing.start')}
                </Link>
              ) : null}
            </nav>
          </div>
        ) : null}
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-hero-glow" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-grid opacity-70" aria-hidden="true" />
          <div className="page-container relative grid items-center gap-12 pb-16 pt-10 sm:pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:pb-24 lg:pt-20">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-brand-200/70 bg-white/80 px-3.5 py-1.5 text-[11px] font-bold text-brand-700 shadow-sm backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {t('landing.badge')}
              </span>

              <h1 className="mt-5 font-display text-[2rem] font-extrabold leading-[1.25] tracking-tight text-ink sm:text-5xl sm:leading-[1.2] lg:text-[3.4rem]">
                {t('landing.heroTitle')}
                <span className="mt-1 block gradient-text">{t('landing.heroAccent')}</span>
              </h1>

              <p className="mt-5 max-w-xl text-sm leading-7 text-muted sm:text-base sm:leading-8">
                {t('landing.heroSubtitle')}
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link to={primaryHref} className={buttonStyles('primary', 'lg', 'group w-full sm:w-auto')}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {user ? t('dashboard.newProject') : t('landing.heroCta')}
                  <ArrowRight className="h-4 w-4 transition group-hover:-translate-x-0.5 rtl:-scale-x-100" aria-hidden="true" />
                </Link>
                <a href="#features" className={buttonStyles('secondary', 'lg', 'w-full sm:w-auto')}>
                  {t('landing.heroSecondary')}
                </a>
              </div>

              <p className="mt-5 flex items-start gap-2 text-[11px] leading-5 text-muted sm:text-xs">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                {t('landing.trustNote')}
              </p>

              {isDemo ? (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                  {t('common.demo')}
                </p>
              ) : null}
            </div>

            <div className="relative mx-auto w-full max-w-[520px] animate-fade-up lg:ms-auto">
              <div className="absolute -inset-x-6 -inset-y-5 rounded-[2.5rem] bg-gradient-to-br from-brand-200/60 via-white to-brand-100/50 blur-2xl" aria-hidden="true" />
              <div className="relative overflow-hidden rounded-[1.75rem] border border-white/80 bg-white p-3 shadow-pop">
                <div className="rounded-2xl border border-line bg-canvas/80 p-3">
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 shadow-sm">
                    <div className="flex items-center gap-2">
                      <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-800 text-[10px] font-bold text-white">
                        أ
                      </span>
                      <div>
                        <p className="text-[10px] font-bold leading-4 text-ink">{t('landing.mockGreeting')}</p>
                        <p className="text-[8px] leading-3 text-slate-400">{t('landing.mockTitle')}</p>
                      </div>
                    </div>
                    <span className="rounded-lg bg-brand-600 px-2 py-1 text-[8px] font-bold text-white">
                      + {t('landing.mockNew')}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {[
                      { label: t('dashboard.statProjects'), value: '3' },
                      { label: t('dashboard.statReferences'), value: '12' },
                      { label: t('dashboard.statWords'), value: '2 480' },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-xl border border-line/70 bg-white px-2 py-2">
                        <p className="text-[13px] font-extrabold leading-5 text-ink">{stat.value}</p>
                        <p className="truncate text-[7px] text-muted">{stat.label}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-2.5 rounded-xl border border-line/70 bg-white p-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[9px] font-bold text-ink">{t('landing.mockRecent')}</p>
                      <span className="text-[7px] font-semibold text-brand-600">{t('common.viewAll')}</span>
                    </div>
                    {[
                      { title: t('landing.mockProject1'), progress: 72, icon: BookOpen },
                      { title: t('landing.mockProject2'), progress: 38, icon: GraduationCap },
                    ].map((project) => (
                      <div key={project.title} className="mt-2 flex items-center gap-2">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                          <project.icon className="h-3 w-3" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[8px] font-semibold text-ink">{project.title}</p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-700" style={{ width: `${project.progress}%` }} />
                            </div>
                            <span className="text-[7px] font-bold text-muted">{project.progress}%</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-brand-100 bg-brand-50/70 p-2.5">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="h-3 w-3 text-brand-600" aria-hidden="true" />
                        <p className="text-[8px] font-bold text-brand-800">{t('landing.mockAssistantTitle')}</p>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[7px] leading-3 text-brand-900/70">{t('landing.mockAssistantBody')}</p>
                    </div>
                    <div className="rounded-xl border border-line bg-white p-2.5">
                      <div className="flex items-center gap-1.5">
                        <Library className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                        <p className="text-[8px] font-bold text-ink">{t('landing.mockRefTitle')}</p>
                      </div>
                      <p className="mt-1 text-[7px] leading-3 text-muted">{t('landing.mockRefBody')}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-5 -start-4 hidden items-center gap-2 rounded-2xl border border-line bg-white px-3 py-2 shadow-card sm:flex">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[10px] font-bold leading-4 text-ink">{t('landing.mockProgress')}</p>
                  <p className="text-[8px] leading-3 text-muted">72%</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-24 border-t border-line/70 bg-white py-16 sm:py-20">
          <div className="page-container">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="brand">{t('landing.navFeatures')}</Badge>
              <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {t('landing.featuresTitle')}
              </h2>
              <p className="mt-3 text-sm leading-7 text-muted">{t('landing.featuresSubtitle')}</p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <article
                  key={feature.key}
                  className="group rounded-2xl border border-line bg-canvas/60 p-5 transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:bg-white hover:shadow-card"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-inset ring-brand-100 transition group-hover:bg-brand-600 group-hover:text-white">
                    <feature.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-base font-bold text-ink">{t(feature.key)}</h3>
                  <p className="mt-2 text-xs leading-6 text-muted">{t(feature.desc)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="scroll-mt-24 py-16 sm:py-20">
          <div className="page-container">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="brand">{t('landing.navHow')}</Badge>
              <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {t('landing.howTitle')}
              </h2>
              <p className="mt-3 text-sm leading-7 text-muted">{t('landing.howSubtitle')}</p>
            </div>

            <ol className="mt-10 grid gap-4 lg:grid-cols-4">
              {steps.map((step, index) => (
                <li key={step.title} className="relative rounded-2xl border border-line bg-white p-5 shadow-soft">
                  <div className="flex items-center justify-between">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                      <step.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-2xl font-extrabold text-brand-100">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-sm font-bold text-ink">{t(step.title)}</h3>
                  <p className="mt-1.5 text-xs leading-6 text-muted">{t(step.desc)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="pb-16 sm:pb-20">
          <div className="page-container">
            <div className="relative overflow-hidden rounded-[2rem] bg-brand-950 px-6 py-10 text-white sm:px-10 sm:py-14">
              <div
                className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_10%,rgba(139,92,246,0.5),transparent_50%),radial-gradient(ellipse_at_85%_100%,rgba(192,132,252,0.25),transparent_50%)]"
                aria-hidden="true"
              />
              <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_0.9fr]">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-brand-100">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('guidelines.aiNote')}
                  </span>
                  <h2 className="mt-4 font-display text-2xl font-extrabold leading-snug sm:text-3xl">
                    {t('landing.ethicsTitle')}
                  </h2>
                  <p className="mt-3 max-w-xl text-sm leading-7 text-brand-100/80">{t('landing.ethicsBody')}</p>
                </div>
                <ul className="space-y-3">
                  {ethicsPoints.map((point) => (
                    <li key={point} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs leading-6 text-brand-50/90 backdrop-blur">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
                      {t(point)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-line bg-white py-16 sm:py-20">
          <div className="page-container text-center">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {t('landing.ctaTitle')}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted">{t('landing.ctaBody')}</p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link to={primaryHref} className={buttonStyles('primary', 'lg', 'w-full sm:w-auto')}>
                {user ? t('nav.dashboard') : t('landing.ctaButton')}
                <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              </Link>
              <Link to="/guidelines" className={buttonStyles('secondary', 'lg', 'w-full sm:w-auto')}>
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                {t('landing.ethicsCta')}
              </Link>
            </div>
            <p className="mt-4 text-[11px] text-slate-400">{t('landing.trustNote')}</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-canvas py-8">
        <div className="page-container flex flex-col items-center justify-between gap-4 sm:flex-row">
          <Logo size="sm" />
          <p className="text-center text-[11px] leading-5 text-muted">{t('landing.footerNote')}</p>
          <div className="flex items-center gap-4 text-[11px] font-semibold text-muted">
            <Link to="/guidelines" className="transition hover:text-brand-700">
              {t('nav.guidelines')}
            </Link>
            <Link to="/login" className="transition hover:text-brand-700">
              {t('landing.login')}
            </Link>
            <span className="text-slate-400">{t('app.copyright', { year: new Date().getFullYear() })}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
