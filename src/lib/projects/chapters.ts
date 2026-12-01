import type { Chapter, ChapterTreeNode } from './types';

export function sortChapters(chapters: Chapter[]): Chapter[] {
  return [...chapters].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export function rootChapters(chapters: Chapter[]): Chapter[] {
  return sortChapters(chapters.filter((chapter) => chapter.parentId === null));
}

export function sectionsOf(chapters: Chapter[], parentId: string): Chapter[] {
  return sortChapters(chapters.filter((chapter) => chapter.parentId === parentId));
}

export function chapterTree(chapters: Chapter[]): ChapterTreeNode[] {
  return rootChapters(chapters).map((chapter) => ({
    ...chapter,
    children: sectionsOf(chapters, chapter.id),
  }));
}

export function nextOrder(chapters: Chapter[], parentId: string | null): number {
  const siblings = chapters.filter((chapter) => chapter.parentId === parentId);
  return siblings.length === 0 ? 0 : Math.max(...siblings.map((chapter) => chapter.order)) + 1;
}

/** Moves a chapter/section one position among its siblings. */
export function moveSibling(
  chapters: Chapter[],
  id: string,
  direction: 'up' | 'down',
): Chapter[] {
  const target = chapters.find((chapter) => chapter.id === id);
  if (!target) return chapters;
  const siblings = sortChapters(chapters.filter((chapter) => chapter.parentId === target.parentId));
  const index = siblings.findIndex((chapter) => chapter.id === id);
  const swapIndex = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || swapIndex < 0 || swapIndex >= siblings.length) return chapters;

  const other = siblings[swapIndex];
  const targetOrder = target.order;
  return chapters.map((chapter) => {
    if (chapter.id === target.id) return { ...chapter, order: other.order };
    if (chapter.id === other.id) return { ...chapter, order: targetOrder };
    return chapter;
  });
}

export function deleteChapterCascade(chapters: Chapter[], id: string): Chapter[] {
  const directSections = chapters.filter((chapter) => chapter.parentId === id).map((chapter) => chapter.id);
  const ids = new Set([id, ...directSections]);
  return chapters.filter((chapter) => !ids.has(chapter.id));
}

/** Turns a markdown outline (## chapter / - section) into chapter-tree additions. */
export interface ParsedOutlineChapter {
  title: string;
  sections: string[];
}

export function parseOutlineMarkdown(markdown: string): ParsedOutlineChapter[] {
  const lines = markdown.split(/\r?\n/);
  const chapters: ParsedOutlineChapter[] = [];
  let current: ParsedOutlineChapter | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const heading = line.match(/^#{1,3}\s+(.+)$/);
    if (heading) {
      const title = cleanOutlineTitle(heading[1]);
      if (title) {
        current = { title, sections: [] };
        chapters.push(current);
      }
      continue;
    }

    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (bullet && current) {
      const section = cleanOutlineTitle(bullet[1]);
      // Ignore pure annotations / descriptions when they are too long to be a heading.
      if (section && section.length <= 120) current.sections.push(section);
      continue;
    }

    // Support plain "Chapter 1: ..." lines without markdown markers.
    const labelled = line.match(
      /^(?:الفصل|المحور|Chapitre|Chapter|Partie|Part|Section)\s+[\p{L}\p{N}]+.{0,100}$/u,
    );
    if (labelled && !line.startsWith('>')) {
      const title = cleanOutlineTitle(line);
      if (title) {
        current = { title, sections: [] };
        chapters.push(current);
      }
    }
  }

  return chapters
    .map((chapter) => ({
      title: chapter.title,
      sections: chapter.sections.filter(
        (section, index, all) => all.indexOf(section) === index && section !== chapter.title,
      ),
    }))
    .filter((chapter) => chapter.title.length > 0);
}

function cleanOutlineTitle(title: string): string {
  return title
    .replace(/[*_`]/g, '')
    .replace(/^\d+\s*[-.)]\s*/, '')
    .replace(/^(?:الفصل|المحور|Chapitre|Chapter|Partie|Part|Section)\s+[\p{L}\p{N}]+\s*[:：\-–—]?\s*/iu, '')
    .replace(/^[:：\-–—]+\s*/, '')
    .trim()
    .slice(0, 180);
}
