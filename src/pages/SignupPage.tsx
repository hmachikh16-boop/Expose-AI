import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Lock, Mail, UserRound } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { AuthError } from '../lib/auth/types';
import { AuthShell } from '../components/auth/AuthShell';
import { DemoAccess } from '../components/auth/DemoAccess';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function SignupPage() {
  const { user, loading, isSupabaseConfigured, signUp } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; confirm?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (!loading && user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (fullName.trim().length < 2) nextErrors.name = t('auth.nameMin');
    if (!emailPattern.test(email.trim())) nextErrors.email = t('auth.emailInvalid');
    if (password.length < 8) nextErrors.password = t('auth.passwordMin');
    if (confirm !== password) nextErrors.confirm = t('auth.passwordsMismatch');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      const result = await signUp({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        preferredLanguage: language,
      });
      if (result.needsEmailConfirmation) {
        setSent(true);
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (error) {
      setErrors({
        form:
          error instanceof AuthError && error.code === 'supabase_not_configured'
            ? t('auth.supabaseMissingBody')
            : t('auth.authError'),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.signupTitle')}
      subtitle={t('auth.signupSubtitle')}
      footer={
        <>
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-bold text-brand-700 underline-offset-4 hover:underline">
            {t('auth.signIn')}
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="py-4 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-ink">{t('auth.signupTitle')}</h2>
          <p className="mt-2 text-sm leading-6 text-muted">{t('auth.signupConfirm')}</p>
          <Link
            to="/login"
            className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand-600 text-sm font-bold text-white transition hover:bg-brand-700"
          >
            {t('auth.backToLogin')}
          </Link>
        </div>
      ) : (
        <>
          {!isSupabaseConfigured ? (
            <div className="mb-5 rounded-xl border border-line bg-slate-50 px-3.5 py-3 text-xs leading-5 text-muted">
              <p className="font-bold text-ink">{t('auth.supabaseMissingTitle')}</p>
              <p className="mt-1">{t('auth.supabaseMissingBody')}</p>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Field label={t('auth.fullName')} htmlFor="signup-name" error={errors.name} required>
              <div className="relative">
                <UserRound className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
                <Input
                  id="signup-name"
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder={t('auth.fullNamePlaceholder')}
                  className="ps-10"
                  aria-invalid={Boolean(errors.name)}
                />
              </div>
            </Field>

            <Field label={t('auth.email')} htmlFor="signup-email" error={errors.email} required>
              <div className="relative">
                <Mail className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
                <Input
                  id="signup-email"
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

            <Field label={t('auth.password')} htmlFor="signup-password" error={errors.password} required>
              <div className="relative">
                <Lock className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
                <Input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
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
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>

            <Field label={t('auth.confirmPassword')} htmlFor="signup-confirm" error={errors.confirm} required>
              <Input
                id="signup-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder={t('auth.confirmPlaceholder')}
                aria-invalid={Boolean(errors.confirm)}
              />
            </Field>

            {errors.form ? (
              <p className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700" role="alert">
                {errors.form}
              </p>
            ) : null}

            <Button type="submit" size="lg" loading={busy} className="w-full">
              {busy ? t('common.loading') : t('auth.signUp')}
            </Button>
          </form>

          <DemoAccess />
        </>
      )}
    </AuthShell>
  );
}
