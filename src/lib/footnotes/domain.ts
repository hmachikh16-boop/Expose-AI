import type { ResearchLanguage } from '@shared/academic';
import type {
  Footnote,
  FootnoteSettings,
  Project,
  Reference,
} from '../projects/types';
import { createId } from '../projects/factory';

export type RepetitionKind = 'new' | 'same' | 'previous';

export interface FootnoteEntry {
  id: string;
  referenceId: string;
  number: number;
  text: string;
  chapterId: string;
}

const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function displayNumber(value: number, settings: FootnoteSettings): string {
  const raw = String(value);
  if (settings.numberFormat !== 'arabic-indic') return raw;
  return raw.replace(/\d/g, (digit) => arabicDigits[Number(digit)] ?? digit);
}

function first(value: string | undefined): string {
  return (value ?? '').trim();
}

function quotedTitle(title: string, french = false): string {
  const value = title.trim();
  if (!value) return '';
  if (/^[«"“].*[»"”]$/.test(value)) return value;
  return french ? `« ${value} »` : `«${value}»`;
}

export function formatFootnote(
  reference: Reference,
  number: number,
  settings: FootnoteSettings,
  kind: RepetitionKind,
  language: ResearchLanguage,
  page?: string,
): string {
  const n = displayNumber(number, settings);
  const pageValue = first(page) || first(reference.page);
  const pagePart = pageValue ? `، ${settings.pageLabel} ${pageValue}` : '';
  const frenchPagePart = pageValue ? `, ${settings.pageLabel} ${pageValue}` : '';
  const author = first(reference.author) || (language === 'fr' ? 'Auteur inconnu' : 'مؤلف غير معروف');
  const title = first(reference.title) || (language === 'fr' ? 'Sans titre' : 'بلا عنوان');
  const year = first(reference.year);
  const urlPart = settings.includeUrl && first(reference.url) ? ` — ${first(reference.url)}` : '';
  const webUrlPart = first(reference.url) ? ` — ${first(reference.url)}` : '';

  if (language === 'fr' || settings.style === 'french') {
    if (kind === 'previous') {
      const label =
        settings.previousRule === 'opcit' ? 'Op. cit.' : settings.previousRule === 'short' ? author : 'Ibid.';
      return `${n}. ${label}${frenchPagePart}${urlPart}`;
    }
    if (kind === 'same' && settings.repeatRule !== 'full') {
      const label = settings.repeatRule === 'ibid' ? 'Ibid.' : author;
      return `${n}. ${label}, ${quotedTitle(title, true)}${frenchPagePart}${urlPart}`;
    }
    const place = first(reference.place);
    const publisher = first(reference.publisher);
    const edition = first(reference.edition);
    if (reference.type === 'article') {
      const parts = [author, quotedTitle(title, true)];
      if (publisher) parts.push(publisher);
      if (edition) parts.push(edition);
      if (year) parts.push(year);
      return `${n}. ${parts.join(', ')}${frenchPagePart}${urlPart}`;
    }
    if (reference.type === 'thesis') {
      const parts = [author, quotedTitle(title, true)];
      if (publisher) parts.push(publisher);
      if (place) parts.push(place);
      if (year) parts.push(year);
      return `${n}. ${parts.join(', ')}${frenchPagePart}${urlPart}`;
    }
    if (reference.type === 'website') {
      const parts = [author, quotedTitle(title, true)];
      if (publisher) parts.push(publisher);
      if (year) parts.push(year);
      return `${n}. ${parts.join(', ')}${frenchPagePart}${webUrlPart}`;
    }
    const parts = [author, quotedTitle(title, true)];
    if (place || publisher) parts.push([place, publisher].filter(Boolean).join(' : '));
    if (edition) parts.push(`${settings.editionLabel} ${edition}`);
    if (year) parts.push(year);
    return `${n}. ${parts.join(', ')}${frenchPagePart}${urlPart}`;
  }

  if (kind === 'previous') {
    const label =
      settings.previousRule === 'opcit' ? 'المرجع نفسه' : settings.previousRule === 'short' ? author : 'المصدر نفسه';
    return `${n}. ${label}${pagePart}${urlPart}`;
  }
  if (kind === 'same' && settings.repeatRule !== 'full') {
    const label = settings.repeatRule === 'ibid' ? 'المصدر نفسه' : author;
    return `${n}. ${label}، ${quotedTitle(title)}${pagePart}${urlPart}`;
  }

  const place = first(reference.place);
  const publisher = first(reference.publisher);
  const edition = first(reference.edition);

  if (reference.type === 'article') {
    const parts = [author, quotedTitle(title)];
    if (publisher) parts.push(publisher);
    if (edition) parts.push(edition);
    if (year) parts.push(year);
    return `${n}. ${parts.join('، ')}${pagePart}${urlPart}`;
  }
  if (reference.type === 'thesis') {
    const parts = [author, quotedTitle(title)];
    if (publisher) parts.push(publisher);
    if (place) parts.push(place);
    if (year) parts.push(year);
    return `${n}. ${parts.join('، ')}${pagePart}${urlPart}`;
  }
  if (reference.type === 'website') {
    const parts = [author, quotedTitle(title)];
    if (publisher) parts.push(publisher);
    if (year) parts.push(year);
    return `${n}. ${parts.join('، ')}${pagePart}${webUrlPart}`;
  }

  const parts: string[] = [author, quotedTitle(title)];
  if (reference.type === 'book' && edition) parts.push(`${settings.editionLabel} ${edition}`);
  if (publisher) parts.push(publisher);
  if (place) parts.push(place);
  if (year) parts.push(year);
  return `${n}. ${parts.join('، ')}${pagePart}${urlPart}`;
}

function parse(html: string): Document {
  if (typeof DOMParser === 'undefined') {
    // Node/jsdom environments always provide DOMParser in tests; this is a guard for SSR.
    throw new Error('dom_unavailable');
  }
  return new DOMParser().parseFromString(html || '', 'text/html');
}

function serialize(document: Document): string {
  return document.body.innerHTML;
}

export function footnoteIdsInHtml(html: string): string[] {
  return Array.from(parse(html).querySelectorAll('sup[data-footnote-id]'))
    .map((element) => element.getAttribute('data-footnote-id') ?? '')
    .filter(Boolean);
}

/** Creates a footnote definition linked to a reference. The marker is inserted separately by the editor. */
export function createFootnote(referenceId: string, page = ''): Footnote {
  return { id: createId(), referenceId, page, createdAt: new Date().toISOString() };
}

export function buildFootnoteEntries(project: Project, language: ResearchLanguage): FootnoteEntry[] {
  const entries: FootnoteEntry[] = [];
  const seen = new Set<string>();
  let previousReferenceId = '';
  let number = Math.max(1, Math.round(project.footnoteSettings.startNumber || 1)) - 1;
  const chapters = [...project.chapters].sort((a, b) => a.order - b.order);

  for (const chapter of chapters) {
    const doc = parse(chapter.content);
    const markers = Array.from(doc.querySelectorAll('sup[data-footnote-id]'));
    for (const marker of markers) {
      const noteId = marker.getAttribute('data-footnote-id') ?? '';
      const referenceIdFromMarker = marker.getAttribute('data-reference-id') ?? '';
      const footnote = project.footnotes.find((item) => item.id === noteId);
      const referenceId = footnote?.referenceId || referenceIdFromMarker;
      const reference = project.references.find((item) => item.id === referenceId);
      if (!noteId || !reference) continue;

      let kind: RepetitionKind = 'new';
      if (previousReferenceId === reference.id) kind = 'previous';
      else if (seen.has(reference.id)) kind = 'same';
      seen.add(reference.id);
      previousReferenceId = reference.id;
      number += 1;

      const text =
        first(footnote?.customText) ||
        formatFootnote(
          reference,
          number,
          project.footnoteSettings,
          kind,
          language,
          footnote?.page || reference.page,
        );
      entries.push({ id: noteId, referenceId: reference.id, number, text, chapterId: chapter.id });
    }
  }

  return entries;
}

/** Rewrites markers in document order so numbers survive insertion, deletion and reordering. */
export function renumberFootnotes(project: Project): Project {
  let counter = Math.max(1, Math.round(project.footnoteSettings.startNumber || 1)) - 1;
  const usedIds = new Set<string>();
  const chapters = project.chapters.map((chapter) => {
    const doc = parse(chapter.content);
    const markers = Array.from(doc.querySelectorAll('sup[data-footnote-id]'));
    if (markers.length === 0) return chapter;
    for (const marker of markers) {
      const noteId = marker.getAttribute('data-footnote-id') ?? '';
      if (!noteId) continue;
      counter += 1;
      usedIds.add(noteId);
      marker.textContent = String(counter);
    }
    return { ...chapter, content: serialize(doc) };
  });

  return {
    ...project,
    chapters,
    footnotes: project.footnotes.filter((footnote) => usedIds.has(footnote.id)),
  };
}

export function removeFootnoteFromProject(project: Project, noteId: string): Project {
  const chapters = project.chapters.map((chapter) => {
    const doc = parse(chapter.content);
    const marker = doc.querySelector(`sup[data-footnote-id="${noteId}"]`);
    if (!marker) return chapter;
    marker.remove();
    return { ...chapter, content: serialize(doc) };
  });
  const next: Project = {
    ...project,
    chapters,
    footnotes: project.footnotes.filter((footnote) => footnote.id !== noteId),
  };
  return renumberFootnotes(next);
}

export function updateFootnotePage(project: Project, noteId: string, page: string): Project {
  return {
    ...project,
    footnotes: project.footnotes.map((footnote) =>
      footnote.id === noteId ? { ...footnote, page: page.slice(0, 100) } : footnote,
    ),
  };
}

export function buildFootnoteBibliography(project: Project, language: ResearchLanguage): string[] {
  const entries = buildFootnoteEntries(project, language);
  const ordered: Reference[] = [];
  const used = new Set<string>();
  for (const entry of entries) {
    const reference = project.references.find((item) => item.id === entry.referenceId);
    if (!reference || used.has(reference.id)) continue;
    used.add(reference.id);
    ordered.push(reference);
  }
  for (const reference of project.references) {
    if (!used.has(reference.id)) ordered.push(reference);
  }
  return ordered.map((reference, index) =>
    formatFootnote(reference, index + 1, { ...project.footnoteSettings, repeatRule: 'full', previousRule: 'short' }, 'new', language, reference.page),
  );
}
