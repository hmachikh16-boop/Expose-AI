import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Globe2,
  HardDrive,
  Info,
  KeyRound,
  LockKeyhole,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AiStatus } from '@shared/academic';
import { getAiStatus } from '../lib/ai/client';
import { useAuth } from '../contexts/AuthContext';
import { useProjects } from '../contexts/ProjectsContext';
import { useLibrary } from '../features/library/LibraryContext';
import { useStandards } from '../features/standards/StandardsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { buildBackup, downloadBackup, parseBackup } from '../lib/desktop/backup';
import { desktopAppVersion, isDesktopRuntime, isOnline } from '../lib/desktop/runtime';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { LoadingDots } from '../components/ui/Spinner';

export function SettingsPage() {
  const { isDemo, signOut } = useAuth();
  const { projects, refresh, saveProject } = useProjects();
  const { state: libraryState, replaceState: replaceLibraryState } = useLibrary();
  const { profile: standardsProfile, importProfile } = useStandards();
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const restoreRef = useRef<HTMLInputElement>(null);
  const [aiStatus, setAiStatus] = useState<AiStatus | null | undefined>(undefined);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [appVersion, setAppVersion] = useState<string | null>(null);
  const [updateState, setUpdateState] = useState<'idle' | 'checking' | 'available' | 'up-to-date' | 'installed' | 'error'>('idle');
  const desktop = isDesktopRuntime();

  const loadStatus = useCallback(async () => {
    try {
      setAiStatus(await getAiStatus());
    } catch {
      setAiStatus(null);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!desktop) return;
    void desktopAppVersion().then(setAppVersion);
  }, [desktop]);

  const exportBackupFile = () => {
    setExporting(true);
    try {
      const backup = buildBackup({
        projects,
        library: libraryState,
        standards: standardsProfile,
        preferences: { language },
      });
      downloadBackup(backup);
      toast({ variant: 'success', title: t('settings.exported') });
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    } finally {
      setExporting(false);
    }
  };

  const restoreBackupFile = async (file: File | undefined) => {
    if (!file) return;
    setRestoring(true);
    try {
      const backup = parseBackup(await file.text());
      if (!backup) {
        toast({ variant: 'error', title: t('settings.backupInvalid') });
        return;
      }
      for (const project of backup.projects) {
        await saveProject(project);
      }
      if (backup.library) replaceLibraryState(backup.library);
      if (backup.standards) importProfile(JSON.stringify(backup.standards));
      await refresh();
      toast({ variant: 'success', title: t('settings.restored') });
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    } finally {
      setRestoring(false);
      if (restoreRef.current) restoreRef.current.value = '';
    }
  };

  const clearLocalData = async () => {
    setResetting(true);
    try {
      const keys = Object.keys(window.localStorage);
      for (const key of keys) {
        if (
          key.startsWith('expose.projects.v1.') ||
          key.startsWith('expose.project.cache.v1.') ||
          key.startsWith('expose.library.') ||
          key.startsWith('expose.standards.profile.') ||
          key === 'expose.demo.user'
        ) {
          window.localStorage.removeItem(key);
        }
      }
      await refresh();
      setResetOpen(false);
      toast({ variant: 'success', title: t('settings.resetSuccess') });
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    } finally {
      setResetting(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/', { replace: true });
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    } finally {
      setSigningOut(false);
    }
  };

  const checkUpdates = async () => {
    if (!desktop) return;
    if (!isOnline()) {
      toast({ variant: 'warning', title: t('settings.updateError'), description: t('library.offlineNotice') });
      return;
    }
    setUpdateState('checking');
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = await check();
      if (!update) {
        setUpdateState('up-to-date');
        toast({ variant: 'success', title: t('settings.upToDate') });
        return;
      }
      setUpdateState('available');
      await update.downloadAndInstall();
      setUpdateState('installed');
      toast({ variant: 'success', title: t('settings.updateInstalled') });
    } catch (error) {
      console.error('[updater] check/install failed', error);
      setUpdateState('error');
      toast({
        variant: 'error',
        title: t('settings.updateError'),
        description: error instanceof Error ? error.message : undefined,
      });
    }
  };

  return (
    <div className="page-container max-w-5xl py-7 sm:py-9">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-600">{t('nav.settings')}</p>
        <h1 className="page-title mt-1">{t('settings.title')}</h1>
        <p className="page-subtitle">{t('settings.subtitle')}</p>
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-brand-600" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-ink">{t('settings.languageTitle')}</h2>
          </div>
          <p className="mt-1.5 text-xs leading-6 text-muted">{t('settings.languageDesc')}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="w-52"><LanguageSwitcher /></div>
            <Badge variant="brand">
              {t('settings.currentLanguage')}: {t(`languages.${language}`)}
            </Badge>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-brand-600" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-ink">{t('settings.aiTitle')}</h2>
            </div>
            <Button variant="ghost" size="iconSm" onClick={() => void loadStatus()} aria-label={t('settings.aiRefresh')} title={t('settings.aiRefresh')}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
          <p className="mt-1.5 text-xs leading-6 text-muted">{t('settings.aiDesc')}</p>

          <div className="mt-4">
            {aiStatus === undefined ? (
              <LoadingDots label={t('settings.aiLoading')} />
            ) : aiStatus === null ? (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {t('settings.aiOffline')}
              </div>
            ) : aiStatus.demo ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-5 text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <span>
                  <span className="block font-bold">{t('settings.aiDemo')}</span>
                  <span className="mt-0.5 block text-[11px] text-amber-800/80">{t('settings.aiDemoWarning')}</span>
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {t('settings.aiConnected')}
              </div>
            )}
          </div>

          {aiStatus && !aiStatus.demo ? (
            <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-muted">{t('settings.provider')}</p>
                <p className="mt-0.5 font-bold text-ink" dir="ltr">{aiStatus.provider}</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-muted">{t('settings.model')}</p>
                <p className="mt-0.5 truncate font-bold text-ink" dir="ltr">{aiStatus.model}</p>
              </div>
            </div>
          ) : null}

          <div className="mt-4 rounded-xl border border-line bg-slate-50/60 p-3.5">
            <p className="text-xs font-bold text-ink">{t('settings.aiSetupTitle')}</p>
            <p className="mt-1 text-[11px] leading-5 text-muted">{t('settings.aiSetupBody')}</p>
            <div className="mt-2 space-y-1.5 font-mono text-[10px] leading-5 text-brand-800" dir="ltr">
              <p>1. {t('settings.aiSetupStep1')}</p>
              <p>2. {t('settings.aiSetupStep2')}</p>
              <p>3. {t('settings.aiSetupStep3')}</p>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <LockKeyhole className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-ink">{t('settings.privacyTitle')}</h2>
          </div>
          <p className="mt-1.5 text-xs leading-6 text-muted">{t('settings.privacyBody')}</p>
          <ul className="mt-4 space-y-2.5">
            {[t('settings.privacy1'), t('settings.privacy2'), t('settings.privacy3')].map((item) => (
              <li key={item} className="flex items-start gap-2 text-xs leading-6 text-ink">
                <ShieldCheck className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-4 rounded-xl border border-line bg-slate-50/60 px-3.5 py-3 text-[11px] leading-5 text-muted">
            {isDemo ? t('settings.demoDataNote') : t('settings.cloudDataNote')}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-brand-600" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-ink">{t('settings.backupRestoreTitle')}</h2>
          </div>
          <p className="mt-1.5 text-xs leading-6 text-muted">{t('settings.dataBody')}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={exportBackupFile} loading={exporting}>
              <Download className="h-4 w-4" aria-hidden="true" />
              {t('settings.exportData')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => restoreRef.current?.click()} loading={restoring}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              {t('settings.restoreData')}
            </Button>
            {isDemo ? (
              <Button variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50" onClick={() => setResetOpen(true)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t('settings.resetDemo')}
              </Button>
            ) : null}
          </div>
          <input
            ref={restoreRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => void restoreBackupFile(event.target.files?.[0])}
            aria-label={t('settings.restoreData')}
          />
          <p className="mt-2.5 text-[10px] leading-5 text-muted">{t('settings.exportDataHint')}</p>
          <p className="mt-1 text-[10px] leading-5 text-muted">{t('settings.restoreDataHint')}</p>
        </Card>

        {desktop ? (
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <HardDrive className="h-5 w-5 text-brand-600" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-ink">{t('settings.desktopTitle')}</h2>
            </div>
            <p className="mt-1.5 text-xs leading-6 text-muted">{t('settings.desktopBody')}</p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-muted">{t('settings.desktopVersion')}</p>
                <p className="mt-0.5 font-bold text-ink" dir="ltr">{appVersion ?? '—'}</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="text-muted">SQLite</p>
                <p className="mt-0.5 font-bold text-ink">expose-ai.db</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => void checkUpdates()} loading={updateState === 'checking'}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {t('settings.checkUpdates')}
              </Button>
              <a
                href="https://github.com/hmachikh16-boop/Expos-AI/releases"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink transition hover:border-brand-200 hover:bg-brand-25"
              >
                GitHub Releases
              </a>
              {updateState === 'up-to-date' ? <Badge variant="green">{t('settings.upToDate')}</Badge> : null}
              {updateState === 'available' ? <Badge variant="amber">{t('settings.updateAvailable')}</Badge> : null}
              {updateState === 'installed' ? <Badge variant="green">{t('settings.updateInstalled')}</Badge> : null}
              {updateState === 'error' ? <Badge variant="rose">{t('settings.updateError')}</Badge> : null}
            </div>
          </Card>
        ) : null}

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <LogOut className="h-5 w-5 text-rose-600" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-ink">{t('settings.signOutTitle')}</h2>
          </div>
          <p className="mt-1.5 text-xs leading-6 text-muted">{t('settings.signOutBody')}</p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => void handleSignOut()} loading={signingOut}>
            {t('settings.signOut')}
          </Button>
        </Card>
      </div>

      <Card className="mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-l from-brand-800 to-brand-950 px-5 py-5 text-white">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15">
              <Info className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold">{t('settings.aboutTitle')}</h2>
              <p className="mt-0.5 text-[11px] text-brand-100/80">{t('app.tagline')}</p>
            </div>
          </div>
          <Badge className="bg-white/15 text-white ring-white/20">{t('settings.version')}</Badge>
        </div>
        <div className="space-y-3 p-5 text-xs leading-6 text-muted">
          <p>{t('settings.aboutBody')}</p>
          <p>{t('assistant.disclaimer')}</p>
          <p>{t('settings.aiSetupStep3')}</p>
        </div>
      </Card>

      <ConfirmDialog
        open={resetOpen}
        title={t('settings.resetTitle')}
        body={t('settings.resetBody')}
        confirmLabel={t('settings.resetConfirm')}
        loading={resetting}
        onConfirm={() => void clearLocalData()}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
