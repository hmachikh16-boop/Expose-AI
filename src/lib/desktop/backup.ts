import type { Project } from '../projects/types';
import type { LibraryState } from '../../features/library/types';
import type { StandardsProfile } from '../../features/standards/types';
import { downloadBlob } from '../utils';
import { isDesktopRuntime } from './runtime';

export interface DesktopBackup {
  app: 'Exposé AI';
  schemaVersion: 1;
  createdAt: string;
  mode: 'desktop-sqlite' | 'web-local';
  projects: Project[];
  library?: LibraryState;
  standards?: StandardsProfile;
  preferences?: Record<string, unknown>;
}

export function buildBackup(input: Omit<DesktopBackup, 'app' | 'schemaVersion' | 'createdAt' | 'mode'>): DesktopBackup {
  return {
    app: 'Exposé AI',
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    mode: isDesktopRuntime() ? 'desktop-sqlite' : 'web-local',
    ...input,
  };
}

export async function downloadBackup(backup: DesktopBackup): Promise<void> {
  await downloadBlob(
    new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }),
    `expose-ai-backup-${backup.createdAt.slice(0, 10)}.json`,
  );
}

export function parseBackup(raw: string): DesktopBackup | null {
  try {
    const parsed = JSON.parse(raw) as Partial<DesktopBackup>;
    if (parsed.app !== 'Exposé AI' || parsed.schemaVersion !== 1 || !Array.isArray(parsed.projects)) return null;
    return parsed as DesktopBackup;
  } catch {
    return null;
  }
}
