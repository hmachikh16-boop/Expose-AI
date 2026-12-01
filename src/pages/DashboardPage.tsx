import { Link } from 'react-router-dom';
import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileText,
  FolderKanban,
  GraduationCap,
  Library,
  Mic2,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useProjects } from '../contexts/ProjectsContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { summarizeProject } from '../lib/projects/factory';
import type { ProjectSummary } from '../lib/projects/types';
import { formatNumber } from '../lib/utils';
import { guidelinesContent } from '../content/guidelines';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button, buttonStyles } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { FullPageLoader } from '../components/ui/Spinner';
import { ProjectCard } from '../components/projects/ProjectCard';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { cn } from '../lib/utils';

const tools = [
  { tab: 'assistant', title: 'dashboard.toolAssistant', desc: 'dashboard.toolAssistantDesc', icon: Sparkles, tone: 'bg-brand-50 text-brand-600' },
  { tab: 'editor', title: 'dashboard.toolEditor', desc: 'dashboard.toolEditorDesc', icon: FileText, tone: 'bg-sky-50 text-sky-600' },
  { tab: 'references', title: 'dashboard.toolReferences', desc: 'dashboard.toolReferencesDesc', icon: Library, tone: 'bg-emerald-50 text-emerald-600' },
  { tab: 'presentation', title: 'dashboard.toolPresentation', desc: 'dashboard.toolPresentationDesc', icon: Mic2, tone: 'bg-fuchsia-50 text-fuchsia-600' },
  { tab: 'export', title: 'dashboard.toolExport', desc: 'dashboard.toolExportDesc', icon: GraduationCap, tone: 'bg-amber-50 text-amber-600' },
] as const;

export function DashboardPage() {
  const { user } = useAuth();
  const { projects, loading, error, refresh, duplicateProject, deleteProject } = useProjects();
  const { t, language, locale } = useLanguage();
  const { toast } = useToast();
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (loading) return <FullPageLoader label={t('dashboard.loading')} />;

  const summaries = projects.map(summarizeProject);
  const latest = summaries[0];
  const totalWords = summaries.reduce((total, project) => total + project.words, 0);
  const totalReferences = summaries.reduce((total, project) => total + project.references, 0);
  const inProgress = summaries.filter((project) => project.status === 'in_progress').length;
  const guidelines = guidelinesContent[language].sections.slice(0, 3);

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

  const handleDuplicate = async (projectId: string) => {
    try {
      await duplicateProject(projectId, `(${t('common.copy')})`);
      toast({ variant: 'success', title: t('projects.duplicateSuccess') });
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    }
  };

  const stats = [
    { label: t('dashboard.statProjects'), value: summaries.length, icon: FolderKanban, tone: 'text-brand-600 bg-brand-50' },
    { label: t('dashboard.statInProgress'), value: inProgress, icon: TrendingUp, tone: 'text-sky-600 bg-sky-50' },
    { label: t('dashboard.statReferences'), value: totalReferences, icon: Library, tone: 'text-emerald-600 bg-emerald-50' },
    { label: t('dashboard.statWords'), value: totalWords, icon: FileText, tone: 'text-fuchsia-600 bg-fuchsia-50' },
  ];

  return (
    <div className="page-container py-7 sm:py-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-600">{t('nav.dashboard')}</p>
          <h1 className="page-title mt-1">{t('dashboard.greeting', { name: user?.fullName ?? '' })}</h1>
          <p className="page-subtitle">{t('dashboard.subtitle')}</p>
        </div>
        <Link to="/projects/new" className={buttonStyles('primary', 'md', 'shrink-0')}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('dashboard.newProject')}
        </Link>
      </div>

      {error ? (
        <Card className="mt-6 border-rose-100 bg-rose-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-rose-800">{t('dashboard.errorTitle')}</p>
              <p className="mt-1 text-xs text-rose-700/80">{error}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void refresh()}>
              {t('common.retry')}
            </Button>
          </div>
        </Card>
      ) : null}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-4 transition hover:-translate-y-0.5 hover:shadow-card">
            <div className="flex items-center justify-between gap-2">
              <span className={cn('grid h-9 w-9 place-items-center rounded-xl', stat.tone)}>
                <stat.icon className="h-4.5 w-4.5 h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className="font-display text-2xl font-extrabold text-ink sm:text-[1.7rem]">
                {formatNumber(stat.value, locale)}
              </span>
            </div>
            <p className="mt-2 text-[11px] font-semibold text-muted">{stat.label}</p>
          </Card>
        ))}
      </div>

      <div className="mt-9 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">{t('dashboard.recentTitle')}</h2>
              <p className="mt-1 text-xs text-muted">{t('dashboard.recentSubtitle')}</p>
            </div>
            {summaries.length > 0 ? (
              <Link to="/projects" className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:text-brand-900">
                {t('common.viewAll')}
                <ArrowRight className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
              </Link>
            ) : null}
          </div>

          {summaries.length === 0 ? (
            <EmptyState
              className="mt-4"
              icon={FolderKanban}
              title={t('dashboard.emptyTitle')}
              body={t('dashboard.emptyBody')}
              action={
                <Link to="/projects/new" className={buttonStyles('primary', 'md')}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t('dashboard.emptyCta')}
                </Link>
              }
            />
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {summaries.slice(0, 4).map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onDuplicate={() => {
                    void handleDuplicate(project.id);
                  }}
                  onDelete={() => setPendingDelete(project)}
                />
              ))}
            </div>
          )}
        </section>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-ink">{t('dashboard.smartTitle')}</h2>
                <p className="mt-1 text-[11px] leading-5 text-muted">{t('dashboard.smartSubtitle')}</p>
              </div>
              <Sparkles className="h-5 w-5 text-brand-500" aria-hidden="true" />
            </div>

            {latest ? (
              <div className="mt-4 space-y-1.5">
                {tools.map((tool) => (
                  <Link
                    key={tool.tab}
                    to={`/projects/${latest.id}?tab=${tool.tab}`}
                    className="group flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-brand-25"
                  >
                    <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', tool.tone)}>
                      <tool.icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-ink">{t(tool.title)}</span>
                      <span className="block truncate text-[10px] text-muted">{t(tool.desc)}</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:text-brand-500 rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-line bg-slate-50/60 px-3 py-4 text-center">
                <p className="text-xs leading-6 text-muted">{t('dashboard.noProjectTool')}</p>
                <Link to="/projects/new" className="mt-2 inline-flex text-xs font-bold text-brand-700 hover:underline">
                  {t('dashboard.newProject')}
                </Link>
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
              <div>
                <h2 className="font-display text-base font-bold text-ink">{t('dashboard.guidelinesTitle')}</h2>
                <p className="mt-1 text-[11px] text-muted">{t('dashboard.guidelinesSubtitle')}</p>
              </div>
              <BookOpen className="h-5 w-5 text-brand-500" aria-hidden="true" />
            </div>
            <div className="divide-y divide-line">
              {guidelines.map((section, index) => (
                <Link key={section.id} to={`/guidelines#${section.id}`} className="group block px-5 py-3.5 transition hover:bg-brand-25">
                  <div className="flex items-start gap-2.5">
                    <Badge variant="brand" className="mt-0.5 shrink-0">{String(index + 1).padStart(2, '0')}</Badge>
                    <div>
                      <p className="text-xs font-bold leading-5 text-ink group-hover:text-brand-800">{section.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-4 text-muted">{section.summary}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <div className="border-t border-line bg-slate-50/50 px-5 py-3">
              <Link to="/guidelines" className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:text-brand-900">
                {t('dashboard.guidelinesRead')}
                <ArrowRight className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
              </Link>
            </div>
          </Card>
        </div>
      </div>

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
