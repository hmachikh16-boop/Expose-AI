import { describe, expect, it } from 'vitest';
import { createFootnoteSettings, createProject } from '../projects/factory';
import type { Project, Reference } from '../projects/types';
import {
  buildFootnoteBibliography,
  buildFootnoteEntries,
  formatFootnote,
  removeFootnoteFromProject,
  renumberFootnotes,
} from './domain';

function ref(id: string, author: string): Reference {
  return {
    id,
    author,
    title: `Title ${author}`,
    year: '2024',
    url: '',
    type: 'book',
    verified: true,
    notes: '',
    publisher: 'Dar Al-Ilm',
    place: 'Algiers',
    edition: '2',
    page: '12',
    createdAt: '2026-01-01',
  };
}

function projectWithNotes(): Project {
  const project = createProject({
    title: 'Footnote test',
    major: 'Info',
    level: 'licence3',
    university: 'USTHB',
    language: 'ar',
    workType: 'research',
    chaptersCount: 1,
  });
  project.references = [ref('r1', 'Doe'), ref('r2', 'Smith')];
  project.footnotes = [
    { id: 'n1', referenceId: 'r1', page: '12', createdAt: '2026-01-01' },
    { id: 'n2', referenceId: 'r2', page: '30', createdAt: '2026-01-01' },
    { id: 'n3', referenceId: 'r1', page: '45', createdAt: '2026-01-01' },
  ];
  project.chapters[0].content =
    '<p>First<sup data-footnote-id="n1" data-reference-id="r1">1</sup> and second<sup data-footnote-id="n2" data-reference-id="r2">2</sup>.</p>';
  project.chapters[1].content =
    '<p>Repeat<sup data-footnote-id="n3" data-reference-id="r1">3</sup>.</p>';
  return project;
}

describe('footnote formatting', () => {
  it('formats full Arabic and French notes with all reference fields', () => {
    const settings = createFootnoteSettings('ar');
    const arabic = formatFootnote(ref('r1', 'Doe'), 1, settings, 'new', 'ar');
    expect(arabic).toContain('١.');
    expect(arabic).toContain('Doe');
    expect(arabic).toContain('Dar Al-Ilm');
    expect(arabic).toContain('Algiers');
    expect(arabic).toContain('ص. 12');

    const french = formatFootnote(ref('r1', 'Doe'), 2, createFootnoteSettings('fr'), 'new', 'fr');
    expect(french).toContain('2.');
    expect(french).toContain('Algiers : Dar Al-Ilm');
    expect(french).toContain('p. 12');
  });

  it('distinguishes a repeated reference from the immediately previous one', () => {
    const settings = createFootnoteSettings('fr');
    const previous = formatFootnote(ref('r1', 'Doe'), 2, settings, 'previous', 'fr');
    const repeated = formatFootnote(ref('r1', 'Doe'), 3, settings, 'same', 'fr');
    expect(previous).toContain('Ibid.');
    expect(repeated).toContain('Doe');
    expect(repeated).toContain('Title Doe');
    expect(repeated).not.toContain('Ibid.');
  });
});

describe('footnote entries and numbering', () => {
  it('keeps document order across chapters and links notes to references', () => {
    const project = projectWithNotes();
    const entries = buildFootnoteEntries(project, 'ar');
    expect(entries.map((entry) => entry.number)).toEqual([1, 2, 3]);
    expect(entries.map((entry) => entry.referenceId)).toEqual(['r1', 'r2', 'r1']);
    expect(entries[2].text).toContain('٣.');
  });

  it('renumbers after a note is deleted', () => {
    const project = projectWithNotes();
    const after = removeFootnoteFromProject(project, 'n1');
    expect(after.footnotes.map((note) => note.id)).toEqual(['n2', 'n3']);
    expect(after.chapters[0].content).not.toContain('data-footnote-id="n1"');
    expect(after.chapters[0].content).toContain('>1<');
    const entries = buildFootnoteEntries(after, 'ar');
    expect(entries.map((entry) => entry.number)).toEqual([1, 2]);
  });

  it('renumbers notes moved to a later chapter', () => {
    const project = projectWithNotes();
    const moved = renumberFootnotes({
      ...project,
      chapters: [
        { ...project.chapters[1], order: 0 },
        { ...project.chapters[0], order: 1 },
        ...project.chapters.slice(2),
      ],
    });
    const entries = buildFootnoteEntries(moved, 'ar');
    expect(entries.map((entry) => entry.referenceId)).toEqual(['r1', 'r1', 'r2']);
    expect(entries.map((entry) => entry.number)).toEqual([1, 2, 3]);
  });

  it('builds a unique bibliography ordered by first citation', () => {
    const bibliography = buildFootnoteBibliography(projectWithNotes(), 'ar');
    expect(bibliography).toHaveLength(2);
    expect(bibliography[0]).toContain('Doe');
    expect(bibliography[1]).toContain('Smith');
  });
});
