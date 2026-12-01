import { Link } from 'react-router-dom';
import type { ProjectSummary, ProjectStatus, WorkType } from '../../lib/projects/types';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatDate, formatNumber, cn } from '../../lib/utils';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import {
  ArrowUpLeft,
  BookOpen,
  Copy,
  FileText,
  GraduationCap,
  Mic2,
  MoreHorizontal,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';

const workTypeStyles: Record<WorkType, { icon: typeof FileText; gradient: string; ring: string }> = {
  expose: {
    icon: FileText,
    gradient: 'from-brand-500 to-brand-700',
    ring: 'bg-brand-50 text-brand-600',
  },
  research: {
    icon: BookOpen,
    gradient: 'from-violet-500 to-fuchsia-600',
    ring: 'bg-violet-50 text-violet-600',
  },
  thesis: {
    icon: GraduationCap,
    gradient: 'from-indigo-500 to-brand-700',
    ring: 'bg-indigo-50 text-indigo-600',
  },
  presentation: {
    icon: Mic2,
    gradient: 'from-sky-500 to-brand-600',
    ring: 'bg-sky-50 text-sky-600',
  },
};

export function WorkTypeBadge({ workType }: { workType: WorkType }) {
  const { t } = useLanguage();
  const style = workTypeStyles[workType];
  const Icon = style.icon;
  return (
    <Badge variant="outline" className="gap-1.5 bg-white/80">
      <Icon className="h-3 w-3" aria-hidden="true" />
      {t(`workTypes.${workType}`)}
    </Badge>
  );
}

const statusVariants: Record<ProjectStatus, 'slate' | 'brand' | 'green'> = {
  draft: 'slate',
  in_progress: 'brand',
  completed: 'green',
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const { t } = useLanguage();
  return <Badge variant={statusVariants[status]}>{t(`status.${status}`)}</Badge>;
}

interface ProjectCardProps {
  project: ProjectSummary;
  onDuplicate?: (project: ProjectSummary) => void;
  onDelete?: (project: ProjectSummary) => void;
  className?: string;
}

export function ProjectCard({ project, onDuplicate, onDelete, className }: ProjectCardProps) {
  const { t, locale } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const style = workTypeStyles[project.workType];
  const Icon = style.icon;
  const showActions = Boolean(onDuplicate || onDelete);

  return (
    <Card className={cn('group relative flex h-full flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-card', className)}>
      <div className={cn('h-1.5 w-full bg-gradient-to-r', style.gradient)} aria-hidden="true" />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <span className={cn('grid h-10 w-10 place-items-center rounded-xl', style.ring)}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="flex items-center gap-1.5">
            <StatusBadge status={project.status} />
            {showActions ? (
              <div className="relative">
                <Button
                  variant="ghost"
                  size="iconSm"
                  onClick={() => setMenuOpen((open) => !open)}
                  aria-label={t('common.actions')}
                  aria-expanded={menuOpen}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
                {menuOpen ? (
                  <>
                    <button
                      type="button"
                      className="fixed inset-0 z-10 cursor-default"
                      onClick={() => setMenuOpen(false)}
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                    <div className="absolute end-0 top-9 z-20 w-40 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-pop">
                      {onDuplicate ? (
                        <button
                          type="button"
                          className="flex w-full items-center gap-2 px-3 py-2 text-start text-xs font-medium text-ink transition hover:bg-slate-50"
                          onClick={() => {
                            setMenuOpen(false);
                            onDuplicate(project);
                          }}
                        >
                          <Copy className="h-3.5 w-3.5 text-muted" />
                          {t('projects.duplicate')}
                        </button>
                      ) : null}
                      {onDelete ? (
                        <button
                          type="button"
                          className="flex w-full items-center gap-2 px-3 py-2 text-start text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                          onClick={() => {
                            setMenuOpen(false);
                            onDelete(project);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t('projects.delete')}
                        </button>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <Link
          to={`/projects/${project.id}`}
          className="mt-4 line-clamp-2 font-display text-base font-bold leading-7 text-ink transition hover:text-brand-700"
        >
          {project.title}
        </Link>

        <div className="mt-auto pt-4">
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            <span>{t('common.chapters')}: {formatNumber(project.chapters, locale)}</span>
            <span className="h-1 w-1 rounded-full bg-slate-300" aria-hidden="true" />
            <span>{formatNumber(project.words, locale)} {t('common.words')}</span>
            {project.references > 0 ? (
              <>
                <span className="h-1 w-1 rounded-full bg-slate-300" aria-hidden="true" />
                <span>{formatNumber(project.references, locale)} {t('common.references')}</span>
              </>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              <div
                className={cn('h-full rounded-full bg-gradient-to-r', style.gradient)}
                style={{ width: `${Math.max(project.progress, 2)}%` }}
              />
            </div>
            <span className="text-[10px] font-bold text-muted">{project.progress}%</span>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
            <span className="text-[10px] text-slate-400">{formatDate(project.updatedAt, locale)}</span>
            <Link
              to={`/projects/${project.id}`}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 transition hover:text-brand-900"
            >
              {t('projects.open')}
              <ArrowUpLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </Card>
  );
}
