import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Info,
  Landmark,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ResearchLanguage } from '@shared/academic';
import { useStandards } from '../features/standards/StandardsContext';
import { extractRuleCandidates, readGuideText } from '../features/standards/extract';
import { resolveStandards } from '../features/standards/apply';
import { checkResearch } from '../features/standards/checker';
import { findSelection, selectionLabel } from '../features/standards/catalog';
import type {
  CheckFinding,
  ExtractedRuleCandidate,
  StandardCategory,
  StandardsProfile,
} from '../features/standards/types';
import { localized } from '../features/standards/types';
import { useProjects } from '../contexts/ProjectsContext';
import { useLanguage, type TranslationKey } from '../i18n/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { downloadBlob, formatDate } from '../lib/utils';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Field';
import { Badge } from '../components/ui/Badge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FullPageLoader } from '../components/ui/Spinner';
import { cn } from '../lib/utils';

const categories: StandardCategory[] = ['cover', 'chapters', 'margins', 'typography', 'references', 'index'];

function severityStyle(severity: CheckFinding['severity']) {
  if (severity === 'error') return { variant: 'rose' as const, icon: X };
  if (severity === 'warning') return { variant: 'amber' as const, icon: AlertTriangle };
  return { variant: 'blue' as const, icon: Info };
}

export function StandardsPage() {
  const { catalog, catalogLoading, catalogError, reloadCatalog, profile, updateSelection, addCandidates, toggleRuleConfirmation, removeRule, addUserRule, importProfile, exportProfile, resetProfile } = useStandards();
  const { projects } = useProjects();
  const { t, language, locale } = useLanguage();
  const { toast } = useToast();
  const guideInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [candidates, setCandidates] = useState<ExtractedRuleCandidate[]>([]);
  const [guideName, setGuideName] = useState('');
  const [guideChars, setGuideChars] = useState(0);
  const [reading, setReading] = useState(false);
  const [guideError, setGuideError] = useState('');
  const [category, setCategory] = useState<StandardCategory>('cover');
  const [manualValue, setManualValue] = useState('');
  const [manualCategory, setManualCategory] = useState<StandardCategory>('cover');
  const [checkerProjectId, setCheckerProjectId] = useState('');
  const [findings, setFindings] = useState<CheckFinding[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const applied = useMemo(() => resolveStandards(profile, catalog, language), [profile, catalog, language]);
  const { university, faculty, department } = findSelection(catalog, profile.selection);
  const selectedProject = projects.find((project) => project.id === checkerProjectId) ?? projects[0];
  const generalRules = applied.rules.filter((rule) => rule.sourceLabel === 'general');
  const customRules = applied.rules.filter((rule) => rule.sourceLabel !== 'general');
  const selectedCandidates = candidates.filter((candidate) => candidate.selected).length;

  if (catalogLoading) return <FullPageLoader label={t('standards.catalogLoading')} />;

  const handleGuide = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setReading(true);
    setGuideError('');
    setCandidates([]);
    try {
      const text = await readGuideText(file);
      const extracted = extractRuleCandidates(text);
      setGuideName(file.name);
      setGuideChars(text.length);
      setCandidates(extracted);
      if (extracted.length === 0) {
        toast({ variant: 'info', title: t('standards.guideNoRules') });
      }
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      setGuideError(
        code === 'guide_too_large'
          ? t('standards.guideTooLarge')
          : code === 'unsupported_format' || code === 'legacy_doc_unsupported'
            ? t('standards.guideUnsupported')
            : t('standards.guideReadError'),
      );
    } finally {
      setReading(false);
      if (guideInputRef.current) guideInputRef.current.value = '';
    }
  };

  const confirmCandidates = () => {
    if (selectedCandidates === 0) {
      toast({ variant: 'warning', title: t('standards.ruleUnconfirmed') });
      return;
    }
    addCandidates(
      candidates.filter((candidate) => candidate.selected),
      guideName,
      guideChars,
    );
    setCandidates([]);
    toast({ variant: 'success', title: t('standards.guideConfirm') });
  };

  const runCheck = () => {
    if (!selectedProject) {
      toast({ variant: 'warning', title: t('standards.selectProject') });
      return;
    }
    setChecking(true);
    window.setTimeout(() => {
      setFindings(checkResearch(selectedProject, applied, profile));
      setChecking(false);
    }, 250);
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const imported = importProfile(raw);
      toast({
        variant: imported ? 'success' : 'error',
        title: imported ? t('standards.importSuccess') : t('standards.importError'),
      });
    } catch {
      toast({ variant: 'error', title: t('standards.importError') });
    } finally {
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const renderSelect = (
    id: string,
    label: string,
    value: string,
    options: Array<{ id: string; label: string }>,
    onChange: (value: string) => void,
  ) => (
    <Field label={label} htmlFor={id}>
      <Select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{t('common.select')}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>{option.label}</option>
        ))}
        <option value="__custom__">{t('standards.custom')}</option>
      </Select>
    </Field>
  );

  const customInput = (key: keyof Pick<StandardsProfile['selection'], 'customUniversity' | 'customFaculty' | 'customDepartment' | 'customMajor'>, value: string | undefined) => (
    <Field label={t('standards.customName')} htmlFor={`custom-${key}`}>
      <Input
        id={`custom-${key}`}
        value={value ?? ''}
        onChange={(event) => updateSelection({ [key]: event.target.value } as Partial<StandardsProfile['selection']>)}
        placeholder={t('standards.customName')}
      />
    </Field>
  );

  const sourceBadge = (rule: { sourceLabel: string }) => {
    if (rule.sourceLabel === 'institution') return <Badge variant="brand">{t('standards.sourceInstitution')}</Badge>;
    if (rule.sourceLabel === 'user') return <Badge variant="slate">{t('standards.sourceUser')}</Badge>;
    return <Badge variant="amber">{t('standards.sourceGeneral')}</Badge>;
  };

  const appliedSource = applied.hasInstitutionRules
    ? t('standards.sourceInstitution')
    : t('standards.sourceGeneral');

  return (
    <div className="page-container py-7 sm:py-9">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-600">Algerian Academic Standards</p>
          <h1 className="page-title mt-1">{t('standards.title')}</h1>
          <p className="page-subtitle">{t('standards.subtitle')}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void reloadCatalog()}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {t('common.refresh')}
        </Button>
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        <div className="text-xs leading-6 text-amber-950">
          <p className="font-bold">{t('standards.disclaimerTitle')}</p>
          <p className="mt-1 text-amber-900/80">{t('standards.disclaimerBody')}</p>
        </div>
      </div>

      {catalogError ? (
        <Card className="mt-4 border-rose-100 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          {t('standards.catalogError')} <span dir="ltr">{catalogError}</span>
        </Card>
      ) : null}

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Landmark className="h-5 w-5 text-brand-600" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-ink">{t('standards.institutionTitle')}</h2>
            </div>
            <p className="mt-1 text-xs leading-6 text-muted">{t('standards.institutionBody')}</p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {renderSelect(
                'std-university',
                t('standards.university'),
                profile.selection.universityId,
                catalog.universities.map((item) => ({ id: item.id, label: localized(item.names, language) })),
                (value) =>
                  updateSelection({
                    universityId: value,
                    facultyId: '',
                    departmentId: '',
                    majorId: '',
                    customFaculty: '',
                    customDepartment: '',
                    customMajor: '',
                    ...(value === '__custom__' ? {} : { customUniversity: '' }),
                  }),
              )}
              {profile.selection.universityId === '__custom__' ? customInput('customUniversity', profile.selection.customUniversity) : null}

              {renderSelect(
                'std-faculty',
                t('standards.faculty'),
                profile.selection.facultyId,
                (university?.faculties ?? []).map((item) => ({ id: item.id, label: localized(item.names, language) })),
                (value) =>
                  updateSelection({
                    facultyId: value,
                    departmentId: '',
                    majorId: '',
                    customDepartment: '',
                    customMajor: '',
                    ...(value === '__custom__' ? {} : { customFaculty: '' }),
                  }),
              )}
              {profile.selection.facultyId === '__custom__' ? customInput('customFaculty', profile.selection.customFaculty) : null}

              {renderSelect(
                'std-department',
                t('standards.department'),
                profile.selection.departmentId,
                (faculty?.departments ?? []).map((item) => ({ id: item.id, label: localized(item.names, language) })),
                (value) =>
                  updateSelection({
                    departmentId: value,
                    majorId: '',
                    customMajor: '',
                    ...(value === '__custom__' ? {} : { customDepartment: '' }),
                  }),
              )}
              {profile.selection.departmentId === '__custom__' ? customInput('customDepartment', profile.selection.customDepartment) : null}

              {renderSelect(
                'std-major',
                t('standards.major'),
                profile.selection.majorId,
                (department?.majors ?? []).map((item) => ({ id: item.id, label: localized(item.names, language) })),
                (value) =>
                  updateSelection({
                    majorId: value,
                    ...(value === '__custom__' ? {} : { customMajor: '' }),
                  }),
              )}
              {profile.selection.majorId === '__custom__' ? customInput('customMajor', profile.selection.customMajor) : null}
            </div>

            <div className="mt-4 rounded-xl border border-line bg-slate-50/60 px-3.5 py-3 text-xs">
              <span className="font-bold text-muted">{t('standards.selectionLabel')}:</span>{' '}
              <span className="font-semibold text-ink">
                {selectionLabel(catalog, profile.selection, language) || t('standards.noSelection')}
              </span>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold text-ink">{t('standards.guideTitle')}</h2>
                </div>
                <p className="mt-1 text-xs leading-6 text-muted">{t('standards.guideBody')}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => guideInputRef.current?.click()} loading={reading} disabled={reading}>
                <Upload className="h-4 w-4" aria-hidden="true" />
                {t('standards.guideUpload')}
              </Button>
            </div>

            <p className="mt-3 text-[10px] text-slate-400">{t('standards.guideTypes')}</p>

            {profile.guide ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span dir="ltr">{profile.guide.fileName}</span>
                <span className="text-emerald-700/70">
                  {t('standards.guideUploadedAt', { date: formatDate(profile.guide.uploadedAt, locale, true) })}
                </span>
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-dashed border-line bg-slate-50/60 px-3.5 py-3 text-xs text-muted">
                {t('standards.noGuideYet')}
              </div>
            )}

            {guideError ? (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {guideError}
              </div>
            ) : null}

            {candidates.length > 0 ? (
              <div className="mt-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-ink">{t('standards.guideEvidence')}</p>
                  <Button size="sm" onClick={confirmCandidates} disabled={selectedCandidates === 0}>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    {t('standards.guideConfirm')} ({selectedCandidates})
                  </Button>
                </div>
                {candidates.map((candidate) => (
                  <label
                    key={candidate.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition',
                      candidate.selected ? 'border-brand-300 bg-brand-25' : 'border-line bg-white hover:border-brand-200',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={candidate.selected}
                      onChange={() =>
                        setCandidates((current) =>
                          current.map((item) => (item.id === candidate.id ? { ...item, selected: !item.selected } : item)),
                        )
                      }
                      className="mt-1 h-4 w-4 accent-brand-600"
                    />
                    <span className="min-w-0 flex-1">
                      <Badge variant="slate">{t(`standards.category.${candidate.category}` as TranslationKey)}</Badge>
                      <span className="mt-1.5 block text-xs leading-5 text-ink" dir="auto">{candidate.value}</span>
                    </span>
                  </label>
                ))}
              </div>
            ) : null}

            <input ref={guideInputRef} type="file" accept=".pdf,.docx,application/pdf" className="hidden" onChange={(event) => void handleGuide(event)} aria-label={t('standards.guideUpload')} />
          </Card>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-slate-50/60 px-4 py-3">
              <h2 className="font-display text-base font-bold text-ink">{t('standards.rulesTitle')}</h2>
              <div className="flex flex-wrap gap-1.5">
                <Button variant="ghost" size="iconSm" onClick={() => importInputRef.current?.click()} aria-label={t('standards.importProfile')} title={t('standards.importProfile')}>
                  <Upload className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="iconSm"
                  onClick={() => {
                    void (async () => {
                      await downloadBlob(new Blob([exportProfile()], { type: 'application/json' }), 'expose-standards.json');
                      toast({ variant: 'success', title: t('standards.exportProfile') });
                    })();
                  }}
                  aria-label={t('standards.exportProfile')}
                  title={t('standards.exportProfile')}
                >
                  <Download className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="iconSm" className="text-rose-600 hover:bg-rose-50" onClick={() => setResetOpen(true)} aria-label={t('standards.reset')} title={t('standards.reset')}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <input ref={importInputRef} type="file" accept=".json,application/json" className="hidden" onChange={(event) => void handleImport(event)} aria-label={t('standards.importProfile')} />
            </div>

            <div className="p-4 sm:p-5">
              <p className="text-xs leading-6 text-muted">{t('standards.rulesBody')}</p>

              <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
                {categories.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    className={cn(
                      'shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition',
                      category === item ? 'bg-brand-600 text-white' : 'bg-slate-100 text-muted hover:bg-brand-50 hover:text-brand-700',
                    )}
                  >
                    {t(`standards.category.${item}` as TranslationKey)}
                  </button>
                ))}
              </div>

              <div className="mt-4 space-y-2">
                {[
                  ...generalRules.filter((rule) => rule.category === category),
                  ...customRules.filter((rule) => rule.category === category),
                ].map((rule) => (
                  <div key={rule.id} className="rounded-xl border border-line bg-white p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="text-xs font-bold text-ink">{rule.effectiveValue}</span>
                      {sourceBadge(rule)}
                    </div>
                    {rule.sourceLabel === 'general' && rule.note ? (
                      <p className="mt-1.5 text-[10px] leading-5 text-amber-800/80">
                        {localized(rule.note, language)}
                      </p>
                    ) : null}
                    {rule.origin !== 'general' ? (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
                        <Badge variant={rule.confirmedByStudent ? 'green' : 'amber'}>
                          {rule.confirmedByStudent ? t('standards.ruleConfirmed') : t('standards.ruleUnconfirmed')}
                        </Badge>
                        {rule.evidence ? (
                          <span className="min-w-0 flex-1 truncate text-[10px] text-muted" dir="auto" title={rule.evidence}>
                            {rule.evidence}
                          </span>
                        ) : null}
                        <Button variant="ghost" size="sm" onClick={() => toggleRuleConfirmation(rule.id)}>
                          {rule.confirmedByStudent ? t('standards.unconfirmRule') : t('standards.confirmRule')}
                        </Button>
                        <Button variant="ghost" size="iconSm" className="text-rose-600 hover:bg-rose-50" onClick={() => removeRule(rule.id)} aria-label={t('standards.removeRule')}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-xl border border-line bg-slate-50/60 p-3.5">
                <p className="text-xs font-bold text-ink">{t('standards.addRuleTitle')}</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:items-end">
                  <Field label={t('standards.category')} htmlFor="manual-category">
                    <Select id="manual-category" value={manualCategory} onChange={(event) => setManualCategory(event.target.value as StandardCategory)}>
                      {categories.map((item) => (
                        <option key={item} value={item}>{t(`standards.category.${item}` as TranslationKey)}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t('standards.value')} htmlFor="manual-value">
                    <Input id="manual-value" value={manualValue} onChange={(event) => setManualValue(event.target.value)} placeholder={t('standards.value')} />
                  </Field>
                  <Button
                    onClick={() => {
                      addUserRule(manualCategory, manualValue);
                      setManualValue('');
                    }}
                    disabled={!manualValue.trim()}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {t('standards.addRule')}
                  </Button>
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Search className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold text-ink">{t('standards.checkerTitle')}</h2>
                </div>
                <p className="mt-1 text-xs leading-6 text-muted">{t('standards.checkerBody')}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Field label={t('standards.selectProject')} htmlFor="checker-project" className="flex-1">
                <Select id="checker-project" value={selectedProject?.id ?? ''} onChange={(event) => setCheckerProjectId(event.target.value)}>
                  {projects.length === 0 ? <option value="">{t('standards.selectProject')}</option> : null}
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>{project.title}</option>
                  ))}
                </Select>
              </Field>
              <div className="flex items-end">
                <Button onClick={runCheck} loading={checking} disabled={!selectedProject}>
                  {checking ? t('standards.checking') : t('standards.runCheck')}
                </Button>
              </div>
            </div>

            {findings ? (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-bold text-ink">{t('standards.findingsCount', { count: findings.length })}</p>
                {findings.length === 0 ? (
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-3 text-xs font-semibold text-emerald-800">
                    {t('standards.noFindings')}
                  </div>
                ) : (
                  findings.map((finding) => {
                    const style = severityStyle(finding.severity);
                    const Icon = style.icon;
                    return (
                      <div key={finding.id} className="rounded-xl border border-line bg-white p-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                            <p className="text-xs leading-6 text-ink">{t(finding.messageKey as TranslationKey, finding.params)}</p>
                          </div>
                          <Badge variant={style.variant}>{t(`standards.severity.${finding.severity}` as TranslationKey)}</Badge>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                          <p className="text-[11px] leading-5 text-muted">
                            <span className="font-bold text-ink">{t('standards.fix')}:</span> {t(finding.fixKey as TranslationKey)}
                          </p>
                          {finding.tab ? (
                            <Link
                              to={finding.tab === 'standards' ? '/standards' : `/projects/${selectedProject?.id ?? ''}?tab=${finding.tab}`}
                              className="text-[11px] font-bold text-brand-700 hover:underline"
                            >
                              {t('standards.linkToFix')}
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : null}
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold text-ink">{t('standards.appliedTitle')}</h2>
            </div>
            <p className="mt-1.5 text-[11px] leading-5 text-muted">{t('standards.appliedBody')}</p>
            <div className="mt-3 space-y-2 text-[11px]">
              {[
                { label: t('standards.appliedMargins'), value: applied.marginsCm ? `${applied.marginsCm} cm` : '' },
                { label: t('standards.appliedFont'), value: applied.fontSizePt ? `${applied.fontSizePt} pt` : '' },
                { label: t('standards.appliedSpacing'), value: applied.lineSpacing ? String(applied.lineSpacing) : '' },
                { label: t('standards.appliedIndex'), value: applied.includeIndex ? t('common.yes') : t('common.no') },
                { label: t('standards.appliedCitation'), value: applied.citationStyleLabel ?? '' },
              ].filter((row) => row.value).map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2">
                  <span className="text-muted">{row.label}</span>
                  <span className="font-bold text-ink" dir="auto">{row.value}</span>
                </div>
              ))}
              {!applied.marginsCm && !applied.fontSizePt && !applied.lineSpacing && !applied.includeIndex && !applied.citationStyleLabel ? (
                <p className="rounded-lg bg-slate-50 px-2.5 py-2 text-muted">{t('standards.appliedNone')}</p>
              ) : null}
            </div>
            <p className="mt-3 text-[10px] font-semibold text-brand-700">
              {t('standards.appliedFrom', { source: appliedSource })}
            </p>
            <p className="mt-2 text-[10px] leading-5 text-muted">{t('standards.officialNote')}</p>
          </Card>

          <Card className="border-brand-100 bg-brand-25/60 p-5">
            <p className="text-xs font-bold text-ink">{ localized(catalog.notice, language as ResearchLanguage) || t('standards.disclaimerBody') }</p>
          </Card>
        </aside>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title={t('standards.reset')}
        body={t('standards.rulesBody')}
        confirmLabel={t('common.reset')}
        onConfirm={() => {
          resetProfile();
          setCandidates([]);
          setFindings(null);
          setResetOpen(false);
          toast({ variant: 'success', title: t('common.success') });
        }}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
