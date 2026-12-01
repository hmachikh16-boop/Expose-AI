import type { Project } from '../projects/types';
import { normalizeProject } from '../projects/normalize';
import { isDesktopRuntime } from './runtime';

type SqlDatabase = {
  execute(query: string, values?: unknown[]): Promise<{ rowsAffected: number }>;
  select<T>(query: string, values?: unknown[]): Promise<T>;
};

let connection: Promise<SqlDatabase> | null = null;

async function getDb(): Promise<SqlDatabase> {
  if (!isDesktopRuntime()) throw new Error('desktop_only');
  if (!connection) {
    connection = (async () => {
      const { default: Database } = await import('@tauri-apps/plugin-sql');
      const db = (await Database.load('sqlite:expose-ai.db')) as unknown as SqlDatabase;
      await db.execute(`CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        owner TEXT NOT NULL DEFAULT '',
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`);
      await db.execute(`CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`);
      await db.execute(`CREATE TABLE IF NOT EXISTS library_state (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`);
      return db;
    })().catch((error) => {
      connection = null;
      throw error;
    });
  }
  return connection;
}

export async function desktopListProjects(owner: string): Promise<Project[]> {
  const db = await getDb();
  const rows = await db.select<Array<{ data: string }>>(
    'SELECT data FROM projects WHERE owner = ? ORDER BY updated_at DESC',
    [owner],
  );
  return rows.map((row) => normalizeProject(JSON.parse(row.data))).filter((project): project is Project => Boolean(project));
}

export async function desktopSaveProject(project: Project, owner: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO projects (id, owner, data, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET owner = excluded.owner, data = excluded.data, updated_at = excluded.updated_at`,
    [project.id, owner, JSON.stringify(project), project.updatedAt],
  );
}

export async function desktopDeleteProject(projectId: string): Promise<void> {
  const db = await getDb();
  await db.execute('DELETE FROM projects WHERE id = ?', [projectId]);
}

export async function desktopGetSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const rows = await db.select<Array<{ value: string }>>('SELECT value FROM settings WHERE key = ?', [key]);
  return rows[0]?.value ?? null;
}

export async function desktopSetSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

export async function desktopGetLibraryState(key: string): Promise<string | null> {
  const db = await getDb();
  const rows = await db.select<Array<{ value: string }>>('SELECT value FROM library_state WHERE key = ?', [key]);
  return rows[0]?.value ?? null;
}

export async function desktopSetLibraryState(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    'INSERT INTO library_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}
