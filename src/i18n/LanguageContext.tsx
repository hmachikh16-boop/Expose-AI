import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ResearchLanguage } from '@shared/academic';
import { ar, type TranslationKey } from './locales/ar';
import { fr } from './locales/fr';
import { en } from './locales/en';

export type TranslationVars = Record<string, string | number>;

const dictionaries: Record<ResearchLanguage, Record<TranslationKey, string>> = { ar, fr, en };

export type TranslateFn = (key: TranslationKey, vars?: TranslationVars) => string;

export function translate(
  language: ResearchLanguage,
  key: TranslationKey,
  vars?: TranslationVars,
): string {
  const template = dictionaries[language]?.[key] ?? ar[key] ?? key;
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    return value === undefined ? match : String(value);
  });
}

interface LanguageContextValue {
  language: ResearchLanguage;
  dir: 'rtl' | 'ltr';
  locale: string;
  t: TranslateFn;
  setLanguage: (language: ResearchLanguage) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const STORAGE_KEY = 'expose.language';

function initialLanguage(): ResearchLanguage {
  if (typeof window === 'undefined') return 'ar';
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'ar' || stored === 'fr' || stored === 'en') return stored;
  } catch {
    // private mode / storage disabled
  }
  return 'ar';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<ResearchLanguage>(initialLanguage);

  useEffect(() => {
    const dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // ignore storage failures
    }
  }, [language]);

  const setLanguage = useCallback((next: ResearchLanguage) => {
    setLanguageState(next);
  }, []);

  const t = useCallback<TranslateFn>(
    (key, vars) => translate(language, key, vars),
    [language],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      dir: language === 'ar' ? 'rtl' : 'ltr',
      locale: language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-FR' : 'en-US',
      t,
      setLanguage,
    }),
    [language, t, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider');
  return context;
}

export { dictionaries };
export type { TranslationKey };
