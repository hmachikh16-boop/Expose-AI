import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { clearCatalogCache, emptyCatalog, loadStandardsCatalog } from './catalog';
import type {
  ExtractedRuleCandidate,
  InstitutionSelection,
  StandardsCatalog,
  StandardsProfile,
  StandardCategory,
  StandardRule,
} from './types';

const PROFILE_KEY_PREFIX = 'expose.standards.profile.v1.';

function emptySelection(): InstitutionSelection {
  return { universityId: '', facultyId: '', departmentId: '', majorId: '' };
}

function emptyProfile(): StandardsProfile {
  return {
    schemaVersion: 1,
    selection: emptySelection(),
    rules: [],
    updatedAt: new Date().toISOString(),
  };
}

function readProfile(key: string): StandardsProfile {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return emptyProfile();
    const parsed = JSON.parse(raw) as Partial<StandardsProfile>;
    if (!parsed || typeof parsed !== 'object') return emptyProfile();
    return {
      schemaVersion: 1,
      selection: { ...emptySelection(), ...(parsed.selection ?? {}) },
      rules: Array.isArray(parsed.rules) ? (parsed.rules as StandardRule[]) : [],
      guide: parsed.guide,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return emptyProfile();
  }
}

function isValidProfile(value: unknown): value is StandardsProfile {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<StandardsProfile>;
  return candidate.schemaVersion === 1 && Boolean(candidate.selection) && Array.isArray(candidate.rules);
}

interface StandardsContextValue {
  catalog: StandardsCatalog;
  catalogLoading: boolean;
  catalogError: string | null;
  reloadCatalog: () => Promise<void>;
  profile: StandardsProfile;
  updateSelection: (patch: Partial<InstitutionSelection>) => void;
  resetSelection: () => void;
  addCandidates: (candidates: ExtractedRuleCandidate[], fileName: string, charCount: number) => void;
  toggleRuleConfirmation: (ruleId: string) => void;
  removeRule: (ruleId: string) => void;
  addUserRule: (category: StandardCategory, value: string) => void;
  importProfile: (raw: string) => boolean;
  exportProfile: () => string;
  resetProfile: () => void;
}

const StandardsContext = createContext<StandardsContextValue | null>(null);

export function StandardsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState<StandardsCatalog>(emptyCatalog);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [profile, setProfile] = useState<StandardsProfile>(emptyProfile);
  const loadedFor = useRef<string | null>(null);
  const skipPersist = useRef(true);

  const storageKey = `${PROFILE_KEY_PREFIX}${user?.id ?? 'anonymous'}`;

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      setCatalog(await loadStandardsCatalog());
    } catch (error) {
      setCatalog(emptyCatalog());
      setCatalogError(error instanceof Error ? error.message : 'catalog_load_failed');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (loadedFor.current === storageKey) return;
    loadedFor.current = storageKey;
    skipPersist.current = true;
    setProfile(readProfile(storageKey));
  }, [storageKey]);

  useEffect(() => {
    if (skipPersist.current) {
      skipPersist.current = false;
      return;
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(profile));
    } catch {
      // Storage may be unavailable; the profile then lasts for this session.
    }
  }, [profile, storageKey]);

  const mutate = useCallback((updater: (current: StandardsProfile) => StandardsProfile) => {
    setProfile((current) => ({ ...updater(current), updatedAt: new Date().toISOString() }));
  }, []);

  const updateSelection = useCallback(
    (patch: Partial<InstitutionSelection>) => {
      mutate((current) => ({ ...current, selection: { ...current.selection, ...patch } }));
    },
    [mutate],
  );

  const resetSelection = useCallback(() => {
    mutate((current) => ({ ...current, selection: emptySelection() }));
  }, [mutate]);

  const addCandidates = useCallback(
    (candidates: ExtractedRuleCandidate[], fileName: string, charCount: number) => {
      mutate((current) => ({
        ...current,
        guide: { fileName, charCount, uploadedAt: new Date().toISOString() },
        rules: [
          ...current.rules.filter((rule) => rule.origin === 'user'),
          ...candidates.map<StandardRule>((candidate) => ({
            id: candidate.id,
            category: candidate.category,
            value: candidate.value,
            origin: 'institution-guide',
            evidence: candidate.evidence,
            fileName,
            capturedAt: new Date().toISOString(),
            confirmedByStudent: candidate.selected,
            structured: candidate.structured,
          })),
        ],
      }));
    },
    [mutate],
  );

  const toggleRuleConfirmation = useCallback(
    (ruleId: string) => {
      mutate((current) => ({
        ...current,
        rules: current.rules.map((rule) =>
          rule.id === ruleId ? { ...rule, confirmedByStudent: !rule.confirmedByStudent } : rule,
        ),
      }));
    },
    [mutate],
  );

  const removeRule = useCallback(
    (ruleId: string) => {
      mutate((current) => ({ ...current, rules: current.rules.filter((rule) => rule.id !== ruleId) }));
    },
    [mutate],
  );

  const addUserRule = useCallback(
    (category: StandardCategory, value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      mutate((current) => ({
        ...current,
        rules: [
          ...current.rules,
          {
            id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            category,
            value: trimmed,
            origin: 'user',
            capturedAt: new Date().toISOString(),
            confirmedByStudent: true,
          },
        ],
      }));
    },
    [mutate],
  );

  const importProfile = useCallback(
    (raw: string) => {
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (!isValidProfile(parsed)) return false;
        mutate(() => ({
          schemaVersion: 1,
          selection: { ...emptySelection(), ...parsed.selection },
          rules: parsed.rules,
          guide: parsed.guide,
          updatedAt: new Date().toISOString(),
        }));
        return true;
      } catch {
        return false;
      }
    },
    [mutate],
  );

  const exportProfile = useCallback(() => JSON.stringify(profile, null, 2), [profile]);

  const resetProfile = useCallback(() => {
    mutate(() => emptyProfile());
  }, [mutate]);

  const reloadCatalog = useCallback(async () => {
    clearCatalogCache();
    await loadCatalog();
  }, [loadCatalog]);

  const value = useMemo<StandardsContextValue>(
    () => ({
      catalog,
      catalogLoading,
      catalogError,
      reloadCatalog,
      profile,
      updateSelection,
      resetSelection,
      addCandidates,
      toggleRuleConfirmation,
      removeRule,
      addUserRule,
      importProfile,
      exportProfile,
      resetProfile,
    }),
    [
      catalog,
      catalogLoading,
      catalogError,
      reloadCatalog,
      profile,
      updateSelection,
      resetSelection,
      addCandidates,
      toggleRuleConfirmation,
      removeRule,
      addUserRule,
      importProfile,
      exportProfile,
      resetProfile,
    ],
  );

  return <StandardsContext.Provider value={value}>{children}</StandardsContext.Provider>;
}

export function useStandards(): StandardsContextValue {
  const context = useContext(StandardsContext);
  if (!context) throw new Error('useStandards must be used inside StandardsProvider');
  return context;
}
