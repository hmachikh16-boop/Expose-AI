import type { ResearchLanguage } from '@shared/academic';
import type { Project } from '../../lib/projects/types';
import { projectRootChapters } from '../../lib/projects/factory';
import { escapeHtml } from '../../lib/projects/text';
import { parseLineSpacing } from './extractRules';
import type {
  AppliedStandards,
  EffectiveRule,
  StandardRule,
  StandardsCatalog,
  StandardsProfile,
  StructuredRuleFields,
} from './types';
import { localized } from './types';

const indexTitles: Record<ResearchLanguage, string> = {
  ar: 'فهرس المحتويات',
  fr: 'Table des matières',
  en: 'Table of contents',
};

export function generalRulesToRules(catalog: StandardsCatalog): StandardRule[] {
  return catalog.generalRules.map((rule) => ({
    id: rule.id,
    category: rule.category,
    value: rule.value,
    note: rule.note,
    origin: 'general',
    capturedAt: catalog.updatedAt || new Date(0).toISOString(),
    confirmedByStudent: false,
    structured: rule.structured ?? undefined,
  }));
}

function isActiveInstitutionRule(rule: StandardRule): boolean {
  return rule.origin !== 'general' && rule.confirmedByStudent;
}

function numericFields(rule: StandardRule): StructuredRuleFields {
  const structured = { ...(rule.structured ?? {}) };
  const raw = localized(typeof rule.value === 'string' ? rule.value : rule.value, 'ar');
  if (!structured.marginsCm) {
    const margin = raw.match(/(\d+(?:[.,]\d+)?)\s*(cm|mm|سم|مم)/iu);
    if (margin) {
      const value = Number(margin[1].replace(',', '.'));
      const unit = (margin[2] ?? '').toLowerCase();
      if (Number.isFinite(value) && value > 0 && value < 10) {
        structured.marginsCm = unit.startsWith('mm') || unit === 'مم' ? value / 10 : value;
      }
    }
  }
  if (!structured.fontSizePt) {
    const font = raw.match(/(\d{1,2})\s*(pt|نقطة)/iu);
    if (font) structured.fontSizePt = Number(font[1]);
  }
  if (!structured.lineSpacing) {
    const spacing = parseLineSpacing(raw);
    if (spacing !== undefined) structured.lineSpacing = spacing;
  }
  if (!structured.citationStyle) {
    const style = raw.match(/\b(APA|MLA|Chicago|Vancouver|ISO\s*690)\b/iu);
    if (style) structured.citationStyle = style[0].toUpperCase().replace(/\s+/g, ' ');
  }
  if (structured.includeIndex === undefined && rule.category === 'index') {
    if (/(إلزام|مطلوب|يجب|obligatoire|required|must)/iu.test(raw)) structured.includeIndex = true;
  }
  return structured;
}

/** Merges general rules with student-confirmed rules from an uploaded guide. */
export function resolveStandards(
  profile: StandardsProfile | null,
  catalog: StandardsCatalog,
  language: ResearchLanguage,
): AppliedStandards {
  const general = generalRulesToRules(catalog);
  const institutional = (profile?.rules ?? []).filter(isActiveInstitutionRule);
  const effective: EffectiveRule[] = [
    ...general.map((rule) => ({
      ...rule,
      effectiveValue: localized(rule.value, language),
      sourceLabel: 'general' as const,
    })),
    ...institutional.map((rule) => ({
      ...rule,
      effectiveValue: localized(rule.value, language),
      sourceLabel: rule.origin === 'user' ? ('user' as const) : ('institution' as const),
    })),
  ];

  const applied: AppliedStandards = {
    rules: effective,
    includeIndex: false,
    hasInstitutionRules: institutional.length > 0,
    guideUploaded: Boolean(profile?.guide),
  };

  for (const rule of institutional) {
    const structured = numericFields(rule);
    if (rule.category === 'margins' && structured.marginsCm) applied.marginsCm = structured.marginsCm;
    if (rule.category === 'typography') {
      if (structured.fontSizePt) applied.fontSizePt = structured.fontSizePt;
      if (structured.lineSpacing) applied.lineSpacing = structured.lineSpacing;
    }
    if (rule.category === 'index' && structured.includeIndex !== undefined) {
      applied.includeIndex = structured.includeIndex;
    }
    if (rule.category === 'references' && structured.citationStyle) {
      applied.citationStyleLabel = structured.citationStyle;
    }
  }

  if (applied.marginsCm === undefined) {
    const generalMargin = general.find((rule) => rule.category === 'margins')?.structured?.marginsCm;
    if (generalMargin) applied.marginsCm = generalMargin;
  }
  if (applied.fontSizePt === undefined) {
    const generalFont = general.find((rule) => rule.category === 'typography')?.structured;
    if (generalFont?.fontSizePt) applied.fontSizePt = generalFont.fontSizePt;
    if (generalFont?.lineSpacing) applied.lineSpacing = generalFont.lineSpacing;
  }
  if (applied.lineSpacing === undefined) {
    applied.lineSpacing = general.find((rule) => rule.category === 'typography')?.structured?.lineSpacing;
  }

  if (applied.includeIndex) applied.indexTitle = indexTitles[language];
  return applied;
}

export function rulesForCategory(rules: EffectiveRule[], category: EffectiveRule['category']): EffectiveRule[] {
  return rules.filter((rule) => rule.category === category);
}

export function styleOverridesFor(applied: AppliedStandards): string {
  const declarations: string[] = [];
  if (applied.marginsCm) {
    const pixels = Math.round(applied.marginsCm * 37.8);
    declarations.push(`.pdf-export-root { padding: ${pixels}px ${pixels}px; }`);
  }
  if (applied.fontSizePt) {
    declarations.push(`.research-document { font-size: ${(applied.fontSizePt * 4 / 3).toFixed(1)}px; }`);
  }
  if (applied.lineSpacing) {
    declarations.push(`.research-document { line-height: ${applied.lineSpacing}; }`);
  }
  return declarations.join('\n');
}

export function indexMarkupFor(project: Project, applied: AppliedStandards): string {
  if (!applied.includeIndex || !applied.indexTitle) return '';
  const items = projectRootChapters(project)
    .map((chapter) => `<li>${escapeHtml(chapter.title)}</li>`)
    .join('');
  return `<section class="doc-index"><h2>${escapeHtml(applied.indexTitle)}</h2><ol>${items}</ol></section>`;
}
