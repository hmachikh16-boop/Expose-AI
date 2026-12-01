import { describe, expect, it } from 'vitest';
import { createProject } from '../../lib/projects/factory';
import { extractRuleCandidates } from './extractRules';
import { indexMarkupFor, resolveStandards, styleOverridesFor } from './apply';
import { checkResearch } from './checker';
import type { StandardsCatalog, StandardsProfile } from './types';

const catalog: StandardsCatalog = {
  schemaVersion: 1,
  updatedAt: '2026-11-30',
  notice: { ar: 'فهرس اختباري' },
  universities: [],
  generalRules: [
    {
      id: 'general-margins',
      category: 'margins',
      value: { ar: 'هوامش 2.5 سم' },
      note: { ar: 'غير مؤكد محلياً' },
      structured: { marginsCm: 2.5 },
    },
    {
      id: 'general-index',
      category: 'index',
      value: { ar: 'الفهرس اختياري' },
      note: { ar: 'غير مؤكد محلياً' },
      structured: { includeIndex: false },
    },
  ],
};

function profileWith(rules: StandardsProfile['rules'], guide = true): StandardsProfile {
  return {
    schemaVersion: 1,
    selection: { universityId: 'usthb', facultyId: 'sciences', departmentId: 'info', majorId: 'info' },
    rules,
    guide: guide ? { fileName: 'guide.pdf', uploadedAt: '2026-11-30', charCount: 400 } : undefined,
    updatedAt: '2026-11-30',
  };
}

describe('guide extraction', () => {
  it('keeps exact source lines and never invents a rule', () => {
    const text = [
      'صفحة الغلاف يجب أن تتضمن اسم الجامعة والقسم.',
      'Les marges doivent être de 2,5 cm de chaque côté.',
      'الخط 12 نقطة والمسافة 1.5 بين السطور.',
      'تُستخدم إشارات APA للتوثيق.',
      'فهرس المحتويات إلزامي.',
      'هذه جملة عامة بلا قاعدة.',
    ].join('\n');

    const candidates = extractRuleCandidates(text);
    expect(candidates.length).toBeGreaterThan(0);
    for (const candidate of candidates) {
      expect(candidate.evidence).toBe(candidate.value);
      expect(candidate.value.length).toBeGreaterThan(0);
    }
    const margins = candidates.find((item) => item.category === 'margins');
    expect(margins?.structured.marginsCm).toBe(2.5);
    const typography = candidates.find((item) => item.category === 'typography');
    expect(typography?.structured.fontSizePt).toBe(12);
    expect(typography?.structured.lineSpacing).toBe(1.5);
    expect(candidates.find((item) => item.category === 'references')?.structured.citationStyle).toBe('APA');
    expect(candidates.find((item) => item.category === 'index')?.structured.includeIndex).toBe(true);
  });
});

describe('applied standards', () => {
  it('uses general values only until a rule is confirmed', () => {
    const profile = profileWith([
      {
        id: 'm1',
        category: 'margins',
        value: 'هوامش 3 سم',
        origin: 'institution-guide',
        capturedAt: '2026-11-30',
        confirmedByStudent: false,
        structured: { marginsCm: 3 },
      },
    ]);
    const applied = resolveStandards(profile, catalog, 'ar');
    expect(applied.marginsCm).toBe(2.5);
    expect(applied.hasInstitutionRules).toBe(false);
  });

  it('applies confirmed guide rules and generates an index', () => {
    const profile = profileWith([
      {
        id: 'm1',
        category: 'margins',
        value: 'هوامش 3 سم',
        origin: 'institution-guide',
        capturedAt: '2026-11-30',
        confirmedByStudent: true,
        structured: { marginsCm: 3 },
      },
      {
        id: 'i1',
        category: 'index',
        value: 'فهرس المحتويات إلزامي',
        origin: 'institution-guide',
        capturedAt: '2026-11-30',
        confirmedByStudent: true,
        structured: { includeIndex: true },
      },
    ]);
    const applied = resolveStandards(profile, catalog, 'ar');
    expect(applied.marginsCm).toBe(3);
    expect(applied.includeIndex).toBe(true);
    expect(styleOverridesFor(applied)).toContain('padding');
    const project = createProject({
      title: 'Test',
      major: 'Info',
      level: 'licence3',
      university: 'USTHB',
      language: 'ar',
      workType: 'research',
      chaptersCount: 2,
    });
    expect(indexMarkupFor(project, applied)).toContain('doc-index');
  });
});

describe('methodology checker', () => {
  it('reports missing guide, unverified references and incomplete chapters', () => {
    const project = createProject({
      title: 'Test',
      major: 'Info',
      level: 'licence3',
      university: 'USTHB',
      language: 'ar',
      workType: 'research',
      chaptersCount: 2,
    });
    project.references.push({
      id: 'r1',
      author: '',
      title: 'Source',
      year: '2024',
      url: '',
      type: 'book',
      verified: false,
      notes: '',
      createdAt: '2026-11-30',
    });
    const applied = resolveStandards(profileWith([], false), catalog, 'ar');
    const findings = checkResearch(project, applied, profileWith([], false));
    const ids = findings.map((finding) => finding.id);
    expect(ids).toContain('no-guide');
    expect(ids).toContain('short-chapters');
    expect(ids).toContain('unverified-refs');
    expect(ids).toContain('incomplete-refs');
  });
});
