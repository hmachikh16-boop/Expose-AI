import { Globe2 } from 'lucide-react';
import type { ResearchLanguage } from '@shared/academic';
import { useLanguage } from '../../i18n/LanguageContext';
import { cn } from '../../lib/utils';

const languages: ResearchLanguage[] = ['ar', 'fr', 'en'];

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage, t } = useLanguage();

  if (compact) {
    return (
      <div className="inline-flex items-center gap-0.5 rounded-xl border border-line bg-white p-0.5" role="group" aria-label={t('common.language')}>
        {languages.map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            className={cn(
              'rounded-lg px-2 py-1 text-[11px] font-bold uppercase transition',
              language === code ? 'bg-brand-600 text-white' : 'text-muted hover:bg-brand-50 hover:text-brand-700',
            )}
            aria-pressed={language === code}
          >
            {code}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="relative">
      <Globe2 className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-muted" aria-hidden="true" />
      <select
        value={language}
        onChange={(event) => setLanguage(event.target.value as ResearchLanguage)}
        className="w-full cursor-pointer appearance-none rounded-xl border border-line bg-white py-2 ps-9 pe-3 text-xs font-semibold text-ink shadow-sm transition hover:border-brand-200 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
        aria-label={t('common.language')}
      >
        {languages.map((code) => (
          <option key={code} value={code}>
            {t(`languages.${code}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
