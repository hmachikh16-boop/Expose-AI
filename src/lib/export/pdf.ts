import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import type { Project } from '../projects/types';
import { buildDocumentMarkup, type DocumentMarkupOptions } from './documentHtml';
import { downloadBlob, safeFileName } from '../utils';

export interface PdfExportOptions extends DocumentMarkupOptions {
  footnotes?: Array<{ id: string; text: string }>;
  footnoteDirection?: 'rtl' | 'ltr';
}

const FOOTNOTE_BAND_MM = 30;
const CONTENT_MM = 297 - FOOTNOTE_BAND_MM;

interface PositionedNote {
  id: string;
  text: string;
  y: number;
  page: number;
}

function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (context.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Rasterises the document so Arabic shaping and RTL layout are preserved.
 * Footnotes are measured in the DOM, assigned to the page containing their
 * marker, then drawn in the reserved bottom band of that page.
 */
export async function exportProjectPdf(project: Project, options: PdfExportOptions): Promise<void> {
  await (document.fonts?.ready ?? Promise.resolve());

  const host = document.createElement('div');
  host.innerHTML = buildDocumentMarkup(project, options);
  const root = host.firstElementChild as HTMLElement | null;
  if (!root) throw new Error('empty_document');
  document.body.appendChild(root);

  try {
    const footnoteTexts = new Map((options.footnotes ?? []).map((note) => [note.id, note.text]));
    const rootRect = root.getBoundingClientRect();
    // Browsers cap canvas dimensions. Long documents must be rasterised at a
    // lower scale or html2canvas silently returns a blank canvas.
    const cssWidth = Math.max(1, root.scrollWidth);
    const cssHeight = Math.max(1, root.scrollHeight);
    const scale = Math.max(
      0.4,
      Math.min(2, 60_000 / cssHeight, 60_000 / cssWidth, Math.sqrt(60_000_000 / (cssWidth * cssHeight))),
    );
    const preliminaryWidth = cssWidth * scale;
    const contentHeight = preliminaryWidth * (CONTENT_MM / 210);
    const contentHeightCss = contentHeight / scale;

    const positioned: PositionedNote[] = Array.from(root.querySelectorAll('sup[data-footnote-id]'))
      .map((element) => {
        const id = element.getAttribute('data-footnote-id') ?? '';
        const text = footnoteTexts.get(id);
        if (!id || !text) return null;
        const y = element.getBoundingClientRect().top - rootRect.top;
        return { id, text, y, page: Math.max(0, Math.floor(y / Math.max(1, contentHeightCss))) };
      })
      .filter((note): note is PositionedNote => note !== null);

    const canvas = await html2canvas(root, {
      scale,
      backgroundColor: '#ffffff',
      logging: false,
      useCORS: true,
      imageTimeout: 15000,
    });

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const pageHeight = Math.max(1, Math.floor((canvas.width * 297) / 210));
    const contentSlice = Math.max(1, Math.floor((canvas.width * CONTENT_MM) / 210));
    const totalPages = Math.max(1, Math.ceil(canvas.height / contentSlice));
    const direction = options.footnoteDirection ?? (project.language === 'ar' ? 'rtl' : 'ltr');

    for (let pageIndex = 0; pageIndex < totalPages; pageIndex += 1) {
      const offset = pageIndex * contentSlice;
      const sliceHeight = Math.min(contentSlice, canvas.height - offset);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = pageHeight;
      const context = pageCanvas.getContext('2d');
      if (!context) throw new Error('canvas_unavailable');

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      context.drawImage(
        canvas,
        0,
        offset,
        canvas.width,
        sliceHeight,
        0,
        0,
        canvas.width,
        sliceHeight,
      );

      const notes = positioned
        .filter((note) => note.page === pageIndex)
        .sort((a, b) => a.y - b.y);
      if (notes.length > 0) {
        const lineY = contentSlice + Math.round(12 * scale);
        context.strokeStyle = '#d8d2e6';
        context.lineWidth = Math.max(1, scale);
        context.beginPath();
        context.moveTo(Math.round(40 * scale), lineY);
        context.lineTo(pageCanvas.width - Math.round(40 * scale), lineY);
        context.stroke();

        context.direction = direction;
        context.textAlign = direction === 'rtl' ? 'right' : 'left';
        context.fillStyle = '#262135';
        context.font = `${Math.round(12 * scale)}px "IBM Plex Sans Arabic", Arial, sans-serif`;
        const maxWidth = pageCanvas.width - Math.round(80 * scale);
        let cursorY = lineY + Math.round(20 * scale);
        const bottomLimit = pageHeight - Math.round(10 * scale);

        for (const note of notes) {
          const lines = wrapText(context, note.text, maxWidth);
          for (const line of lines) {
            if (cursorY > bottomLimit) break;
            context.fillText(line, direction === 'rtl' ? pageCanvas.width - Math.round(40 * scale) : Math.round(40 * scale), cursorY);
            cursorY += Math.round(18 * scale);
          }
          cursorY += Math.round(4 * scale);
        }
      }

      if (pageIndex > 0) pdf.addPage();
      pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.78), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    const blob = pdf.output('blob');
    await downloadBlob(blob, safeFileName(project.title, 'pdf'));
  } finally {
    root.remove();
  }
}
