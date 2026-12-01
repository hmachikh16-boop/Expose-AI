import type { Project } from './types';
import { normalizeProject } from './normalize';
import { requireSupabase } from '../supabase';
import { isDesktopRuntime } from '../desktop/runtime';
import {
  desktopDeleteProject,
  desktopListProjects,
  desktopSaveProject,
} from '../desktop/db';

const LOCAL_KEY_PREFIX = 'expose.projects.v1.';
const CACHE_KEY_PREFIX = 'expose.project.cache.v1.';

export interface ProjectRepository {
  list(): Promise<Project[]>;
  save(project: Project): Promise<void>;
  remove(projectId: string): Promise<void>;
}

export class LocalProjectRepository implements ProjectRepository {
  private readonly key: string;

  constructor(userId: string) {
    this.key = `${LOCAL_KEY_PREFIX}${userId}`;
  }

  private readAll(): Project[] {
    try {
      const raw = window.localStorage.getItem(this.key);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map(normalizeProject)
        .filter((project): project is Project => project !== null);
    } catch {
      return [];
    }
  }

  private writeAll(projects: Project[]): void {
    try {
      window.localStorage.setItem(this.key, JSON.stringify(projects));
    } catch (error) {
      if (error instanceof DOMException && /quota/i.test(error.name + error.message)) {
        throw new Error('local_storage_full');
      }
      throw error;
    }
  }

  async list(): Promise<Project[]> {
    return this.readAll().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async save(project: Project): Promise<void> {
    const projects = this.readAll();
    const index = projects.findIndex((item) => item.id === project.id);
    if (index >= 0) projects[index] = project;
    else projects.unshift(project);
    this.writeAll(projects);
  }

  async remove(projectId: string): Promise<void> {
    this.writeAll(this.readAll().filter((project) => project.id !== projectId));
  }
}

export class SupabaseProjectRepository implements ProjectRepository {
  constructor(private readonly userId: string) {}

  async list(): Promise<Project[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('projects')
      .select('id, data, updated_at')
      .order('updated_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    const projects: Project[] = [];
    for (const row of data ?? []) {
      const normalized = normalizeProject((row as { data?: unknown }).data);
      if (normalized) projects.push(normalized);
    }
    return projects;
  }

  async save(project: Project): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('projects').upsert(
      {
        id: project.id,
        user_id: this.userId,
        title: project.title,
        data: project,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    );
    if (error) throw error;
  }

  async remove(projectId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('projects').delete().eq('id', projectId);
    if (error) throw error;
  }
}

/** Desktop builds keep SQLite as the local source of truth. */
export class DesktopProjectRepository implements ProjectRepository {
  constructor(private readonly userId: string) {}

  list(): Promise<Project[]> {
    return desktopListProjects(this.userId);
  }

  save(project: Project): Promise<void> {
    return desktopSaveProject(project, this.userId);
  }

  remove(projectId: string): Promise<void> {
    return desktopDeleteProject(projectId);
  }
}

export function createProjectRepository(userId: string, isDemo: boolean): ProjectRepository {
  if (isDesktopRuntime()) return new DesktopProjectRepository(userId);
  return isDemo ? new LocalProjectRepository(userId) : new SupabaseProjectRepository(userId);
}

/** Workspace cache: keeps a synchronous copy of recent edits for refresh recovery. */
export function readProjectCache(projectId: string): Project | null {
  try {
    const raw = window.localStorage.getItem(`${CACHE_KEY_PREFIX}${projectId}`);
    if (!raw) return null;
    return normalizeProject(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeProjectCache(project: Project): void {
  try {
    window.localStorage.setItem(`${CACHE_KEY_PREFIX}${project.id}`, JSON.stringify(project));
  } catch {
    // Cache is best-effort; the authoritative save still runs.
  }
}

export function clearProjectCache(projectId: string): void {
  try {
    window.localStorage.removeItem(`${CACHE_KEY_PREFIX}${projectId}`);
  } catch {
    // ignore
  }
}
