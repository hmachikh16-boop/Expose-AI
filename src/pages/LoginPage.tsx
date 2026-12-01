import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { AuthError } from '../lib/auth/types';
import { AuthShell } from '../components/auth/AuthShell';
import { DemoAccess } from '../components/auth/DemoAccess';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function LoginPage() {
  const { user, loading, isSupabaseConfigured, signIn } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/dashboard';

  if (!loading && user) return <Navigate to={from} replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (!emailPattern.test(email.trim())) nextErrors.email = t('auth.emailInvalid');
    if (password.length < 8) nextErrors.password = t('auth.passwordMin');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      await signIn(email, password);
      navigate(from, { replace: true });
    } catch (error) {
      setErrors({
        form:
          error instanceof AuthError && error.code === 'invalid_credentials'
            ? t('auth.invalidCredentials')
            : t('auth.authError'),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.loginTitle')}
      subtitle={t('auth.loginSubtitle')}
      footer={
        <>
          {t('auth.noAccount')}{' '}
          <Link to="/signup" className="font-bold text-brand-700 underline-offset-4 hover:underline">
            {t('auth.createAccount')}
          </Link>
        </>
      }
    >
      {!isSupabaseConfigured ? (
        <div className="mb-5 rounded-xl border border-line bg-slate-50 px-3.5 py-3 text-xs leading-5 text-muted">
          <p className="font-bold text-ink">{t('auth.supabaseMissingTitle')}</p>
          <p className="mt-1">{t('auth.supabaseMissingBody')}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Field label={t('auth.email')} htmlFor="login-email" error={errors.email} required>
          <div className="relative">
            <Mail className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              dir="ltr"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t('auth.emailPlaceholder')}
              className="ps-10 text-start"
              aria-invalid={Boolean(errors.email)}
            />
          </div>
        </Field>

        <Field label={t('auth.password')} htmlFor="login-password" error={errors.password} required>
          <div className="relative">
            <Lock className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t('auth.passwordPlaceholder')}
              className="ps-10 pe-10"
              aria-invalid={Boolean(errors.password)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute inset-y-0 end-2 my-auto rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-ink"
              aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              title={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            {t('auth.secureNote')}
          </span>
          <Link to="/reset-password" className="shrink-0 text-xs font-bold text-brand-700 hover:underline">
            {t('auth.forgotPassword')}
          </Link>
        </div>

        {errors.form ? (
          <p className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700" role="alert">
            {errors.form}
          </p>
        ) : null}

        <Button type="submit" size="lg" loading={busy} className="w-full">
          {busy ? t('common.loading') : t('auth.signIn')}
        </Button>
      </form>

      <DemoAccess />
    </AuthShell>
  );
}
