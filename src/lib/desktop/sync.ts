import { isSupabaseConfigured } from '../env';
import { requireSupabase } from '../supabase';
import { normalizeProject } from '../projects/normalize';
import { desktopListProjects, desktopSaveProject } from './db';
import { isDesktopRuntime, isOnline } from './runtime';

export interface SyncResult {
  pushed: number;
  pulled: number;
  error?: string;
}

/** Reconciles the local SQLite store with Supabase when the user is online. */
export async function syncDesktopProjects(userId: string): Promise<SyncResult> {
  const result: SyncResult = { pushed: 0, pulled: 0 };
  if (!isDesktopRuntime() || !isSupabaseConfigured || !isOnline() || !userId) return result;

  try {
    const client = requireSupabase();
    const local = await desktopListProjects(userId);
    const localById = new Map(local.map((project) => [project.id, project]));

    for (const project of local) {
      const { error } = await client.from('projects').upsert(
        {
          id: project.id,
          user_id: userId,
          title: project.title,
          data: project,
          updated_at: project.updatedAt,
        },
        { onConflict: 'id' },
      );
      if (!error) result.pushed += 1;
    }

    const { data, error } = await client
      .from('projects')
      .select('id, data, updated_at')
      .order('updated_at', { ascending: false })
      .limit(100);
    if (error) throw error;

    for (const row of data ?? []) {
      const remote = normalizeProject((row as { data?: unknown }).data);
      if (!remote) continue;
      const existing = localById.get(remote.id);
      if (!existing || new Date(remote.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
        await desktopSaveProject(remote, userId);
        result.pulled += 1;
      }
    }
    return result;
  } catch (error) {
    return { ...result, error: error instanceof Error ? error.message : 'sync_failed' };
  }
}
