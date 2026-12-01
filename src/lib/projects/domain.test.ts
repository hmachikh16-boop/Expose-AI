import { describe, expect, it } from 'vitest';
import { createProject, defaultChapterTitle, summarizeProject } from './factory';
import {
  deleteChapterCascade,
  moveSibling,
  nextOrder,
  parseOutlineMarkdown,
  rootChapters,
} from './chapters';
import { countWords, escapeHtml, guidanceToHtml, stripHtml } from './text';
import type { ProjectInput } from './types';

const input: ProjectInput = {
  title: 'Test project',
  major: 'Computer science',
  level: 'licence3',
  university: 'University of Algiers',
  language: 'ar',
  workType: 'research',
  chaptersCount: 3,
};

describe('project factory', () => {
  it('creates an introduction, requested chapters and a conclusion', () => {
    const project = createProject(input);
    expect(rootChapters(project.chapters)).toHaveLength(5);
    expect(project.chapters[0].title).toBe('المقدمة');
    expect(project.chapters[4].title).toBe('الخاتمة');
    expect(defaultChapterTitle('en', 1)).toBe('Chapter 1');
    expect(project.status).toBe('draft');
    expect(Object.keys(project.assistant.steps)).toHaveLength(9);
  });

  it('clamps the chapter count to the supported range', () => {
    const project = createProject({ ...input, chaptersCount: 99 });
    expect(rootChapters(project.chapters)).toHaveLength(14);
  });

  it('summarises word, reference and progress counts', () => {
    const project = createProject(input);
    project.chapters[1].content = `<p>${'كلمة '.repeat(50)}</p>`;
    project.references.push({
      id: 'r1',
      author: 'Author',
      title: 'Title',
      year: '2024',
      url: '',
      type: 'book',
      verified: true,
      notes: '',
      createdAt: new Date().toISOString(),
    });
    const summary = summarizeProject(project);
    expect(summary.words).toBe(50);
    expect(summary.references).toBe(1);
    expect(summary.progress).toBe(20);
  });
});

describe('chapter utilities', () => {
  it('parses markdown outlines into chapters and sections', () => {
    const parsed = parseOutlineMarkdown('## Framework\n- Concepts\n- Prior work\n## Method\n- Sample');
    expect(parsed).toEqual([
      { title: 'Framework', sections: ['Concepts', 'Prior work'] },
      { title: 'Method', sections: ['Sample'] },
    ]);
  });

  it('moves a chapter among its siblings without changing parents', () => {
    const project = createProject(input);
    const [intro, first, second] = rootChapters(project.chapters);
    const moved = moveSibling(project.chapters, second.id, 'up');
    const nextFirst = moved.find((chapter) => chapter.id === second.id);
    expect(nextFirst?.order).toBe(first.order);
    expect(nextFirst?.parentId).toBeNull();
    expect(moved.find((chapter) => chapter.id === intro.id)?.order).toBe(intro.order);
  });

  it('deletes a chapter with its sections and computes the next order', () => {
    const project = createProject(input);
    const parent = project.chapters[1];
    const child = { ...parent, id: 'child', parentId: parent.id, order: 0 };
    const chapters = [...project.chapters, child];
    expect(nextOrder(chapters, null)).toBe(project.chaptersCount + 2);
    expect(deleteChapterCascade(chapters, parent.id).some((chapter) => chapter.id === child.id)).toBe(false);
  });
});

describe('text helpers', () => {
  it('strips HTML and counts Arabic words', () => {
    expect(stripHtml('<p>مرحبا <strong>بك</strong></p>')).toBe('مرحبا بك');
    expect(countWords('مرحبا بك')).toBe(2);
  });

  it('escapes HTML before embedding guidance in the editor', () => {
    expect(escapeHtml('<script>alert(1)</script>')).not.toContain('<script>');
    const note = guidanceToHtml('نص آمن\n<br>');
    expect(note).toContain('<blockquote>');
    expect(note).not.toContain('<br>');
  });
});
