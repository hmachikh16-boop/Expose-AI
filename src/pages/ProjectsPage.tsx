import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Plus, Search } from 'lucide-react';
import { useProjects } from '../contexts/ProjectsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { summarizeProject } from '../lib/projects/factory';
import type { ProjectSummary, WorkType } from '../lib/projects/types';
import { Button, buttonStyles } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Field';
import { EmptyState } from '../components/ui/EmptyState';
import { FullPageLoader } from '../components/ui/Spinner';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ProjectCard } from '../components/projects/ProjectCard';
import { formatNumber } from '../lib/utils';

const workTypeOptions: Array<WorkType | 'all'> = ['all', 'expose', 'research', 'thesis', 'presentation'];

export function ProjectsPage() {
  const { projects, loading, error, refresh, duplicateProject, deleteProject } = useProjects();
  const { t, locale } = useLanguage();
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [workType, setWorkType] = useState<WorkType | 'all'>('all');
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const summaries = useMemo(() => projects.map(summarizeProject), [projects]);
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return summaries.filter((project) => {
      const matchesType = workType === 'all' || project.workType === workType;
      const matchesQuery = !normalized || project.title.toLowerCase().includes(normalized);
      return matchesType && matchesQuery;
    });
  }, [query, summaries, workType]);

  const handleDuplicate = async (project: ProjectSummary) => {
    setBusyId(project.id);
    try {
      await duplicateProject(project.id, `(${t('common.copy')})`);
      toast({ variant: 'success', title: t('projects.duplicateSuccess') });
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteProject(pendingDelete.id);
      toast({ variant: 'success', title: t('projects.deleted') });
      setPendingDelete(null);
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <FullPageLoader label={t('dashboard.loading')} />;

  return (
    <div className="page-container py-7 sm:py-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-600">{t('nav.projects')}</p>
          <h1 className="page-title mt-1">{t('projects.title')}</h1>
          <p className="page-subtitle">{t('projects.subtitle')}</p>
        </div>
        <Link to="/projects/new" className={buttonStyles('primary', 'md', 'shrink-0')}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('nav.newProject')}
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-2 rounded-2xl border border-line bg-white p-3 shadow-soft sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('projects.searchPlaceholder')}
            className="border-transparent bg-slate-50 ps-9 shadow-none"
            aria-label={t('projects.searchPlaceholder')}
          />
        </div>
        <Select
          value={workType}
          onChange={(event) => setWorkType(event.target.value as WorkType | 'all')}
          className="border-transparent bg-slate-50 shadow-none sm:w-52"
          aria-label={t('newProject.workTypeLabel')}
        >
          {workTypeOptions.map((option) => (
            <option key={option} value={option}>
              {option === 'all' ? t('common.all') : t(`workTypes.${option}`)}
            </option>
          ))}
        </Select>
        {filtered.length !== summaries.length ? (
          <span className="px-2 text-[11px] font-semibold text-muted">
            {formatNumber(filtered.length, locale)} / {formatNumber(summaries.length, locale)}
          </span>
        ) : null}
      </div>

      {error ? (
        <div className="mt-5 rounded-2xl border border-rose-100 bg-rose-50 p-4">
          <p className="text-sm font-bold text-rose-800">{t('dashboard.errorTitle')}</p>
          <Button variant="secondary" size="sm" className="mt-2" onClick={() => void refresh()}>
            {t('common.retry')}
          </Button>
        </div>
      ) : null}

      {summaries.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={FolderKanban}
          title={t('projects.emptyTitle')}
          body={t('projects.emptyBody')}
          action={
            <Link to="/projects/new" className={buttonStyles('primary', 'md')}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('dashboard.emptyCta')}
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={Search}
          title={t('projects.emptySearchTitle')}
          body={t('projects.emptySearchBody')}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery('');
                setWorkType('all');
              }}
            >
              {t('common.reset')}
            </Button>
          }
        />
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => (
            <div key={project.id} className={busyId === project.id ? 'pointer-events-none opacity-60' : undefined}>
              <ProjectCard project={project} onDuplicate={handleDuplicate} onDelete={setPendingDelete} />
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={t('projects.deleteTitle')}
        body={t('projects.deleteBody', { title: pendingDelete?.title ?? '' })}
        confirmLabel={t('projects.delete')}
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
