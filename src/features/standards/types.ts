import type { ResearchLanguage } from '@shared/academic';

export type LocalizedText = Partial<Record<ResearchLanguage, string>>;

export type StandardCategory =
  | 'cover'
  | 'chapters'
  | 'margins'
  | 'typography'
  | 'references'
  | 'index';

export type RuleOrigin = 'general' | 'institution-guide' | 'user';

export interface StructuredRuleFields {
  marginsCm?: number;
  fontSizePt?: number;
  lineSpacing?: number;
  includeIndex?: boolean;
  coverFields?: string[];
  citationStyle?: string;
}

export interface GeneralRule {
  id: string;
  category: StandardCategory;
  value: LocalizedText;
  note: LocalizedText;
  structured: StructuredRuleFields | null;
}

export interface CatalogNode {
  id: string;
  names: LocalizedText;
}

export interface DepartmentNode extends CatalogNode {
  majors: CatalogNode[];
}

export interface FacultyNode extends CatalogNode {
  departments: DepartmentNode[];
}

export interface UniversityNode extends CatalogNode {
  faculties: FacultyNode[];
}

export interface StandardsCatalog {
  schemaVersion: number;
  updatedAt: string;
  notice: LocalizedText;
  universities: UniversityNode[];
  generalRules: GeneralRule[];
}

export interface InstitutionSelection {
  universityId: string;
  facultyId: string;
  departmentId: string;
  majorId: string;
  customUniversity?: string;
  customFaculty?: string;
  customDepartment?: string;
  customMajor?: string;
}

export interface StandardRule {
  id: string;
  category: StandardCategory;
  value: LocalizedText | string;
  note?: LocalizedText;
  origin: RuleOrigin;
  evidence?: string;
  fileName?: string;
  capturedAt: string;
  confirmedByStudent: boolean;
  structured?: StructuredRuleFields;
}

export interface ExtractedRuleCandidate {
  id: string;
  category: StandardCategory;
  value: string;
  evidence: string;
  structured: StructuredRuleFields;
  selected: boolean;
}

export interface GuideInfo {
  fileName: string;
  uploadedAt: string;
  charCount: number;
}

export interface StandardsProfile {
  schemaVersion: 1;
  selection: InstitutionSelection;
  rules: StandardRule[];
  guide?: GuideInfo;
  updatedAt: string;
}

export interface EffectiveRule extends StandardRule {
  effectiveValue: string;
  sourceLabel: 'institution' | 'general' | 'user';
}

export interface AppliedStandards {
  rules: EffectiveRule[];
  marginsCm?: number;
  fontSizePt?: number;
  lineSpacing?: number;
  includeIndex: boolean;
  indexTitle?: string;
  citationStyleLabel?: string;
  hasInstitutionRules: boolean;
  guideUploaded: boolean;
}

export type FindingSeverity = 'error' | 'warning' | 'info';

export interface CheckFinding {
  id: string;
  severity: FindingSeverity;
  messageKey: string;
  params?: Record<string, string | number>;
  fixKey: string;
  tab?: 'editor' | 'references' | 'export' | 'standards';
}

export function localized(value: LocalizedText | string | undefined, language: ResearchLanguage): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value[language] ?? value.ar ?? value.fr ?? value.en ?? '';
}
