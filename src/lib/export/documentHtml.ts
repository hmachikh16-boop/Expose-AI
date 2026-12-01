import DOMPurify from 'dompurify';
import type { Project } from '../projects/types';
import { chapterTree } from '../projects/chapters';
import { escapeHtml } from '../projects/text';
import { formatNumber } from '../utils';

function safeContent(html: string): string {
  return DOMPurify.sanitize(html || '', {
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
      return `<section class="doc-chapter"><h2>${escapeHtml(chapter.title)}</h2>${
        chapter.content ? safeContent(chapter.content) : ''
      }${sections}</section>`;
    })
    .join('');

  const referencesHtml = includeReferences
    ? `<section class="doc-bibliography"><h2>${escapeHtml(bibliographyLabel)}</h2><ol>${project.references
        .map(
          (reference) =>
            `<li class="doc-bibliography-item">${escapeHtml(reference.author)} (${escapeHtml(
              reference.year || '—',
            )}). ${escapeHtml(reference.title)}.${
              reference.url ? ` ${escapeHtml(reference.url)}` : ''
            }</li>`,
        )
        .join('')}</ol></section>`
    : '';

  const titlePage = includeTitlePage
    ? `<header class="doc-title-page">
        <p class="doc-university">${escapeHtml(project.university)}</p>
        <h1>${escapeHtml(project.title)}</h1>
        <p class="doc-meta">${escapeHtml(project.major)} · ${escapeHtml(project.level)} · ${escapeHtml(
          project.language,
        )}</p>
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
