import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import type { Project } from '../projects/types';
import { buildDocumentMarkup, type DocumentMarkupOptions } from './documentHtml';
import { downloadBlob, safeFileName } from '../utils';

export interface PdfExportOptions extends DocumentMarkupOptions {
  footnotes?: Array<{ id: string; text: string }>;
  footnoteDirection?: 'rtl' | 'ltr';
}

const PAGE_WIDTH_MM = 210;
const PAGE_HEIGHT_MM = 297;
const BASE_FOOTNOTE_BAND_MM = 34;
const MAX_FOOTNOTE_BAND_MM = 92;
const FOOTNOTE_FONT_CSS = 12;
const FOOTNOTE_MIN_FONT_CSS = 9.5;
const FOOTNOTE_LINE_HEIGHT = 1.65;
const FOOTNOTE_NOTE_GAP_CSS = 3;
const FOOTNOTE_RULE_GAP_MM = 6;
const FOOTNOTE_TEXT_GAP_MM = 4;
const FOOTNOTE_BOTTOM_MM = 10;
const FOOTNOTE_CUSHION_MM = 2;
const CUT_SEARCH_CSS = 120;
const HEADING_KEEP_CSS = 26;
const INK_THRESHOLD = 240;

interface PositionedNote {
  id: string;
  text: string;
  y: number;
  page: number;
}

interface HeadingBox {
  top: number;
  bottom: number;
}

interface PageFootnotes {
  notes: PositionedNote[];
  fontSize: number;
  heightCss: number;
  bandMm: number;
}

function buildFootnoteFooter(
  direction: 'rtl' | 'ltr',
  widthCss: number,
  notes: PositionedNote[],
  fontSize: number,
): HTMLElement {
  const footer = document.createElement('div');
  footer.setAttribute('dir', direction);
  footer.style.cssText = [
    'display:flex',
    'flex-direction:column',
    `gap:${FOOTNOTE_NOTE_GAP_CSS}px`,
    `width:${widthCss}px`,
    `font-family:'IBM Plex Sans Arabic','Segoe UI',Arial,sans-serif`,
    `font-size:${fontSize}px`,
    `line-height:${FOOTNOTE_LINE_HEIGHT}`,
    'color:#262135',
  ].join(';');
  for (const note of notes) {
    const paragraph = document.createElement('p');
    paragraph.textContent = note.text;
    // Arabic notes stay RTL; notes that quote Latin sources read better as LTR,
    // where parentheses and quotes around English titles keep their shape.
    const hasLatin = /[A-Za-z]/.test(note.text);
    const hasArabic = /[\u0600-\u06FF]/.test(note.text);
    const noteDirection = hasLatin ? 'ltr' : hasArabic ? 'rtl' : direction;
    paragraph.setAttribute('dir', noteDirection);
    paragraph.style.cssText = 'margin:0;text-align:start;overflow-wrap:anywhere;';
    footer.appendChild(paragraph);
  }
  return footer;
}

function rowIsBlank(data: Uint8ClampedArray, offset: number, width: number): boolean {
  for (let x = 0; x < width; x += 1) {
    const index = offset + x * 4;
    if (data[index + 3] < 8) continue;
    if (
      data[index] < INK_THRESHOLD ||
      data[index + 1] < INK_THRESHOLD ||
      data[index + 2] < INK_THRESHOLD
    ) {
      return false;
    }
  }
  return true;
}

/** Lowest fully-white pixel row between `from` and `to` (both in canvas pixels). */
function findBlankRow(
  context: CanvasRenderingContext2D,
  width: number,
  from: number,
  to: number,
): number | null {
  const top = Math.max(0, Math.floor(to));
  const bottom = Math.min(context.canvas.height - 1, Math.floor(from));
  if (bottom < top) return null;
  const band = context.getImageData(0, top, width, bottom - top + 1).data;
  const rowBytes = width * 4;
  for (let row = bottom - top; row >= 0; row -= 1) {
    if (rowIsBlank(band, row * rowBytes, width)) return top + row;
  }
  return null;
}

function contentSliceForBand(canvasWidth: number, bandMm: number): number {
  return Math.max(1, Math.floor((canvasWidth * (PAGE_HEIGHT_MM - bandMm)) / PAGE_WIDTH_MM));
}

function assignNotes(
  notes: Array<{ id: string; text: string; y: number }>,
  breaks: number[],
  scale: number,
): PositionedNote[][] {
  const pages = Array.from({ length: Math.max(0, breaks.length - 1) }, () => [] as PositionedNote[]);
  for (const note of notes) {
    const y = note.y * scale;
    let page = pages.length - 1;
    for (let index = 0; index < breaks.length - 1; index += 1) {
      if (y >= breaks[index] && y < breaks[index + 1]) {
        page = index;
        break;
      }
    }
    if (page >= 0 && pages[page]) pages[page].push({ ...note, y, page });
  }
  for (const page of pages) page.sort((a, b) => a.y - b.y);
  return pages;
}

/**
 * Cuts the canvas at blank scanlines instead of at a fixed height, so that
 * paragraphs and headings are never sliced in half at the page boundary.
 * Each page keeps a bottom band sized to the footnotes assigned to it.
 * Falls back to exact slices when pixel access is unavailable (tainted canvas).
 */
function computePageBreaks(
  canvas: HTMLCanvasElement,
  scale: number,
  headings: HeadingBox[],
  blocks: HeadingBox[],
  bandsMm: number[],
): number[] {
  const breaks = [0];
  const context = canvas.getContext('2d', { willReadFrequently: true });
  let start = 0;
  let pageIndex = 0;

  while (start < canvas.height - 1) {
    const bandMm = bandsMm[pageIndex] ?? BASE_FOOTNOTE_BAND_MM;
    const contentSlice = contentSliceForBand(canvas.width, bandMm);
    const nominal = Math.min(canvas.height, start + contentSlice);
    if (nominal >= canvas.height) {
      breaks.push(canvas.height);
      break;
    }

    let cut = nominal;
    const floor = Math.max(start + 1, start + Math.round(contentSlice * 0.55));

    if (context && nominal - floor > 8) {
      try {
        const searchTo = Math.max(floor, nominal - Math.round(CUT_SEARCH_CSS * scale));
        let candidate = findBlankRow(context, canvas.width, nominal, searchTo) ?? nominal;

        const moveAbove = (top: number): number => {
          const blockFloor = Math.max(floor, Math.floor(top - 2 * scale));
          return (
            findBlankRow(
              context,
              canvas.width,
              blockFloor,
              Math.max(floor, blockFloor - Math.round(CUT_SEARCH_CSS * scale)),
            ) ?? blockFloor
          );
        };

        // Never split a bibliography entry across two pages.
        for (const block of blocks) {
          if (block.top < start) continue;
          if (candidate > block.top && candidate < block.bottom - scale) {
            candidate = moveAbove(block.top);
            break;
          }
        }

        // Keep a heading together with the first lines that follow it.
        for (const heading of headings) {
          if (heading.top < start) continue;
          if (candidate > heading.top && candidate <= heading.bottom + HEADING_KEEP_CSS * scale) {
            candidate = moveAbove(heading.top);
            break;
          }
        }

        cut = Math.max(start + 1, Math.min(candidate, canvas.height - 1));
      } catch {
        cut = nominal;
      }
    }

    breaks.push(cut);
    start = cut;
    pageIndex += 1;
    if (breaks.length > 1000) {
      breaks.push(canvas.height);
      break;
    }
  }

  if (breaks[breaks.length - 1] !== canvas.height) breaks.push(canvas.height);
  return breaks;
}

/**
 * Rasterises the document so Arabic shaping and RTL layout are preserved.
 * Footnotes are measured in the DOM, assigned to the page containing their
 * marker, then drawn in the reserved bottom band of that page.
 */
export async function exportProjectPdf(project: Project, options: PdfExportOptions): Promise<void> {
  const loadFonts = async () => {
    if (!document.fonts) return;
    try {
      await Promise.all([
        document.fonts.load('400 16px "IBM Plex Sans Arabic"'),
        document.fonts.load('700 16px "IBM Plex Sans Arabic"'),
      ]);
    } catch {
      // Font loading is best effort; the export falls back to system fonts.
    }
    await document.fonts.ready;
  };

  await loadFonts();

  const host = document.createElement('div');
  host.innerHTML = buildDocumentMarkup(project, options);
  const root = host.firstElementChild as HTMLElement | null;
  if (!root) throw new Error('empty_document');
  document.body.appendChild(root);
  await loadFonts();

  let measureHost: HTMLDivElement | null = null;

  try {
    const footnoteTexts = new Map((options.footnotes ?? []).map((note) => [note.id, note.text]));
    const rootRect = root.getBoundingClientRect();
    const rootStyle = window.getComputedStyle(root);
    const paddingLeft = Number.parseFloat(rootStyle.paddingLeft) || 0;
    const paddingRight = Number.parseFloat(rootStyle.paddingRight) || 0;
    // Browsers cap canvas dimensions. Long documents must be rasterised at a
    // lower scale or html2canvas silently returns a blank canvas.
    const cssWidth = Math.max(1, root.scrollWidth);
    const cssHeight = Math.max(1, root.scrollHeight);
    const contentWidth = Math.max(120, cssWidth - paddingLeft - paddingRight);
    const scale = Math.max(
      0.4,
      Math.min(2.5, 60_000 / cssHeight, 60_000 / cssWidth, Math.sqrt(60_000_000 / (cssWidth * cssHeight))),
    );
    const mmPerCss = PAGE_WIDTH_MM / cssWidth;
    const direction = options.footnoteDirection ?? (project.language === 'ar' ? 'rtl' : 'ltr');

    measureHost = document.createElement('div');
    measureHost.style.cssText = 'position:fixed;top:0;left:-10000px;pointer-events:none;';
    document.body.appendChild(measureHost);

    const measureBand = (notes: PositionedNote[]): PageFootnotes => {
      if (notes.length === 0) {
        return { notes, fontSize: FOOTNOTE_FONT_CSS, heightCss: 0, bandMm: BASE_FOOTNOTE_BAND_MM };
      }
      const overhead =
        FOOTNOTE_RULE_GAP_MM + FOOTNOTE_TEXT_GAP_MM + FOOTNOTE_BOTTOM_MM + FOOTNOTE_CUSHION_MM;
      let fontSize = FOOTNOTE_FONT_CSS;
      let heightCss = 0;
      let bandMm = BASE_FOOTNOTE_BAND_MM;
      for (;;) {
        const footer = buildFootnoteFooter(direction, contentWidth, notes, fontSize);
        measureHost?.appendChild(footer);
        heightCss = Math.ceil(footer.getBoundingClientRect().height);
        footer.remove();
        bandMm = overhead + heightCss * mmPerCss;
        if (bandMm <= MAX_FOOTNOTE_BAND_MM || fontSize <= FOOTNOTE_MIN_FONT_CSS) break;
        fontSize = Math.max(FOOTNOTE_MIN_FONT_CSS, fontSize - 0.5);
      }
      return {
        notes,
        fontSize,
        heightCss,
        bandMm: Math.min(MAX_FOOTNOTE_BAND_MM, Math.max(BASE_FOOTNOTE_BAND_MM, bandMm)),
      };
    };

    const rawNotes = Array.from(root.querySelectorAll('sup[data-footnote-id]'))
      .map((element) => {
        const id = element.getAttribute('data-footnote-id') ?? '';
        const text = footnoteTexts.get(id);
        if (!id || !text) return null;
        const y = element.getBoundingClientRect().top - rootRect.top;
        return { id, text, y };
      })
      .filter((note): note is { id: string; text: string; y: number } => note !== null);

    const boxes = (selector: string): HeadingBox[] =>
      Array.from(root.querySelectorAll(selector)).map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          top: (rect.top - rootRect.top) * scale,
          bottom: (rect.bottom - rootRect.top) * scale,
        };
      });
    const headings = boxes('h1, h2, h3');
    const blocks = boxes('.doc-bibliography-item');

    const canvas = await html2canvas(root, {
      scale,
      backgroundColor: '#ffffff',
      logging: false,
      useCORS: true,
      imageTimeout: 15000,
    });

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({
      title: project.title,
      subject: project.major,
      author: 'Exposé AI',
      creator: 'Exposé AI',
    });

    const pageHeight = Math.max(1, Math.floor((canvas.width * PAGE_HEIGHT_MM) / PAGE_WIDTH_MM));

    // Band sizes and page cuts depend on each other: a page with many notes
    // needs a taller footnote band, which moves its content earlier and can
    // move a marker across a page boundary. Grow the bands monotonically until
    // the layout stops changing (bounded so it always terminates).
    let breaks = computePageBreaks(canvas, scale, headings, blocks, []);
    let pages = assignNotes(rawNotes, breaks, scale).map(measureBand);
    let bands = pages.map((page) => page.bandMm);

    for (let pass = 0; pass < 4; pass += 1) {
      const nextBreaks = computePageBreaks(canvas, scale, headings, blocks, bands);
      const nextPages = assignNotes(rawNotes, nextBreaks, scale).map(measureBand);
      const nextBands = nextPages.map((page, index) =>
        Math.max(bands[index] ?? BASE_FOOTNOTE_BAND_MM, page.bandMm),
      );
      const breaksStable =
        nextBreaks.length === breaks.length && nextBreaks.every((value, index) => value === breaks[index]);
      const bandsStable = nextBands.every((value, index) => Math.abs(value - (bands[index] ?? 0)) < 0.5);
      breaks = nextBreaks;
      pages = nextPages;
      bands = nextBands;
      if (breaksStable && bandsStable) break;
    }

    const totalPages = Math.max(1, breaks.length - 1);

    for (let pageIndex = 0; pageIndex < totalPages; pageIndex += 1) {
      const offset = breaks[pageIndex];
      const sliceHeight = Math.max(1, breaks[pageIndex + 1] - offset);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = pageHeight;
      const context = pageCanvas.getContext('2d');
      if (!context) throw new Error('canvas_unavailable');

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      context.drawImage(canvas, 0, offset, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

      const page = pages[pageIndex];
      if (page && page.notes.length > 0) {
        const pxPerMm = pageCanvas.width / PAGE_WIDTH_MM;
        const marginStart = paddingLeft * scale;
        const marginEnd = pageCanvas.width - paddingRight * scale;
        const ruleY = sliceHeight + FOOTNOTE_RULE_GAP_MM * pxPerMm;
        const startY = ruleY + FOOTNOTE_TEXT_GAP_MM * pxPerMm;
        const bottomLimit = pageCanvas.height - FOOTNOTE_BOTTOM_MM * pxPerMm;

        if (startY < bottomLimit) {
          context.strokeStyle = '#d8d2e6';
          context.lineWidth = Math.max(1, 0.2 * pxPerMm);
          context.beginPath();
          context.moveTo(marginStart, ruleY);
          context.lineTo(marginEnd, ruleY);
          context.stroke();

          const footer = buildFootnoteFooter(direction, contentWidth, page.notes, page.fontSize);
          measureHost.appendChild(footer);
          try {
            const footerCanvas = await html2canvas(footer, {
              scale,
              backgroundColor: null,
              logging: false,
              useCORS: true,
              imageTimeout: 15000,
            });
            const available = bottomLimit - startY;
            const ratio = footerCanvas.height > available ? available / footerCanvas.height : 1;
            context.drawImage(
              footerCanvas,
              marginStart,
              startY,
              footerCanvas.width * ratio,
              footerCanvas.height * ratio,
            );
          } finally {
            footer.remove();
          }
        }
      }

      if (pageIndex > 0) pdf.addPage();
      pdf.addImage(
        pageCanvas.toDataURL('image/jpeg', 0.92),
        'JPEG',
        0,
        0,
        PAGE_WIDTH_MM,
        PAGE_HEIGHT_MM,
        undefined,
        'FAST',
      );

      const numbered = !(options.includeTitlePage && pageIndex === 0);
      if (numbered) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(148, 143, 163);
        pdf.text(`${pageIndex + 1} / ${totalPages}`, PAGE_WIDTH_MM / 2, 291.5, { align: 'center' });
      }
    }

    const blob = pdf.output('blob');
    await downloadBlob(blob, safeFileName(project.title, 'pdf'));
  } finally {
    measureHost?.remove();
    root.remove();
  }
}
