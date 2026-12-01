import { describe, expect, it } from 'vitest';
import { markdownToHtml } from './markdown';
import { parseJsonLoose } from './generate';
import { formatFootnote } from '../footnotes/domain';
import { createFootnoteSettings } from '../projects/factory';
import { createReference } from '../projects/factory';

describe('markdown conversion', () => {
  it('converts headings, paragraphs and citation markers', () => {
    const sources = { S1: { referenceId: 'r1' } };
    const result = markdownToHtml('## Title\n\nText with [[S1|12]].', sources, 1);
    expect(result.html).toContain('<h2>Title</h2>');
    expect(result.html).toContain('Text with <sup data-footnote-id=');
    expect(result.footnotes).toHaveLength(1);
    expect(result.footnotes[0].page).toBe('12');
    expect(result.citationCount).toBe(1);
  });

  it('removes a leading section heading', () => {
    const result = markdownToHtml('## المقدمة\n\nParagraph.', {}, 1, 'المقدمة');
    expect(result.html).not.toContain('<h2>المقدمة</h2>');
    expect(result.html).toContain('<p>Paragraph.</p>');
  });

  it('drops unknown citation markers', () => {
    const result = markdownToHtml('Hello [[S9|4]].', { S1: { referenceId: 'r1' } }, 1);
    expect(result.citationCount).toBe(0);
    expect(result.html).not.toContain('[[S9');
  });
});

describe('json parsing', () => {
  it('parses fenced json', () => {
    const parsed = parseJsonLoose<{ a: number }>('```json\n{"a":42}\n```');
    expect(parsed?.a).toBe(42);
  });
});

describe('footnote formatting', () => {
  it('formats a journal article with volume and issue', () => {
    const reference = createReference({
      author: 'Bentaallah, M.',
      title: 'Microplastic assessment',
      year: '2024',
      url: 'https://doi.org/10.1016/j.test',
      type: 'article',
      verified: true,
      notes: '',
      publisher: 'Marine Pollution Bulletin',
      edition: 'المجلد 199، العدد 1',
      page: '116007',
    });
    const text = formatFootnote(reference, 1, createFootnoteSettings('ar'), 'new', 'ar');
    expect(text).toContain('«Microplastic assessment»');
    expect(text).toContain('Marine Pollution Bulletin');
    expect(text).toContain('المجلد 199، العدد 1');
    expect(text).not.toContain('الطبعة');
  });
});
