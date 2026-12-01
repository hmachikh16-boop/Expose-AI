import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  CloudOff,
  Loader2,
  RotateCw,
  Settings2,
  Trash2,
} from 'lucide-react';
import { PROJECT_STATUSES, RESEARCH_LANGUAGES, STUDY_LEVELS, WORK_TYPES, type ProjectStatus } from '@shared/academic';
import { useProjects } from '../contexts/ProjectsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import type { Project } from '../lib/projects/types';
import { markProjectEdited } from '../lib/projects/factory';
import { clearProjectCache, readProjectCache, writeProjectCache } from '../lib/projects/repository';
import { useAuth } from '../contexts/AuthContext';
import { Button, buttonStyles } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Field, Input, Select } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { FullPageLoader } from '../components/ui/Spinner';
import { Badge } from '../components/ui/Badge';
import { StatusBadge, WorkTypeBadge } from '../components/projects/ProjectCard';
import { formatDate } from '../lib/utils';
import { AssistantPanel } from '../components/workspace/AssistantPanel';
import { DraftPanel } from '../components/workspace/DraftPanel';
import { EditorPanel } from '../components/workspace/EditorPanel';
import { ReferencesPanel } from '../components/workspace/ReferencesPanel';
import { PresentationPanel } from '../components/workspace/PresentationPanel';
import { ExportPanel } from '../components/workspace/ExportPanel';

const tabs = [
  { id: 'draft', label: 'workspace.tabDraft' },
  { id: 'assistant', label: 'workspace.tabAssistant' },
  { id: 'editor', label: 'workspace.tabEditor' },
  { id: 'references', label: 'workspace.tabReferences' },
  { id: 'presentation', label: 'workspace.tabPresentation' },
  { id: 'export', label: 'workspace.tabExport' },
] as const;

type TabId = (typeof tabs)[number]['id'];
type SaveState = 'idle' | 'saving' | 'saved' | 'error' | 'local';

export function WorkspacePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { loading: projectsLoading, getProject, saveProject, deleteProject } = useProjects();
  const { isDemo } = useAuth();
  const { t, locale } = useLanguage();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Project | null>(null);
  const [ready, setReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const skipInitialSave = useRef(true);
  const loadedId = useRef<string | null>(null);

  const requestedTab = searchParams.get('tab');
  const activeTab: TabId = tabs.some((tab) => tab.id === requestedTab) ? (requestedTab as TabId) : 'assistant';

  useEffect(() => {
    if (!projectId || projectsLoading || loadedId.current === projectId) return;
    loadedId.current = projectId;
    setReady(false);
    const source = getProject(projectId);
    if (source) {
      setDraft(structuredClone(source) as Project);
      setSaveState(isDemo ? 'local' : 'idle');
    } else {
      const cached = readProjectCache(projectId);
      if (cached) {
        setDraft(cached);
        setRestored(true);
        setSaveState('local');
      } else {
        setDraft(null);
      }
    }
    setReady(true);
  }, [projectId, projectsLoading, getProject, isDemo]);

  useEffect(() => {
    if (!draft || !ready) return;
    writeProjectCache(draft);
    if (skipInitialSave.current) {
      skipInitialSave.current = false;
      return;
    }
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      void saveProject(draft)
        .then(() => setSaveState(isDemo ? 'local' : 'saved'))
        .catch(() => setSaveState(isDemo ? 'local' : 'error'));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [draft, ready, saveProject, isDemo]);

  const updateProject = useCallback((updater: (project: Project) => Project) => {
    setDraft((current) => (current ? updater(current) : current));
  }, []);

  const updateEdited = useCallback(
    (updater: (project: Project) => Project) => {
      updateProject((current) => markProjectEdited(updater(current)));
    },
    [updateProject],
  );

  const retrySave = async () => {
    if (!draft) return;
    setSaveState('saving');
    try {
      await saveProject(draft);
      setSaveState('saved');
      toast({ variant: 'success', title: t('common.saved') });
    } catch {
      setSaveState('error');
      toast({ variant: 'error', title: t('workspace.saveError') });
    }
  };

  const saveSettings = async () => {
    if (!draft) return;
    setSettingsSaving(true);
    try {
      await saveProject({ ...draft, updatedAt: new Date().toISOString() });
      setSettingsOpen(false);
      toast({ variant: 'success', title: t('workspace.settingsSaved') });
    } catch {
      toast({ variant: 'error', title: t('workspace.saveError') });
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!draft) return;
    setDeleting(true);
    try {
      await deleteProject(draft.id);
      clearProjectCache(draft.id);
      setDeleteOpen(false);
      toast({ variant: 'success', title: t('projects.deleted') });
      navigate('/projects', { replace: true });
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    } finally {
      setDeleting(false);
    }
  };

  const setTab = (tab: TabId) => {
    setSearchParams(tab === 'assistant' ? {} : { tab }, { replace: true });
  };

  if ((projectsLoading && !ready) || (!ready && !draft)) {
    return <FullPageLoader label={t('workspace.loading')} />;
  }

  if (!draft) {
    return (
      <div className="page-container py-10">
        <EmptyState
          icon={CloudOff}
          title={t('workspace.notFoundTitle')}
          body={t('workspace.notFoundBody')}
          action={
            <Link to="/projects" className={buttonStyles('primary', 'md')}>
              {t('workspace.back')}
            </Link>
          }
        />
      </div>
    );
  }

  const saveIndicator = {
    idle: { icon: null, label: '', className: 'text-muted' },
    saving: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, label: t('common.saving'), className: 'text-brand-600' },
    saved: { icon: <CheckCircle2 className="h-3.5 w-3.5" />, label: t('common.saved'), className: 'text-emerald-600' },
    local: { icon: <CheckCircle2 className="h-3.5 w-3.5" />, label: t('workspace.savedLocally'), className: 'text-amber-700' },
    error: { icon: <CloudOff className="h-3.5 w-3.5" />, label: t('workspace.saveError'), className: 'text-rose-600' },
  }[saveState];

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col">
      <div className="border-b border-line bg-white">
        <div className="page-container py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted">
                <Link to="/projects" className="inline-flex items-center gap-1 transition hover:text-brand-700">
                  <ArrowRight className="h-3.5 w-3.5 rotate-180 rtl:rotate-0" aria-hidden="true" />
                  {t('workspace.back')}
                </Link>
                <span className="text-slate-300">/</span>
                <span>{t(`workTypes.${draft.workType}`)}</span>
              </div>
              <h1 className="mt-1 truncate font-display text-lg font-extrabold text-ink sm:text-xl">{draft.title}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <WorkTypeBadge workType={draft.workType} />
                <StatusBadge status={draft.status} />
                <span className="text-[10px] text-slate-400">{t('workspace.lastSaved', { time: formatDate(draft.updatedAt, locale, true) })}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${saveIndicator.className}`}>
                {saveIndicator.icon}
                {saveIndicator.label}
              </span>
              {saveState === 'error' ? (
                <Button variant="ghost" size="iconSm" onClick={() => void retrySave()} aria-label={t('workspace.retrySave')} title={t('workspace.retrySave')}>
                  <RotateCw className="h-4 w-4" />
                </Button>
              ) : null}
              <Button variant="secondary" size="sm" onClick={() => setSettingsOpen(true)}>
                <Settings2 className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t('workspace.settings')}</span>
              </Button>
            </div>
          </div>

          {restored ? (
            <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-800">
              {t('workspace.restored')}
            </div>
          ) : null}

          <div className="-mb-4 mt-4 flex gap-1 overflow-x-auto" role="tablist" aria-label={t('nav.main')}>
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(tab.id)}
                  className={`relative shrink-0 whitespace-nowrap rounded-t-xl px-3.5 py-3 text-xs font-bold transition sm:px-4 ${
                    active ? 'bg-brand-50 text-brand-800' : 'text-muted hover:bg-slate-50 hover:text-ink'
                  }`}
                >
                  {t(tab.label)}
                  {active ? <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-600" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="page-container flex-1 py-6">
        {activeTab === 'draft' ? <DraftPanel project={draft} updateProject={updateProject} /> : null}
        {activeTab === 'assistant' ? (
          <AssistantPanel project={draft} updateProject={updateProject} />
        ) : null}
        {activeTab === 'editor' ? <EditorPanel project={draft} updateProject={updateEdited} /> : null}
        {activeTab === 'references' ? <ReferencesPanel project={draft} updateProject={updateEdited} /> : null}
        {activeTab === 'presentation' ? <PresentationPanel project={draft} updateProject={updateEdited} /> : null}
        {activeTab === 'export' ? <ExportPanel project={draft} updateProject={updateEdited} /> : null}
      </div>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={t('workspace.settingsTitle')}
        description={t('workspace.settingsBody')}
        size="lg"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="ghost" className="me-auto text-rose-600 hover:bg-rose-50" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {t('workspace.deleteProject')}
            </Button>
            <Button variant="secondary" onClick={() => setSettingsOpen(false)} disabled={settingsSaving}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void saveSettings()} loading={settingsSaving}>
              {t('workspace.saveSettings')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t('workspace.titleLabel')} htmlFor="ws-title">
            <Input
              id="ws-title"
              value={draft.title}
              onChange={(event) => updateProject((current) => ({ ...current, title: event.target.value }))}
              maxLength={200}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('workspace.majorLabel')} htmlFor="ws-major">
              <Input
                id="ws-major"
                value={draft.major}
                onChange={(event) => updateProject((current) => ({ ...current, major: event.target.value }))}
              />
            </Field>
            <Field label={t('workspace.universityLabel')} htmlFor="ws-university">
              <Input
                id="ws-university"
                value={draft.university}
                onChange={(event) => updateProject((current) => ({ ...current, university: event.target.value }))}
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('workspace.levelLabel')} htmlFor="ws-level">
              <Select
                id="ws-level"
                value={draft.level}
                onChange={(event) => updateProject((current) => ({ ...current, level: event.target.value as Project['level'] }))}
              >
                {STUDY_LEVELS.map((level) => (
                  <option key={level} value={level}>{t(`levels.${level}`)}</option>
                ))}
              </Select>
            </Field>
            <Field label={t('workspace.languageLabel')} htmlFor="ws-language">
              <Select
                id="ws-language"
                value={draft.language}
                onChange={(event) => updateProject((current) => ({ ...current, language: event.target.value as Project['language'] }))}
              >
                {RESEARCH_LANGUAGES.map((code) => (
                  <option key={code} value={code}>{t(`languages.${code}`)}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('workspace.workTypeLabel')} htmlFor="ws-type">
              <Select
                id="ws-type"
                value={draft.workType}
                onChange={(event) => updateProject((current) => ({ ...current, workType: event.target.value as Project['workType'] }))}
              >
                {WORK_TYPES.map((type) => (
                  <option key={type} value={type}>{t(`workTypes.${type}`)}</option>
                ))}
              </Select>
            </Field>
            <Field label={t('workspace.statusLabel')} htmlFor="ws-status" hint={t('workspace.statusHint')}>
              <Select
                id="ws-status"
                value={draft.status}
                onChange={(event) => updateProject((current) => ({ ...current, status: event.target.value as ProjectStatus }))}
              >
                {PROJECT_STATUSES.map((status) => (
                  <option key={status} value={status}>{t(`status.${status}`)}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={draft.status === 'in_progress' ? 'soft' : 'secondary'}
              size="sm"
              onClick={() => updateProject((current) => ({ ...current, status: 'in_progress' }))}
            >
              {t('workspace.inProgress')}
            </Button>
            <Button
              variant={draft.status === 'completed' ? 'soft' : 'secondary'}
              size="sm"
              onClick={() => updateProject((current) => ({ ...current, status: 'completed' }))}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t('workspace.markComplete')}
            </Button>
          </div>
          <Card className="bg-slate-50/70 p-3">
            <p className="text-[11px] leading-5 text-muted">
              {t('workspace.settingsBody')}
            </p>
            <Badge variant="slate" className="mt-2">
              {t('workspace.chaptersLabel')}: {draft.chapters.filter((chapter) => chapter.parentId === null).length}
            </Badge>
          </Card>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        title={t('workspace.deleteTitle')}
        body={t('workspace.deleteBody')}
        confirmLabel={t('workspace.deleteProject')}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}
