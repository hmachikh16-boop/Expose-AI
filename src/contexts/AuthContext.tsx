import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { ResearchLanguage, StudyLevel } from '@shared/academic';
import { isSupabaseConfigured } from '../lib/env';
import { supabase } from '../lib/supabase';
import { AuthError, type AppUser, type ProfileUpdate, type SignUpResult } from '../lib/auth/types';

const DEMO_USER_KEY = 'expose.demo.user';

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  isDemo: boolean;
  isSupabaseConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: {
    email: string;
    password: string;
    fullName: string;
    preferredLanguage: ResearchLanguage;
  }) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  updateProfile: (update: ProfileUpdate) => Promise<void>;
  enterDemo: (fullName?: string) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const demoDefaultName = 'طالب تجريبي';

function readDemoUser(): AppUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DEMO_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppUser>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      id: 'demo-local-user',
      email: 'demo@expose.local',
      fullName: typeof parsed.fullName === 'string' && parsed.fullName.trim() ? parsed.fullName : demoDefaultName,
      university: typeof parsed.university === 'string' ? parsed.university : '',
      major: typeof parsed.major === 'string' ? parsed.major : '',
      level: (parsed.level as StudyLevel) || 'licence3',
      preferredLanguage:
        parsed.preferredLanguage === 'fr' || parsed.preferredLanguage === 'en' ? parsed.preferredLanguage : 'ar',
      isDemo: true,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writeDemoUser(user: AppUser | null): void {
  try {
    if (user) window.localStorage.setItem(DEMO_USER_KEY, JSON.stringify(user));
    else window.localStorage.removeItem(DEMO_USER_KEY);
  } catch {
    // Storage might be unavailable; the session then only lasts for this page.
  }
}

function userFromSupabase(user: User, profile?: Record<string, unknown> | null): AppUser {
  const metadata = user.user_metadata as Record<string, unknown>;
  const preferred =
    profile?.preferred_language ?? metadata.preferred_language;
  const level = profile?.level ?? metadata.level;
  return {
    id: user.id,
    email: user.email ?? '',
    fullName:
      (typeof profile?.full_name === 'string' && profile.full_name) ||
      (typeof metadata.full_name === 'string' && metadata.full_name) ||
      (user.email ?? '').split('@')[0],
    university: typeof profile?.university === 'string' ? profile.university : '',
    major: typeof profile?.major === 'string' ? profile.major : '',
    level: (typeof level === 'string' ? level : 'licence3') as StudyLevel,
    preferredLanguage: preferred === 'fr' || preferred === 'en' ? preferred : 'ar',
    isDemo: false,
    createdAt: user.created_at ?? new Date().toISOString(),
  };
}

async function loadSupabaseProfile(user: User): Promise<AppUser> {
  if (!supabase) return userFromSupabase(user);
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name, university, major, level, preferred_language')
    .eq('id', user.id)
    .maybeSingle();
  if (error) {
    // Profiles may be missing if the SQL trigger was not installed; metadata
    // still provides a usable account without hiding the underlying issue.
    console.warn('[auth] profile fetch failed:', error.message);
    return userFromSupabase(user);
  }
  return userFromSupabase(user, data as Record<string, unknown> | null);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(() => (isSupabaseConfigured ? null : readDemoUser()));
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [isDemo, setIsDemo] = useState<boolean>(!isSupabaseConfigured);
  const loadedUserId = useRef<string | null>(null);

  const syncSupabaseSession = useCallback(async (session: Session | null) => {
    if (!session?.user) {
      loadedUserId.current = null;
      // Work without login: fall back to a local demo user (offline/local mode).
      const existing = readDemoUser();
      const demoUser: AppUser = existing ?? {
        id: 'demo-local-user',
        email: 'demo@expose.local',
        fullName: demoDefaultName,
        university: '',
        major: '',
        level: 'licence3',
        preferredLanguage: 'ar',
        isDemo: true,
        createdAt: new Date().toISOString(),
      };
      if (!existing) writeDemoUser(demoUser);
      setUser(demoUser);
      setIsDemo(true);
      setLoading(false);
      return;
    }
    if (loadedUserId.current === session.user.id) {
      setLoading(false);
      return;
    }
    loadedUserId.current = session.user.id;
    try {
      const profile = await loadSupabaseProfile(session.user);
      setUser(profile);
    } catch (error) {
      console.warn('[auth] session sync failed', error instanceof Error ? error.message : error);
      setUser(userFromSupabase(session.user));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      // In desktop/offline/no-Supabase mode, work without login: auto-create a local demo user.
      const existing = readDemoUser();
      const demoUser: AppUser = existing ?? {
        id: 'demo-local-user',
        email: 'demo@expose.local',
        fullName: demoDefaultName,
        university: '',
        major: '',
        level: 'licence3',
        preferredLanguage: 'ar',
        isDemo: true,
        createdAt: new Date().toISOString(),
      };
      if (!existing) writeDemoUser(demoUser);
      setUser(demoUser);
      setIsDemo(true);
      setLoading(false);
      return;
    }
    setIsDemo(false);
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        return syncSupabaseSession(data.session);
      })
      .catch(() => {
        if (!active) return;
        const existing = readDemoUser();
        const demoUser: AppUser = existing ?? {
          id: 'demo-local-user',
          email: 'demo@expose.local',
          fullName: demoDefaultName,
          university: '',
          major: '',
          level: 'licence3',
          preferredLanguage: 'ar',
          isDemo: true,
          createdAt: new Date().toISOString(),
        };
        if (!existing) writeDemoUser(demoUser);
        setUser(demoUser);
        setIsDemo(true);
        setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      void syncSupabaseSession(session);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [syncSupabaseSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) throw new AuthError('supabase_not_configured');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      if (/invalid login credentials/i.test(error.message)) {
        throw new AuthError('invalid_credentials', error.message);
      }
      throw new AuthError('unknown', error.message);
    }
  }, []);

  const signUp = useCallback<AuthContextValue['signUp']>(async (input) => {
    if (!supabase) throw new AuthError('supabase_not_configured');
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          full_name: input.fullName.trim(),
          preferred_language: input.preferredLanguage,
        },
      },
    });
    if (error) throw new AuthError('unknown', error.message);
    return { needsEmailConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
      setUser(null);
    } else {
      setUser(null);
      writeDemoUser(null);
      setIsDemo(true);
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) throw new AuthError('supabase_not_configured');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw new AuthError('unknown', error.message);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    if (!supabase) throw new AuthError('supabase_not_configured');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new AuthError('unknown', error.message);
  }, []);

  const updateProfile = useCallback(
    async (update: ProfileUpdate) => {
      if (!user) throw new Error('not_authenticated');
      const next: AppUser = {
        ...user,
        ...(update.fullName !== undefined ? { fullName: update.fullName } : {}),
        ...(update.university !== undefined ? { university: update.university } : {}),
        ...(update.major !== undefined ? { major: update.major } : {}),
        ...(update.level !== undefined ? { level: update.level } : {}),
        ...(update.preferredLanguage !== undefined
          ? { preferredLanguage: update.preferredLanguage }
          : {}),
      };
      if (isDemo || !supabase) {
        setUser(next);
        writeDemoUser(next);
        return;
      }
      const { error } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          full_name: next.fullName,
          university: next.university,
          major: next.major,
          level: next.level,
          preferred_language: next.preferredLanguage,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      );
      if (error) throw new Error(error.message);
      setUser(next);
    },
    [isDemo, user],
  );

  const refreshProfile = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      loadedUserId.current = null;
      const profile = await loadSupabaseProfile(data.user);
      setUser(profile);
    }
  }, []);

  const enterDemo = useCallback((fullName?: string) => {
    if (isSupabaseConfigured) return;
    const existing = readDemoUser();
    const demoUser: AppUser = existing ?? {
      id: 'demo-local-user',
      email: 'demo@expose.local',
      fullName: fullName?.trim() || demoDefaultName,
      university: '',
      major: '',
      level: 'licence3',
      preferredLanguage: 'ar',
      isDemo: true,
      createdAt: new Date().toISOString(),
    };
    if (fullName?.trim()) demoUser.fullName = fullName.trim();
    setUser({ ...demoUser, isDemo: true });
    writeDemoUser(demoUser);
    setLoading(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isDemo,
      isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      resetPassword,
      updatePassword,
      updateProfile,
      enterDemo,
      refreshProfile,
    }),
    [user, loading, isDemo, signIn, signUp, signOut, resetPassword, updatePassword, updateProfile, enterDemo, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
