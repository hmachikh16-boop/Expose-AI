import { useEffect, useState } from 'react';
import type { Update } from '@tauri-apps/plugin-updater';
import { DownloadCloud, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { isTauriDesktop } from '../../lib/desktop/runtime';
import { Button } from '../ui/Button';

const CHECK_DELAY_MS = 1_500;
const RETRY_DELAY_MS = 30_000;

/**
 * Silently checks for a new desktop release shortly after launch. When one is
 * available it shows a slim banner so updates are discovered without opening
 * Settings. Network failures stay silent and never interrupt the app.
 */
export function UpdateBanner() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [update, setUpdate] = useState<Update | null>(null);
  const [installing, setInstalling] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!isTauriDesktop()) return;
    let active = true;
    let retryTimer: number | undefined;

    const runCheck = async () => {
      try {
        const { check } = await import('@tauri-apps/plugin-updater');
        const found = await check();
        if (active && found) setUpdate(found);
        return Boolean(found);
      } catch {
        // Offline or a transient GitHub error: try again shortly.
        return false;
      }
    };

    const timer = window.setTimeout(() => {
      void (async () => {
        const found = await runCheck();
        if (active && !found) {
          retryTimer = window.setTimeout(() => {
            if (active) void runCheck();
          }, RETRY_DELAY_MS);
        }
      })();
    }, CHECK_DELAY_MS);

    return () => {
      active = false;
      window.clearTimeout(timer);
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, []);

  if (!update || dismissed) return null;

  const install = async () => {
    setInstalling(true);
    try {
      await update.downloadAndInstall();
      toast({ variant: 'success', title: t('updates.installed') });
      setUpdate(null);
    } catch (error) {
      toast({
        variant: 'error',
        title: t('updates.error'),
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div className="border-b border-brand-200/80 bg-brand-50/80 px-4 py-2.5">
      <div className="page-container flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2 text-[11px] leading-5 text-brand-950 sm:text-xs">
          <DownloadCloud className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
          <p className="min-w-0">
            <span className="font-bold">{t('updates.availableTitle')}</span>{' '}
            <span className="text-brand-800/85">{t('updates.availableBody', { version: update.version })}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" loading={installing} onClick={() => void install()}>
            {t('updates.install')}
          </Button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="rounded-lg p-1.5 text-brand-700 transition hover:bg-white/70"
            aria-label={t('updates.dismiss')}
            title={t('updates.dismiss')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
