import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  FileText,
  GraduationCap,
  Info,
  Mic2,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { RESEARCH_LANGUAGES, STUDY_LEVELS, type ResearchLanguage, type WorkType } from '@shared/academic';
import { useAuth } from '../contexts/AuthContext';
import { useProjects } from '../contexts/ProjectsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { projectInputSchema } from '../lib/validation';
import type { ProjectInput } from '../lib/projects/types';
import { Card } from '../components/ui/Card';
import { Button, buttonStyles } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Field';
import { cn } from '../lib/utils';

const workTypes: Array<{ value: WorkType; icon: typeof FileText }> = [
  { value: 'expose', icon: FileText },
  { value: 'research', icon: BookOpen },
  { value: 'thesis', icon: GraduationCap },
  { value: 'presentation', icon: Mic2 },
];

export function NewProjectPage() {
  const { user } = useAuth();
  const { addProject } = useProjects();
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [values, setValues] = useState<ProjectInput>({
    title: '',
    major: user?.major ?? '',
    level: user?.level ?? 'licence3',
    university: user?.university ?? '',
    language: user?.preferredLanguage ?? language,
    workType: 'research',
    chaptersCount: 4,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ProjectInput, string>>>({});
  const [busy, setBusy] = useState(false);

  const update = <K extends keyof ProjectInput>(key: K, value: ProjectInput[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const result = projectInputSchema.safeParse(values);
    if (!result.success) {
      const nextErrors: Partial<Record<keyof ProjectInput, string>> = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof ProjectInput | undefined;
        if (!field || nextErrors[field]) continue;
        const messages: Partial<Record<keyof ProjectInput, string>> = {
          title: t('newProject.validationTitle'),
          major: t('newProject.validationMajor'),
          university: t('newProject.validationUniversity'),
          chaptersCount: t('newProject.validationChapters'),
        };
        nextErrors[field] = messages[field] ?? t('newProject.error');
      }
      setErrors(nextErrors);
      return;
    }

    setBusy(true);
    try {
      const project = await addProject(result.data as ProjectInput);
      toast({ variant: 'success', title: t('common.success') });
      navigate(`/projects/${project.id}?tab=assistant`, { replace: true });
    } catch (error) {
      console.error('[newProject] create failed', error);
      setErrors({ title: undefined });
      toast({ variant: 'error', title: t('newProject.error'), description: error instanceof Error ? error.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-container py-7 sm:py-9">
      <Link to="/projects" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-brand-700">
        <ArrowRight className="h-4 w-4 rotate-180 rtl:rotate-0" aria-hidden="true" />
        {t('newProject.back')}
      </Link>

      <div className="mt-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-600">{t('nav.newProject')}</p>
        <h1 className="page-title mt-1">{t('newProject.title')}</h1>
        <p className="page-subtitle">{t('newProject.subtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 grid items-start gap-6 lg:grid-cols-[1.5fr_0.9fr]" noValidate>
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-2.5 border-b border-line pb-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <FileText className="h-4.5 w-4.5 h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-ink">{t('newProject.formTitle')}</h2>
                <p className="mt-0.5 text-[11px] leading-5 text-muted">{t('newProject.formSubtitle')}</p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <Field label={t('newProject.titleLabel')} htmlFor="project-title" error={errors.title} required>
                <Input
                  id="project-title"
                  value={values.title}
                  onChange={(event) => update('title', event.target.value)}
                  placeholder={t('newProject.titlePlaceholder')}
                  maxLength={200}
                  aria-invalid={Boolean(errors.title)}
                  autoFocus
                />
                <div className="mt-1 text-end text-[10px] text-slate-400">{values.title.length}/200</div>
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('newProject.majorLabel')} htmlFor="project-major" error={errors.major} required>
                  <Input
                    id="project-major"
                    value={values.major}
                    onChange={(event) => update('major', event.target.value)}
                    placeholder={t('newProject.majorPlaceholder')}
                    maxLength={300}
                    aria-invalid={Boolean(errors.major)}
                  />
                </Field>
                <Field label={t('newProject.universityLabel')} htmlFor="project-university" error={errors.university} required>
                  <Input
                    id="project-university"
                    value={values.university}
                    onChange={(event) => update('university', event.target.value)}
                    placeholder={t('newProject.universityPlaceholder')}
                    maxLength={300}
                    aria-invalid={Boolean(errors.university)}
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('newProject.levelLabel')} htmlFor="project-level">
                  <Select id="project-level" value={values.level} onChange={(event) => update('level', event.target.value as ProjectInput['level'])}>
                    {STUDY_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {t(`levels.${level}`)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t('newProject.languageLabel')} htmlFor="project-language" hint={t('newProject.languageHint')}>
                  <Select
                    id="project-language"
                    value={values.language}
                    onChange={(event) => update('language', event.target.value as ResearchLanguage)}
                  >
                    {RESEARCH_LANGUAGES.map((code) => (
                      <option key={code} value={code}>
                        {t(`languages.${code}`)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-base font-bold text-ink">{t('newProject.workTypeLabel')}</h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {workTypes.map((type) => {
                const selected = values.workType === type.value;
                return (
                  <label
                    key={type.value}
                    className={cn(
                      'relative flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition',
                      selected
                        ? 'border-brand-400 bg-brand-50/70 ring-4 ring-brand-500/10'
                        : 'border-line bg-white hover:border-brand-200 hover:bg-brand-25',
                    )}
                  >
                    <input
                      type="radio"
                      name="workType"
                      value={type.value}
                      checked={selected}
                      onChange={() => update('workType', type.value)}
                      className="sr-only"
                    />
                    <span
                      className={cn(
                        'grid h-9 w-9 shrink-0 place-items-center rounded-xl',
                        selected ? 'bg-brand-600 text-white' : 'bg-slate-100 text-muted',
                      )}
                    >
                      <type.icon className="h-4.5 w-4.5 h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-ink">{t(`newProject.workType.${type.value}`)}</span>
                      <span className="mt-0.5 block text-[11px] leading-5 text-muted">
                        {t(`newProject.workType.${type.value}Desc`)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'absolute end-3 top-3 h-3.5 w-3.5 rounded-full border-2 transition',
                        selected ? 'border-brand-600 bg-brand-600 ring-2 ring-white' : 'border-slate-300',
                      )}
                      aria-hidden="true"
                    />
                  </label>
                );
              })}
            </div>

            <div className="mt-5 border-t border-line pt-4">
              <Field
                label={t('newProject.chaptersLabel')}
                htmlFor="project-chapters"
                error={errors.chaptersCount}
                hint={t('newProject.chaptersHint')}
              >
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => update('chaptersCount', Math.max(1, values.chaptersCount - 1))}
                    disabled={values.chaptersCount <= 1}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-white text-muted transition hover:border-brand-200 hover:text-brand-700 disabled:opacity-40"
                    aria-label={t('common.previous')}
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <Input
                    id="project-chapters"
                    type="number"
                    min={1}
                    max={12}
                    value={values.chaptersCount}
                    onChange={(event) => update('chaptersCount', Number(event.target.value) || 1)}
                    className="w-20 text-center font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => update('chaptersCount', Math.min(12, values.chaptersCount + 1))}
                    disabled={values.chaptersCount >= 12}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-white text-muted transition hover:border-brand-200 hover:text-brand-700 disabled:opacity-40"
                    aria-label={t('common.next')}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <span className="text-xs font-semibold text-muted">
                    {t('newProject.chapterAutoNote', { count: values.chaptersCount })}
                  </span>
                </div>
              </Field>
            </div>
          </Card>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link to="/projects" className={buttonStyles('secondary', 'md')}>
              {t('common.cancel')}
            </Link>
            <Button type="submit" size="md" loading={busy} className="sm:min-w-56">
              {busy ? t('newProject.creating') : t('newProject.submit')}
              {!busy ? <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> : null}
            </Button>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-brand-700 to-brand-950 px-5 py-5 text-white">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-200">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {t('app.tagline')}
              </div>
              <p className="mt-2 line-clamp-3 font-display text-base font-bold leading-7">
                {values.title.trim() || t('newProject.titlePlaceholder')}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                <span className="rounded-full bg-white/15 px-2.5 py-1 font-semibold">{t(`newProject.workType.${values.workType}`)}</span>
                <span className="rounded-full bg-white/15 px-2.5 py-1 font-semibold">{t(`languages.${values.language}`)}</span>
                <span className="rounded-full bg-white/15 px-2.5 py-1 font-semibold">
                  {values.chaptersCount} {t('common.chapters')}
                </span>
              </div>
            </div>
            <div className="space-y-3 p-5">
              <div className="flex items-start gap-2 text-xs leading-6 text-muted">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
                <span>{t('newProject.chapterAutoNote', { count: values.chaptersCount })}</span>
              </div>
              <div className="flex items-start gap-2 text-xs leading-6 text-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{t('assistant.disclaimer')}</span>
              </div>
            </div>
          </Card>

          <Card className="bg-brand-50/50 p-5">
            <h2 className="font-display text-sm font-bold text-ink">{t('newProject.noteTitle')}</h2>
            <p className="mt-1.5 text-xs leading-6 text-muted">{t('newProject.noteBody')}</p>
          </Card>
        </aside>
      </form>
    </div>
  );
}
