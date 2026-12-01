import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import type { Project, ProjectInput } from '../lib/projects/types';
import { createProject, createId, nowIso } from '../lib/projects/factory';
import {
  clearProjectCache,
  createProjectRepository,
  type ProjectRepository,
} from '../lib/projects/repository';
import { isDesktopRuntime } from '../lib/desktop/runtime';
import { syncDesktopProjects } from '../lib/desktop/sync';

interface ProjectsContextValue {
  projects: Project[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addProject: (input: ProjectInput) => Promise<Project>;
  saveProject: (project: Project) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  duplicateProject: (projectId: string, suffix: string) => Promise<Project>;
  getProject: (projectId: string) => Project | undefined;
}

const ProjectsContext = createContext<ProjectsContextValue | null>(null);

function duplicateDeep(project: Project, suffix: string): Project {
  const clone = structuredClone(project) as Project;
  const now = nowIso();
  const chapterIdMap = new Map<string, string>();
  const referenceIdMap = new Map<string, string>();
  for (const chapter of clone.chapters) {
    chapterIdMap.set(chapter.id, createId());
  }
  return {
    ...clone,
    id: createId(),
    title: `${project.title} ${suffix}`.trim(),
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    chapters: clone.chapters.map((chapter) => ({
      ...chapter,
      id: chapterIdMap.get(chapter.id) ?? createId(),
      parentId: chapter.parentId ? chapterIdMap.get(chapter.parentId) ?? null : null,
    })),
    references: clone.references.map((reference) => {
      const nextId = createId();
      referenceIdMap.set(reference.id, nextId);
      return { ...reference, id: nextId, createdAt: now };
    }),
    footnotes: clone.footnotes.map((footnote) => ({
      ...footnote,
      referenceId: referenceIdMap.get(footnote.referenceId) ?? footnote.referenceId,
      createdAt: now,
    })),
    footnoteSettings: { ...clone.footnoteSettings },
    presentation: clone.presentation
      ? {
          ...clone.presentation,
          updatedAt: now,
          slides: clone.presentation.slides.map((slide) => ({ ...slide, id: createId() })),
        }
      : undefined,
    assistant: {
      ...clone.assistant,
      steps: Object.fromEntries(
        Object.entries(clone.assistant.steps).map(([step, state]) => [
          step,
          {
            ...state,
            messages: state.messages.map((message) => ({ ...message, id: createId() })),
          },
        ]),
      ) as Project['assistant']['steps'],
    },
  };
}

export function ProjectsProvider({ children }: { children: ReactNode }) {
  const { user, isDemo } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const repositoryRef = useRef<ProjectRepository | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadProjects = useCallback(async () => {
    if (!user) {
      repositoryRef.current = null;
      setProjects([]);
      setLoading(false);
      return;
    }
    const repository = createProjectRepository(user.id, isDemo);
    repositoryRef.current = repository;
    setLoading(true);
    setError(null);
    try {
      const loaded = await repository.list();
      if (mountedRef.current) setProjects(loaded);
    } catch (loadError) {
      console.error('[projects] load failed', loadError);
      if (mountedRef.current) setError(loadError instanceof Error ? loadError.message : 'load_failed');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [isDemo, user]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (!isDesktopRuntime() || !user?.id) return;
    let mounted = true;
    const reconcile = () => {
      void syncDesktopProjects(user.id).then((result) => {
        if (mounted && result.pulled > 0) void loadProjects();
      });
    };
    reconcile();
    window.addEventListener('online', reconcile);
    return () => {
      mounted = false;
      window.removeEventListener('online', reconcile);
    };
  }, [loadProjects, user?.id]);

  const addProject = useCallback<ProjectsContextValue['addProject']>(
    async (input) => {
      if (!user) throw new Error('not_authenticated');
      const project = createProject(input);
      const repository = repositoryRef.current ?? createProjectRepository(user.id, isDemo);
      try {
        await repository.save(project);
      } catch (error) {
        console.error('[projects] save failed', {
          projectId: project.id,
          owner: user.id,
          isDesktop: isDesktopRuntime(),
          error,
        });
        throw error;
      }
      setProjects((current) => [project, ...current]);
      return project;
    },
    [isDemo, user],
  );

  const saveProject = useCallback<ProjectsContextValue['saveProject']>(
    async (project) => {
      if (!user) throw new Error('not_authenticated');
      const repository = repositoryRef.current ?? createProjectRepository(user.id, isDemo);
      setProjects((current) => {
        const index = current.findIndex((item) => item.id === project.id);
        if (index < 0) return [project, ...current];
        const next = [...current];
        next[index] = project;
        return next;
      });
      await repository.save(project);
    },
    [isDemo, user],
  );

  const deleteProject = useCallback<ProjectsContextValue['deleteProject']>(
    async (projectId) => {
      if (!user) throw new Error('not_authenticated');
      const repository = repositoryRef.current ?? createProjectRepository(user.id, isDemo);
      await repository.remove(projectId);
      clearProjectCache(projectId);
      setProjects((current) => current.filter((project) => project.id !== projectId));
    },
    [isDemo, user],
  );

  const duplicateProject = useCallback<ProjectsContextValue['duplicateProject']>(
    async (projectId, suffix) => {
      if (!user) throw new Error('not_authenticated');
      const original = projects.find((project) => project.id === projectId);
      if (!original) throw new Error('project_not_found');
      const copy = duplicateDeep(original, suffix);
      const repository = repositoryRef.current ?? createProjectRepository(user.id, isDemo);
      await repository.save(copy);
      setProjects((current) => [copy, ...current]);
      return copy;
    },
    [isDemo, projects, user],
  );

  const getProject = useCallback(
    (projectId: string) => projects.find((project) => project.id === projectId),
    [projects],
  );

  const value = useMemo<ProjectsContextValue>(
    () => ({
      projects,
      loading,
      error,
      refresh: loadProjects,
      addProject,
      saveProject,
      deleteProject,
      duplicateProject,
      getProject,
    }),
    [projects, loading, error, loadProjects, addProject, saveProject, deleteProject, duplicateProject, getProject],
  );

  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>;
}

export function useProjects(): ProjectsContextValue {
  const context = useContext(ProjectsContext);
  if (!context) throw new Error('useProjects must be used inside ProjectsProvider');
  return context;
}
