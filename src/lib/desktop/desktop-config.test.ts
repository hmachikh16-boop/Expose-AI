import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Regression guards for the desktop build configuration.
 *
 * `sql:default` only grants load/select/close. Without `sql:allow-execute`,
 * CREATE TABLE and INSERT are rejected at runtime, which leaves the SQLite
 * database empty and makes project creation fail. Keep this test so the
 * permission can never silently go missing again.
 */
const capability = JSON.parse(
  readFileSync(resolve(process.cwd(), 'src-tauri/capabilities/default.json'), 'utf8'),
) as { permissions: string[] };

describe('desktop capabilities', () => {
  it('grants SQL execute so tables can be created and projects saved', () => {
    expect(capability.permissions).toContain('sql:allow-execute');
  });

  it('keeps the read/load SQL permissions', () => {
    expect(capability.permissions).toContain('sql:default');
  });
});

describe('desktop SQL statements', () => {
  const dbSource = readFileSync(resolve(process.cwd(), 'src/lib/desktop/db.ts'), 'utf8');

  it('uses SQLite ? placeholders instead of PostgreSQL $n placeholders', () => {
    expect(dbSource).not.toMatch(/\$\d/);
  });

  it('creates the projects, settings and library_state tables', () => {
    expect(dbSource).toMatch(/CREATE TABLE IF NOT EXISTS projects/);
    expect(dbSource).toMatch(/CREATE TABLE IF NOT EXISTS settings/);
    expect(dbSource).toMatch(/CREATE TABLE IF NOT EXISTS library_state/);
  });
});
