import { Check, Copy, ExternalLink, Phone, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { openExternalUrl } from '../../lib/desktop/opener';

const DEVELOPER = {
  name: 'حمادوش شيخ',
  phone: '0665003037',
  facebook: 'https://www.facebook.com/hma.chikh14/?locale=ar_AR',
};

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.9 3.77-3.9 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33V22c4.78-.76 8.45-4.92 8.45-9.94Z" />
    </svg>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older WebViews can reject the async clipboard API; use the legacy fallback.
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(area);
      return copied;
    } catch {
      return false;
    }
  }
}

export function DeveloperSection() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const copyPhone = async () => {
    const ok = await copyText(DEVELOPER.phone);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast({ variant: 'success', title: t('developer.phoneCopied') });
    } else {
      toast({ variant: 'error', title: t('developer.copyFailed') });
    }
  };

  return (
    <footer className="border-t border-line bg-white/70" aria-label={t('developer.eyebrow')}>
      <div className="page-container py-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-900 text-white shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-600">
                {t('developer.eyebrow')}
              </p>
              <p className="mt-0.5 font-display text-sm font-bold text-ink">{DEVELOPER.name}</p>
              <p className="mt-0.5 text-[10px] leading-4 text-muted">{t('developer.role')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copyPhone()}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink transition hover:border-brand-200 hover:bg-brand-25"
              aria-label={t('developer.copyPhone')}
              title={t('developer.copyPhone')}
            >
              <Phone className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
              <span className="text-[10px] font-bold uppercase tracking-wide text-muted">
                {t('developer.phoneLabel')}
              </span>
              <span dir="ltr" className="tabular-nums">
                {DEVELOPER.phone}
              </span>
              {copied ? (
                <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-3 w-3 text-slate-400" aria-hidden="true" />
              )}
            </button>

            <a
              href={DEVELOPER.facebook}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => {
                event.preventDefault();
                void openExternalUrl(DEVELOPER.facebook);
              }}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink transition hover:border-brand-200 hover:bg-brand-25"
              aria-label={t('developer.facebookLabel')}
              title={t('developer.facebookLabel')}
            >
              <FacebookIcon className="h-3.5 w-3.5 text-[#1877F2]" />
              <span>Facebook</span>
              <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3 text-[10px] leading-5 text-muted">
          <p>{t('developer.rights', { year: new Date().getFullYear() })}</p>
          <p className="font-semibold text-brand-700">Exposé AI</p>
        </div>
      </div>
    </footer>
  );
}
