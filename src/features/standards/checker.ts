import type { Project } from '../../lib/projects/types';
import { countWords, stripHtml } from '../../lib/projects/text';
import { projectRootChapters } from '../../lib/projects/factory';
import type { AppliedStandards, CheckFinding, StandardsProfile } from './types';

const citationPattern = /\([^)]{2,100}(?:19|20)\d{2}[^)]*\)/u;

export function checkResearch(
  project: Project,
  applied: AppliedStandards,
  profile: StandardsProfile | null,
): CheckFinding[] {
  const findings: CheckFinding[] = [];
  const selection = profile?.selection;
  const hasSelection = Boolean(
    selection &&
      (selection.universityId || selection.facultyId || selection.departmentId || selection.majorId ||
        selection.customUniversity || selection.customFaculty || selection.customDepartment || selection.customMajor),
  );

  if (!hasSelection) {
    findings.push({
      id: 'no-institution',
      severity: 'info',
      messageKey: 'standards.check.noInstitution',
      fixKey: 'standards.fix.selectInstitution',
      tab: 'standards',
    });
  }

  if (!profile?.guide) {
    findings.push({
      id: 'no-guide',
      severity: 'warning',
      messageKey: 'standards.check.noGuide',
      fixKey: 'standards.fix.uploadGuide',
      tab: 'standards',
    });
  }

  const unconfirmed = (profile?.rules ?? []).filter(
    (rule) => rule.origin === 'institution-guide' && !rule.confirmedByStudent,
  ).length;
  if (unconfirmed > 0) {
    findings.push({
      id: 'unconfirmed-rules',
      severity: 'warning',
      messageKey: 'standards.check.unconfirmedRules',
      params: { count: unconfirmed },
      fixKey: 'standards.fix.confirmRules',
      tab: 'standards',
    });
  }

  const roots = projectRootChapters(project);
  const shortChapters = roots.filter((chapter) => countWords(stripHtml(chapter.content)) < 40);
  if (shortChapters.length > 0) {
    findings.push({
      id: 'short-chapters',
      severity: 'warning',
      messageKey: 'standards.check.shortChapters',
      params: { count: shortChapters.length, chapter: shortChapters[0]?.title ?? '' },
      fixKey: 'standards.fix.expandChapter',
      tab: 'editor',
    });
  }

  const unverified = project.references.filter((reference) => !reference.verified).length;
  if (unverified > 0) {
    findings.push({
      id: 'unverified-refs',
      severity: 'warning',
      messageKey: 'standards.check.unverifiedRefs',
      params: { count: unverified },
      fixKey: 'standards.fix.verifyReferences',
      tab: 'references',
    });
  }

  const incomplete = project.references.filter(
    (reference) => !reference.author.trim() || !reference.title.trim() || !reference.year.trim(),
  ).length;
  if (incomplete > 0) {
    findings.push({
      id: 'incomplete-refs',
      severity: 'error',
      messageKey: 'standards.check.incompleteRefs',
      params: { count: incomplete },
      fixKey: 'standards.fix.completeReferences',
      tab: 'references',
    });
  }

  const content = project.chapters.map((chapter) => chapter.content).join('\n');
  if (project.references.length > 0 && !citationPattern.test(stripHtml(content))) {
    findings.push({
      id: 'no-citations',
      severity: 'warning',
      messageKey: 'standards.check.noCitations',
      fixKey: 'standards.fix.addCitations',
      tab: 'editor',
    });
  }

  if (!project.university.trim() || !project.major.trim()) {
    findings.push({
      id: 'cover-meta',
      severity: 'warning',
      messageKey: 'standards.check.coverMeta',
      fixKey: 'standards.fix.openSettings',
      tab: 'standards',
    });
  }

  if (!applied.hasInstitutionRules) {
    findings.push({
      id: 'general-only',
      severity: 'info',
      messageKey: 'standards.check.generalOnly',
      fixKey: 'standards.fix.generalNotice',
      tab: 'standards',
    });
  }

  if (applied.includeIndex) {
    findings.push({
      id: 'index-applied',
      severity: 'info',
      messageKey: 'standards.check.indexApplied',
      fixKey: 'standards.fix.indexNotice',
      tab: 'export',
    });
  }

  return findings;
}
