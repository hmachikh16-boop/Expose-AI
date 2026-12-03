import DOMPurify from 'dompurify';
import type { Project } from '../projects/types';
import { chapterTree } from '../projects/chapters';
import { escapeHtml } from '../projects/text';
import { formatNumber } from '../utils';

function languageName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(code) || code;
  } catch {
    return code;
  }
}

/** Reads naturally in Arabic typography: "ليسانس1" -> "ليسانس 1". */
function readableValue(value: string): string {
  return value
    .replace(/([\u0600-\u06FF])(\d)/g, '$1 $2')
    .replace(/(\d)([\u0600-\u06FF])/g, '$1 $2')
    .replace(/([A-Za-z])(\d)/g, '$1 $2')
    .replace(/(\d)([A-Za-z])/g, '$1 $2')
    .replace(/(^|\s)([a-z])/g, (_match, space: string, letter: string) => space + letter.toUpperCase());
}

/** Removes the duplicated "جامعة جامعة ..." produced by some drafts. */
function cleanUniversity(value: string): string {
  return value
    .replace(/^(\s*جامعة)\s+جامعة(?=\s|$)/u, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Strips leftover Markdown heading markers from stored rich text. */
function cleanArtifacts(html: string): string {
  return html
    .replace(/<p[^>]*>\s*#{1,6}\s*<\/p>/gi, '')
    .replace(/(<p[^>]*>)(\s*)#{1,6}\s+/gi, '$1$2')
    .replace(/(<h[1-6][^>]*>)(\s*)#{1,6}\s+/gi, '$1$2');
}

function stripDuplicateHeading(html: string, title: string): string {
  const trimmed = title.trim();
  if (!trimmed) return html;
  const escaped = escapeHtml(trimmed).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return html.replace(new RegExp(`^\\s*<p[^>]*>\\s*${escaped}\\s*</p>`, 'i'), '');
}

function safeContent(html: string): string {
  return DOMPurify.sanitize(cleanArtifacts(html || ''), {
    ADD_DATA_URI_TAGS: ['img'],
    ADD_ATTR: ['data-footnote-id', 'data-reference-id', 'data-number'],
  });
}

export interface DocumentMarkupOptions {
  includeReferences: boolean;
  includeTitlePage: boolean;
  locale?: string;
  bibliographyLabel?: string;
  styleOverrides?: string;
  indexHtml?: string;
}

/** Shared, sanitized HTML used by PDF export and the reliable print fallback. */
export function buildDocumentMarkup(project: Project, options: DocumentMarkupOptions): string {
  const {
    includeReferences,
    includeTitlePage,
    locale = 'ar-DZ',
    bibliographyLabel = 'قائمة المراجع',
  } = options;
  const dir = project.language === 'ar' ? 'rtl' : 'ltr';
  const tree = chapterTree(project.chapters);
  const chaptersHtml = tree
    .map((chapter) => {
      const sections = chapter.children
        .map(
          (section) =>
            `<div class="doc-section"><h3>${escapeHtml(section.title)}</h3>${
              section.content ? safeContent(section.content) : ''
            }</div>`,
        )
        .join('');
      const chapterContent = chapter.content
        ? stripDuplicateHeading(safeContent(chapter.content), chapter.title)
        : '';
      return `<section class="doc-chapter"><h2>${escapeHtml(chapter.title)}</h2>${chapterContent}${sections}</section>`;
    })
    .join('');

  const referenceItems = project.references
    .map((reference, index) => {
      const primary = `${reference.author} ${reference.title}`;
      const firstStrong = primary.match(/[\u0600-\u06FF]|[A-Za-z]/)?.[0] ?? '';
      const direction = /[\u0600-\u06FF]/.test(firstStrong) ? 'rtl' : 'ltr';
      const author =
        direction === 'ltr' ? reference.author.replace(/،\s*/g, ', ') : reference.author;
      const year = escapeHtml(reference.year || '—');
      const yearHtml = direction === 'ltr' ? `<span dir="ltr">(${year})</span>` : `(${year})`;
      return `<p class="doc-bibliography-item" dir="${direction}"><span class="doc-bibliography-number" dir="ltr">${formatNumber(
        index + 1,
        'en-US',
      )}.</span> ${escapeHtml(author)} ${yearHtml}. ${escapeHtml(reference.title)}.${
        reference.url ? ` ${escapeHtml(reference.url)}` : ''
      }</p>`;
    })
    .join('');
  const referencesHtml = includeReferences
    ? `<section class="doc-bibliography"><h2>${escapeHtml(
        bibliographyLabel,
      )}</h2><div class="doc-bibliography-list">${referenceItems}</div></section>`
    : '';

  const university = cleanUniversity(project.university);
  const meta = [readableValue(project.major), readableValue(project.level), languageName(project.language, locale)]
    .filter(Boolean)
    .map((value) => escapeHtml(value))
    .join(' · ');
  const titlePage = includeTitlePage
    ? `<header class="doc-title-page">
        <p class="doc-university">${escapeHtml(university)}</p>
        <h1>${escapeHtml(project.title)}</h1>
        <p class="doc-meta">${meta}</p>
        <p class="doc-date">${escapeHtml(new Date(project.updatedAt).toLocaleDateString(locale))}</p>
      </header>`
    : `<header class="doc-compact-title"><h1>${escapeHtml(project.title)}</h1></header>`;

  const safeStyle = (options.styleOverrides ?? '').replace(/[<>&]/g, '');
  const styleTag = safeStyle ? `<style>${safeStyle}</style>` : '';
  return `<article class="research-document pdf-export-root" dir="${dir}">${styleTag}${titlePage}${options.indexHtml ?? ''}${chaptersHtml}${referencesHtml}</article>`;
}

export function bibliographyPlainText(project: Project): string {
  if (project.references.length === 0) return '';
  const lines = project.references.map(
    (reference, index) =>
      `${formatNumber(index + 1, 'en-US')}. ${reference.author} (${reference.year || 'n.d.'}). ${reference.title}${
        reference.url ? `. ${reference.url}` : ''
      }`,
  );
  return lines.join('\n');
}
