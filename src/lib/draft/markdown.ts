import type { Footnote } from '../projects/types';
import { createId, nowIso } from '../projects/factory';
import { escapeHtml } from '../projects/text';

export interface CitationTarget {
  referenceId: string;
}

export type CitationSourceMap = Record<string, CitationTarget>;

export interface MarkdownConversion {
  html: string;
  footnotes: Footnote[];
  nextNumber: number;
  citedReferenceIds: string[];
  citationCount: number;
}

function normalizeHeading(value: string): string {
  return value
    .replace(/[#*_«»:：\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingSectionHeading(markdown: string, sectionTitle: string): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const firstIndex = lines.findIndex((line) => line.trim().length > 0);
  if (firstIndex < 0) return markdown;
  const match = lines[firstIndex].trim().match(/^#{1,4}\s+(.+)$/);
  if (!match) return markdown;
  const heading = normalizeHeading(match[1]);
  const title = normalizeHeading(sectionTitle);
  if (!heading || !title) return markdown;
  if (heading === title || heading.includes(title) || title.includes(heading)) {
    lines.splice(firstIndex, 1);
    return lines.join('\n');
  }
  return markdown;
}

function sanitizePage(value: string | undefined): string {
  if (!value) return '';
  return value
    .replace(/^(?:pp?\.?|ص\.?|الصفحة)\s*/i, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 40);
}

/** Converts the model's markdown to editor-safe HTML and turns [[S1|12]] into real footnote markers. */
export function markdownToHtml(
  markdown: string,
  sources: CitationSourceMap,
  startNumber: number,
  sectionTitle = '',
): MarkdownConversion {
  const footnotes: Footnote[] = [];
  const citedReferenceIds: string[] = [];
  let number = Math.max(1, Math.round(startNumber || 1));
  let citationCount = 0;

  const inline = (raw: string): string => {
    let text = escapeHtml(raw);
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');
    text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    text = text.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).،؛:]|$)/g, '$1<em>$2</em>');
    text = text.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).،؛:]|$)/g, '$1<em>$2</em>');
    text = text.replace(/\[\[([SW]\d+)(?:\s*\|\s*([^\]]{1,60}))?\]\]/gi, (_match, key: string, page?: string) => {
      const target = sources[key.toUpperCase()];
      if (!target) return '';
      const noteId = createId();
      footnotes.push({
        id: noteId,
        referenceId: target.referenceId,
        page: sanitizePage(page),
        createdAt: nowIso(),
      });
      citedReferenceIds.push(target.referenceId);
      citationCount += 1;
      const current = number;
      number += 1;
      return `<sup data-footnote-id="${noteId}" data-reference-id="${target.referenceId}" data-number="${current}">${current}</sup>`;
    });
    text = text.replace(/\[\[[^\]]*\]\]/g, '');
    return text;
  };

  const lines = stripLeadingSectionHeading(markdown, sectionTitle)
    .replace(/\r\n?/g, '\n')
    .split('\n');
  const blocks: string[] = [];
  let paragraph: string[] = [];
  let list: { type: 'ul' | 'ol'; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const content = inline(paragraph.join(' ').trim());
    if (content) blocks.push(`<p>${content}</p>`);
    paragraph = [];
  };

  const flushList = () => {
    if (!list || list.items.length === 0) {
      list = null;
      return;
    }
    const items = list.items.map((item) => `<li>${inline(item)}</li>`).join('');
    blocks.push(`<${list.type}>${items}</${list.type}>`);
    list = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (/^```/.test(line) || /^-{3,}$/.test(line) || /^\*{3,}$/.test(line)) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = Math.min(4, Math.max(2, heading[1].length));
      blocks.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }

    const bullet = line.match(/^[-*+]\s+(.+)$/);
    if (bullet) {
      flushParagraph();
      if (!list || list.type !== 'ul') {
        flushList();
        list = { type: 'ul', items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }

    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (ordered) {
      flushParagraph();
      if (!list || list.type !== 'ol') {
        flushList();
        list = { type: 'ol', items: [] };
      }
      list.items.push(ordered[1]);
      continue;
    }

    const quote = line.match(/^>\s?(.*)$/);
    if (quote) {
      flushParagraph();
      flushList();
      const content = inline(quote[1]);
      if (content) blocks.push(`<blockquote><p>${content}</p></blockquote>`);
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();

  return {
    html: blocks.join(''),
    footnotes,
    nextNumber: number,
    citedReferenceIds,
    citationCount,
  };
}
