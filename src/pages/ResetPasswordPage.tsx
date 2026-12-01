import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, KeyRound, Mail, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { AuthShell } from '../components/auth/AuthShell';
import { DemoAccess } from '../components/auth/DemoAccess';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function detectRecovery(): boolean {
  if (typeof window === 'undefined') return false;
  const search = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  return (
    hash.get('type') === 'recovery' ||
    search.get('type') === 'recovery' ||
    hash.has('access_token') ||
    search.has('code')
  );
}

export function ResetPasswordPage() {
  const { isSupabaseConfigured, resetPassword, updatePassword } = useAuth();
  const { t } = useLanguage();
  const recovery = useMemo(detectRecovery, []);
  const [mode, setMode] = useState<'request' | 'update' | 'done'>(recovery ? 'update' : 'request');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirm?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  const handleRequest = async (event: FormEvent) => {
    event.preventDefault();
    if (!emailPattern.test(email.trim())) {
      setErrors({ email: t('auth.emailInvalid') });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await resetPassword(email);
      setMode('done');
    } catch {
      setErrors({ form: t('auth.resetError') });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (password.length < 8) nextErrors.password = t('auth.passwordMin');
    if (confirm !== password) nextErrors.confirm = t('auth.passwordsMismatch');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setBusy(true);
    try {
      await updatePassword(password);
      setMode('done');
    } catch {
      setErrors({ form: t('auth.resetInvalid') });
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'update' ? t('auth.resetPageTitle') : t('auth.resetTitle');
  const subtitle =
    mode === 'update' ? t('auth.resetLinkHint') : mode === 'done' ? t('auth.resetSent') : t('auth.resetSubtitle');

  return (
    <AuthShell
      title={title}
      subtitle={subtitle}
      footer={
        <Link to="/login" className="font-bold text-brand-700 underline-offset-4 hover:underline">
          {t('auth.backToLogin')}
        </Link>
      }
    >
      {!isSupabaseConfigured ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-5 text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>{t('auth.supabaseMissingBody')}</span>
          </div>
          <DemoAccess />
        </div>
      ) : mode === 'done' ? (
        <div className="py-4 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-ink">
            {recovery ? t('auth.passwordUpdated') : t('auth.resetSent')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            {recovery ? t('auth.loginSubtitle') : t('auth.forgotSent')}
          </p>
          <Link
            to={recovery ? '/dashboard' : '/login'}
            className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl bg-brand-600 text-sm font-bold text-white transition hover:bg-brand-700"
          >
            {recovery ? t('nav.dashboard') : t('auth.backToLogin')}
          </Link>
        </div>
      ) : mode === 'update' ? (
        <form onSubmit={handleUpdate} className="space-y-4" noValidate>
          <div className="flex items-start gap-2.5 rounded-xl border border-brand-100 bg-brand-50 px-3.5 py-3 text-xs leading-5 text-brand-900">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
            <span>{t('auth.resetLinkHint')}</span>
          </div>

          <Field label={t('auth.newPassword')} htmlFor="reset-password" error={errors.password} required>
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t('auth.newPasswordPlaceholder')}
              aria-invalid={Boolean(errors.password)}
            />
          </Field>

          <Field label={t('auth.confirmPassword')} htmlFor="reset-confirm" error={errors.confirm} required>
            <Input
              id="reset-confirm"
              type="password"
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
            {busy ? t('common.loading') : t('auth.updatePassword')}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleRequest} className="space-y-4" noValidate>
          <Field label={t('auth.email')} htmlFor="reset-email" error={errors.email} required>
            <div className="relative">
              <Mail className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
              <Input
                id="reset-email"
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

          {errors.form ? (
            <p className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700" role="alert">
              {errors.form}
            </p>
          ) : null}

          <Button type="submit" size="lg" loading={busy} className="w-full">
            {busy ? t('common.loading') : t('auth.sendReset')}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
