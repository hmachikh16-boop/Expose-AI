import type { ResearchLanguage } from '@shared/academic';
import type {
  DepartmentNode,
  FacultyNode,
  InstitutionSelection,
  StandardsCatalog,
  UniversityNode,
} from './types';
import { localized } from './types';

let cachedCatalog: StandardsCatalog | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The JSON catalog is loaded at runtime so institutions and general rules can be updated without code changes. */
export async function loadStandardsCatalog(): Promise<StandardsCatalog> {
  if (cachedCatalog) return cachedCatalog;
  const base = import.meta.env.BASE_URL || '/';
  const response = await fetch(`${base.replace(/\/$/, '')}/standards/catalog.json`, {
    headers: { Accept: 'application/json' },
    cache: 'no-cache',
  });
  if (!response.ok) throw new Error(`catalog_http_${response.status}`);
  const raw = (await response.json()) as unknown;
  if (!isRecord(raw) || !Array.isArray(raw.universities) || !Array.isArray(raw.generalRules)) {
    throw new Error('catalog_invalid');
  }
  cachedCatalog = raw as unknown as StandardsCatalog;
  return cachedCatalog;
}

export function clearCatalogCache(): void {
  cachedCatalog = null;
}

export function emptyCatalog(): StandardsCatalog {
  return {
    schemaVersion: 1,
    updatedAt: '',
    notice: {},
    universities: [],
    generalRules: [],
  };
}

export function findSelection(catalog: StandardsCatalog, selection: InstitutionSelection) {
  const university = catalog.universities.find((item) => item.id === selection.universityId);
  const faculty = university?.faculties.find((item) => item.id === selection.facultyId);
  const department = faculty?.departments.find((item) => item.id === selection.departmentId);
  const major = department?.majors.find((item) => item.id === selection.majorId);
  return { university, faculty, department, major };
}

export function selectionLabel(
  catalog: StandardsCatalog,
  selection: InstitutionSelection,
  language: ResearchLanguage,
): string {
  const { university, faculty, department, major } = findSelection(catalog, selection);
  const custom = [
    selection.customUniversity,
    selection.customFaculty,
    selection.customDepartment,
    selection.customMajor,
  ].filter(Boolean);
  const parts = [
    university ? localized(university.names, language) : selection.customUniversity || '',
    faculty ? localized(faculty.names, language) : selection.customFaculty || '',
    department ? localized(department.names, language) : selection.customDepartment || '',
    major ? localized(major.names, language) : selection.customMajor || '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : custom.join(' · ');
}

export function universityLabel(node: UniversityNode, language: ResearchLanguage): string {
  return localized(node.names, language);
}

export function facultyLabel(node: FacultyNode, language: ResearchLanguage): string {
  return localized(node.names, language);
}

export function departmentLabel(node: DepartmentNode, language: ResearchLanguage): string {
  return localized(node.names, language);
}
