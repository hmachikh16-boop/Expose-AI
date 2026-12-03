import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  FolderKanban,
  Info,
  Landmark,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldAlert,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { cn, initials } from '../../lib/utils';
import { Logo } from '../ui/Logo';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { buttonStyles } from '../ui/Button';
import { DeveloperSection } from './DeveloperSection';
import { UpdateBanner } from './UpdateBanner';

const navItems = [
  { to: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/projects', labelKey: 'nav.projects', icon: FolderKanban, end: false },
  { to: '/guidelines', labelKey: 'nav.guidelines', icon: BookOpen, end: false },
  { to: '/standards', labelKey: 'nav.standards', icon: Landmark, end: false },
  { to: '/library', labelKey: 'nav.library', icon: LibraryBig, end: false },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings, end: false },
] as const;

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useLanguage();
  const { user, isDemo, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const handleLogout = useCallback(async () => {
    setBusy(true);
    try {
      await signOut();
      onNavigate?.();
      navigate('/');
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    } finally {
      setBusy(false);
    }
  }, [navigate, onNavigate, signOut, t, toast]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-2 pt-5">
        <Link to="/dashboard" onClick={onNavigate} aria-label="Exposé AI">
          <Logo />
        </Link>
        {onNavigate ? (
          <button
            type="button"
            onClick={onNavigate}
            className="rounded-xl p-2 text-muted hover:bg-slate-100 hover:text-ink"
            aria-label={t('nav.closeMenu')}
          >
            <X className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      <div className="px-4 pt-3">
        <Link
          to="/projects/new"
          onClick={onNavigate}
          className={buttonStyles('primary', 'md', 'w-full')}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('nav.newProject')}
        </Link>
      </div>

      <div className="mt-6 px-5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
        {t('nav.main')}
      </div>
      <nav className="mt-2 space-y-1 px-3" aria-label={t('nav.main')}>
        {navItems.map((item) => (
          <NavItem key={item.to} {...item} onNavigate={onNavigate} />
        ))}
        <Link
          to="/profile"
          onClick={onNavigate}
          className={cn(
            'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted transition hover:bg-brand-25 hover:text-brand-800',
          )}
        >
          <UserRound className="h-4.5 w-4.5 h-[18px] w-[18px]" aria-hidden="true" />
          {t('nav.profile')}
        </Link>
      </nav>

      <div className="mt-auto space-y-3 px-4 pb-5 pt-6">
        {isDemo ? (
          <Link
            to="/settings"
            onClick={onNavigate}
            className="flex items-start gap-2 rounded-xl border border-amber-200/70 bg-amber-50/80 px-3 py-2.5 text-amber-900 transition hover:bg-amber-50"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span className="text-[11px] leading-5">
              <span className="block font-bold">{t('common.demo')}</span>
              <span className="text-amber-800/80">{t('settings.demoDataNote')}</span>
            </span>
          </Link>
        ) : null}

        <LanguageSwitcher />

        <div className="rounded-2xl border border-line bg-slate-50/70 p-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-800 text-[11px] font-bold text-white">
              {initials(user?.fullName ?? '')}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-ink">{user?.fullName}</p>
              <p className="truncate text-[10px] text-muted">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={busy}
              className="rounded-lg p-1.5 text-muted transition hover:bg-white hover:text-rose-600 disabled:opacity-50"
              aria-label={t('nav.logout')}
              title={t('nav.logout')}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function NavItem({
  to,
  labelKey,
  icon: Icon,
  end,
  onNavigate,
}: {
  to: string;
  labelKey: (typeof navItems)[number]['labelKey'];
  icon: typeof LayoutDashboard;
  end: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
          isActive
            ? 'bg-brand-50 text-brand-800'
            : 'text-muted hover:bg-brand-25 hover:text-brand-800',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive ? (
            <span className="absolute inset-y-2 start-0 w-1 rounded-full bg-brand-600" aria-hidden="true" />
          ) : null}
          <Icon className={cn('h-[18px] w-[18px]', isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-brand-500')} aria-hidden="true" />
          {t(labelKey)}
        </>
      )}
    </NavLink>
  );
}

export function AppLayout() {
  const { t } = useLanguage();
  const { isDemo } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-dvh bg-canvas">
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[276px] border-e border-line bg-white/95 backdrop-blur lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-label={t('nav.closeMenu')}
            tabIndex={-1}
          />
          <aside className="absolute inset-y-0 start-0 w-[86%] max-w-[310px] border-e border-line bg-white shadow-pop">
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="lg:ps-[276px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white/85 px-4 backdrop-blur-md lg:hidden">
          <Link to="/dashboard" aria-label="Exposé AI">
            <Logo size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-xl border border-line bg-white p-2.5 text-ink shadow-sm"
            aria-label={t('common.menu')}
            aria-expanded={mobileOpen}
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <UpdateBanner />

        {isDemo ? (
          <div className="border-b border-amber-200/70 bg-amber-50/80 px-4 py-2 text-center text-[11px] font-medium text-amber-900 sm:text-xs">
            <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              {t('settings.demoDataNote')}
              <Link to="/settings" className="font-bold underline underline-offset-2 hover:text-amber-950">
                {t('nav.settings')}
              </Link>
            </span>
          </div>
        ) : null}

        <main className="min-h-[calc(100dvh-4rem)]">
          <Outlet />
        </main>

        <DeveloperSection />
      </div>
    </div>
  );
}
