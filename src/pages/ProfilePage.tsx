import { useState, type FormEvent } from 'react';
import { AtSign, GraduationCap, Library, ShieldCheck, UserRound } from 'lucide-react';
import { RESEARCH_LANGUAGES, STUDY_LEVELS, type ResearchLanguage } from '@shared/academic';
import { useAuth } from '../contexts/AuthContext';
import { useProjects } from '../contexts/ProjectsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { profileFormSchema } from '../lib/validation';
import { projectWords, summarizeProject } from '../lib/projects/factory';
import { formatDate, formatNumber } from '../lib/utils';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Field';
import { Badge } from '../components/ui/Badge';

export function ProfilePage() {
  const { user, isDemo, updateProfile } = useAuth();
  const { projects } = useProjects();
  const { t, locale, setLanguage } = useLanguage();
  const { toast } = useToast();
  const [form, setForm] = useState(() => ({
    fullName: user?.fullName ?? '',
    university: user?.university ?? '',
    major: user?.major ?? '',
    level: user?.level ?? 'licence3',
    preferredLanguage: (user?.preferredLanguage ?? 'ar') as ResearchLanguage,
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const summaries = projects.map(summarizeProject);
  const totalWords = projects.reduce((total, project) => total + projectWords(project), 0);
  const totalReferences = summaries.reduce((total, project) => total + project.references, 0);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const result = profileFormSchema.safeParse(form);
    if (!result.success) {
      setErrors({ fullName: t('profile.nameError') });
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await updateProfile(result.data);
      setLanguage(result.data.preferredLanguage);
      toast({ variant: 'success', title: t('profile.saved') });
      if (result.data.preferredLanguage !== user?.preferredLanguage) {
        toast({ variant: 'info', title: t('profile.languageSaved') });
      }
    } catch {
      toast({ variant: 'error', title: t('profile.saveError') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container py-7 sm:py-9">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-600">{t('nav.profile')}</p>
        <h1 className="page-title mt-1">{t('profile.title')}</h1>
        <p className="page-subtitle">{t('profile.subtitle')}</p>
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-brand-700 to-brand-950 px-5 py-7 text-center text-white">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/15 font-display text-xl font-extrabold ring-2 ring-white/20">
                {(user?.fullName ?? 'EX').slice(0, 2).toUpperCase()}
              </span>
              <h2 className="mt-3 font-display text-base font-bold">{user?.fullName}</h2>
              <p className="mt-1 text-[11px] text-brand-100/80" dir="ltr">{user?.email}</p>
              <Badge variant={isDemo ? 'amber' : 'green'} className="mt-3 bg-white/15 text-white ring-white/20">
                {isDemo ? t('profile.demoAccount') : t('profile.supabaseAccount')}
              </Badge>
            </div>
            <div className="space-y-2.5 p-4 text-xs">
              <p className="flex items-center gap-2 text-muted">
                <AtSign className="h-4 w-4 text-brand-500" aria-hidden="true" />
                {t('profile.memberSince', { date: formatDate(user?.createdAt ?? new Date().toISOString(), locale) })}
              </p>
              <p className="flex items-center gap-2 text-muted">
                <UserRound className="h-4 w-4 text-brand-500" aria-hidden="true" />
                {t('profile.accountType')}: {isDemo ? t('profile.demoAccount') : 'Supabase'}
              </p>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-sm font-bold text-ink">{t('profile.statsTitle')}</h2>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                { label: t('profile.projects'), value: summaries.length, icon: UserRound },
                { label: t('profile.words'), value: totalWords, icon: GraduationCap },
                { label: t('profile.references'), value: totalReferences, icon: Library },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-slate-50 px-2 py-3">
                  <stat.icon className="mx-auto h-4 w-4 text-brand-500" aria-hidden="true" />
                  <p className="mt-1.5 font-display text-base font-extrabold text-ink">{formatNumber(stat.value, locale)}</p>
                  <p className="truncate text-[9px] text-muted">{stat.label}</p>
                </div>
              ))}
            </div>
          </Card>

          {isDemo ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[11px] leading-5 text-amber-900">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              {t('profile.demoNotice')}
            </div>
          ) : null}
        </div>

        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-ink">{t('profile.personalInfo')}</h2>
          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('profile.fullName')} htmlFor="profile-name" error={errors.fullName}>
                <Input id="profile-name" value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} placeholder={t('profile.namePlaceholder')} />
              </Field>
              <Field label={t('profile.email')} htmlFor="profile-email" hint={t('profile.emailReadonly')}>
                <Input id="profile-email" value={user?.email ?? ''} readOnly dir="ltr" className="bg-slate-50 text-start" />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('profile.university')} htmlFor="profile-university">
                <Input id="profile-university" value={form.university} onChange={(event) => setForm({ ...form, university: event.target.value })} placeholder={t('profile.universityPlaceholder')} />
              </Field>
              <Field label={t('profile.major')} htmlFor="profile-major">
                <Input id="profile-major" value={form.major} onChange={(event) => setForm({ ...form, major: event.target.value })} placeholder={t('profile.majorPlaceholder')} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('profile.level')} htmlFor="profile-level">
                <Select id="profile-level" value={form.level} onChange={(event) => setForm({ ...form, level: event.target.value as typeof form.level })}>
                  {STUDY_LEVELS.map((level) => (
                    <option key={level} value={level}>{t(`levels.${level}`)}</option>
                  ))}
                </Select>
              </Field>
              <Field label={t('profile.language')} htmlFor="profile-language" hint={t('profile.langHint')}>
                <Select id="profile-language" value={form.preferredLanguage} onChange={(event) => setForm({ ...form, preferredLanguage: event.target.value as ResearchLanguage })}>
                  {RESEARCH_LANGUAGES.map((code) => (
                    <option key={code} value={code}>{t(`languages.${code}`)}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="flex justify-end border-t border-line pt-4">
              <Button type="submit" loading={saving}>
                {t('profile.save')}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
