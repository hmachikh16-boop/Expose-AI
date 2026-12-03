import {
  AlignmentType,
  Document,
  FootnoteReferenceRun,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { Project } from '../projects/types';
import { chapterTree } from '../projects/chapters';
import { projectRootChapters } from '../projects/factory';
import { dataUrlToUint8Array, downloadBlob, safeFileName } from '../utils';

interface RunStyle {
  bold?: boolean;
  italics?: boolean;
  underline?: { type: 'single' };
}

type ExportRun = TextRun | FootnoteReferenceRun;

function inlineRuns(node: Node, inherited: RunStyle = {}, footnotes: Map<string, string> = new Map()): ExportRun[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    return text ? [new TextRun({ text, ...inherited })] : [];
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const element = node as Element;
  const tag = element.tagName;
  if (tag === 'SUP') {
    const noteId = element.getAttribute('data-footnote-id');
    if (noteId && footnotes.has(noteId)) {
      const noteText = footnotes.get(noteId) ?? '';
      return [
        new FootnoteReferenceRun({
          children: [new Paragraph({ children: [new TextRun({ text: noteText, size: 20 })] })],
        }),
      ];
    }
  }
  const style: RunStyle = {
    bold: inherited.bold || tag === 'STRONG' || tag === 'B',
    italics: inherited.italics || tag === 'EM' || tag === 'I',
    underline: inherited.underline || tag === 'U' ? { type: 'single' } : undefined,
  };
  if (tag === 'BR') return [new TextRun({ break: 1 })];
  return Array.from(element.childNodes).flatMap((child) => inlineRuns(child, style, footnotes));
}

function imageParagraph(src: string, rtl: boolean): Paragraph | null {
  const bytes = dataUrlToUint8Array(src);
  if (!bytes) return null;
  const type = /^data:image\/(png|jpeg|jpg|webp)/i.exec(src)?.[1]?.toLowerCase();
  const imageType = (type === 'png' ? 'png' : 'jpg') as 'png' | 'jpg';
  return new Paragraph({
    alignment: rtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
    children: [
      new ImageRun({
        data: bytes,
        transformation: { width: 430, height: 260 },
        type: imageType,
      }),
    ],
  });
}

function htmlBlocks(
  html: string,
  rtl: boolean,
  parser: DOMParser,
  footnotes: Map<string, string> = new Map(),
): Array<Paragraph | Table> {
  const doc = parser.parseFromString(html || '', 'text/html');
  const align = rtl ? AlignmentType.RIGHT : AlignmentType.LEFT;

  const convert = (nodes: ChildNode[]): Array<Paragraph | Table> => {
    const result: Array<Paragraph | Table> = [];
    nodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = (node.textContent ?? '').trim();
        if (text) result.push(new Paragraph({ alignment: align, bidirectional: rtl, children: inlineRuns(node, {}, footnotes) }));
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const element = node as Element;
      const tag = element.tagName;

      if (tag === 'P') {
        result.push(new Paragraph({ alignment: align, bidirectional: rtl, spacing: { after: 160 }, children: inlineRuns(element, {}, footnotes) }));
      } else if (tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4') {
        const level =
          tag === 'H1' ? HeadingLevel.HEADING_1 : tag === 'H2' ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
        result.push(new Paragraph({ heading: level, bidirectional: rtl, children: inlineRuns(element, {}, footnotes) }));
      } else if (tag === 'UL' || tag === 'OL') {
        Array.from(element.children).forEach((item) => {
          if (item.tagName !== 'LI') return;
          result.push(
            new Paragraph({
              alignment: align,
              bidirectional: rtl,
              bullet: { level: 0 },
              spacing: { after: 80 },
              children: inlineRuns(item),
            }),
          );
        });
      } else if (tag === 'BLOCKQUOTE') {
        result.push(
          new Paragraph({
            alignment: align,
            bidirectional: rtl,
            indent: { left: 360 },
            shading: { fill: 'F5F2FF' },
            spacing: { before: 120, after: 120 },
            children: inlineRuns(element, { italics: true }, footnotes),
          }),
        );
      } else if (tag === 'TABLE') {
        const rows = Array.from(element.querySelectorAll('tr')).map((row) =>
          new TableRow({
            children: Array.from(row.querySelectorAll('th, td')).map(
              (cell) =>
                new TableCell({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  children: [new Paragraph({ bidirectional: rtl, children: inlineRuns(cell) })],
                }),
            ),
          }),
        );
        if (rows.length > 0) {
          result.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
        }
      } else if (tag === 'IMG') {
        const paragraph = imageParagraph(element.getAttribute('src') ?? '', rtl);
        if (paragraph) result.push(paragraph);
      } else {
        result.push(...convert(Array.from(element.childNodes)));
      }
    });
    return result;
  };

  return convert(Array.from(doc.body.childNodes));
}

export interface DocxExportOptions {
  includeReferences: boolean;
  includeTitlePage: boolean;
  bibliographyLabel: string;
  applied?: {
    marginsCm?: number;
    fontSizePt?: number;
    lineSpacing?: number;
    includeIndex?: boolean;
    indexTitle?: string;
  };
  footnotes?: Array<{ id: string; text: string }>;
  footnoteBibliography?: string[];
}

export async function exportProjectDocx(project: Project, options: DocxExportOptions): Promise<void> {
  const rtl = project.language === 'ar';
  const align = rtl ? AlignmentType.RIGHT : AlignmentType.LEFT;
  const parser = new DOMParser();
  const children: Array<Paragraph | Table> = [];
  const applied = options.applied;
  const marginTwips = applied?.marginsCm ? Math.round(applied.marginsCm * 567) : undefined;
  const lineTwips = applied?.lineSpacing ? Math.round(applied.lineSpacing * 240) : 360;
  const footnoteMap = new Map((options.footnotes ?? []).map((note) => [note.id, note.text]));

  if (options.includeTitlePage) {
    children.push(
      new Paragraph({ spacing: { before: 1200 }, alignment: AlignmentType.CENTER, bidirectional: rtl, children: [new TextRun({ text: project.university, bold: true, size: 24 })] }),
      new Paragraph({ spacing: { before: 500, after: 300 }, alignment: AlignmentType.CENTER, bidirectional: rtl, children: [new TextRun({ text: project.title, bold: true, size: 40 })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, bidirectional: rtl, children: [new TextRun({ text: `${project.major} · ${project.level}`, size: 24 })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, bidirectional: rtl, children: [new TextRun({ text: new Date(project.updatedAt).toLocaleDateString(), size: 22 })] }),
      new Paragraph({ children: [new PageBreak()] }),
    );
  }

  if (applied?.includeIndex && applied.indexTitle) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment: align,
        bidirectional: rtl,
        children: [new TextRun({ text: applied.indexTitle, bold: true })],
      }),
    );
    projectRootChapters(project).forEach((chapter, index) => {
      children.push(
        new Paragraph({
          alignment: align,
          bidirectional: rtl,
          spacing: { after: 80 },
          children: [new TextRun({ text: `${index + 1}. ${chapter.title}` })],
        }),
      );
    });
    children.push(new Paragraph({ children: [new PageBreak()] }));
  }

  chapterTree(project.chapters).forEach((chapter) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment: align,
        bidirectional: rtl,
        children: [new TextRun({ text: chapter.title, bold: true })],
      }),
      ...htmlBlocks(chapter.content, rtl, parser, footnoteMap),
    );
    chapter.children.forEach((section) => {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          alignment: align,
          bidirectional: rtl,
          children: [new TextRun({ text: section.title, bold: true })],
        }),
        ...htmlBlocks(section.content, rtl, parser, footnoteMap),
      );
    });
  });

  if (options.includeReferences && project.references.length > 0) {
    children.push(
      new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: align, bidirectional: rtl, children: [new TextRun({ text: options.bibliographyLabel, bold: true })] }),
    );
    const bibliography = options.footnoteBibliography?.length
      ? options.footnoteBibliography
      : project.references.map(
          (reference) =>
            `${reference.author} (${reference.year || '—'}). ${reference.title}${reference.url ? `. ${reference.url}` : ''}`,
        );
    bibliography.forEach((line, index) => {
      children.push(
        new Paragraph({
          alignment: align,
          bidirectional: rtl,
          spacing: { after: 120 },
          children: [
            new TextRun({ text: line }),
            ...(project.references[index]?.verified === false ? [new TextRun({ text: ' —', color: 'B45309' })] : []),
          ],
        }),
      );
    });
  }

  const document = new Document({
    creator: 'Exposé AI',
    title: project.title,
    description: 'Exposé AI academic work export',
    styles: {
      default: {
        document: {
          run: { font: 'Arial', size: applied?.fontSizePt ? Math.round(applied.fontSizePt * 2) : 24 },
          paragraph: { spacing: { line: lineTwips } },
        },
      },
    },
    sections: [
      {
        properties: marginTwips
          ? {
              page: {
                margin: {
                  top: marginTwips,
                  right: marginTwips,
                  bottom: marginTwips,
                  left: marginTwips,
                },
              },
            }
          : {},
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(document);
  await downloadBlob(blob, safeFileName(project.title, 'docx'));
}
