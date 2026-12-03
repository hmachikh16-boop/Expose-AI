import type { Project } from '../projects/types';
import { buildDocumentMarkup, type DocumentMarkupOptions } from './documentHtml';
import { escapeHtml } from '../projects/text';

const PRINT_CSS = `
@page { size: A4; margin: 18mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'IBM Plex Sans Arabic', 'Segoe UI', Arial, sans-serif; font-size: 13pt; line-height: 1.9; color: #262135; }
h1, h2, h3 { color: #1e1930; line-height: 1.5; }
h1 { font-size: 24pt; }
h2 { font-size: 17pt; color: #4c1d95; border-bottom: 1px solid #e7e2f0; padding-bottom: 6px; margin-top: 32px; }
h3 { font-size: 14pt; margin-top: 22px; }
p { text-align: justify; margin: 10px 0; }
[dir='ltr'] p { text-align: left; }
ul, ol { padding-inline-start: 24px; }
blockquote { border-inline-start: 3px solid #a78bfa; background: #faf8ff; padding: 8px 14px; margin: 12px 0; }
img { max-width: 100%; height: auto; }
table { width: 100%; border-collapse: collapse; margin: 14px 0; }
th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: start; }
th { background: #f6f3ff; }
.doc-title-page { text-align: center; margin: 60px 0 70px; padding-bottom: 30px; border-bottom: 3px solid #6d28d9; }
.doc-title-page p { text-align: center; }
.doc-title-page h1 { margin: 20px 0; }
.doc-university { font-weight: bold; color: #6d28d9; }
[dir='ltr'] .doc-university { letter-spacing: 0.08em; }
.doc-meta, .doc-date { color: #6f6985; font-size: 11pt; }
.doc-chapter { page-break-inside: auto; }
.doc-chapter h2 { page-break-after: avoid; }
.doc-bibliography-item { padding-inline-start: 20px; text-indent: -20px; text-align: start; }
.doc-index { margin: 24px 0; padding: 14px 18px; border: 1px solid #e7e2f0; border-radius: 8px; background: #fbfaff; }
.doc-index h2 { margin-top: 0; font-size: 15pt; }
a { color: #5b21b6; }
`;

/** Print fallback: opens the browser's native print dialog with clean document markup. */
export function printProject(project: Project, options: DocumentMarkupOptions): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const markup = buildDocumentMarkup(project, options);
  const dir = project.language === 'ar' ? 'rtl' : 'ltr';
  const lang = project.language === 'ar' ? 'ar-DZ' : project.language === 'fr' ? 'fr-FR' : 'en-US';
  iframe.srcdoc = `<!doctype html><html dir="${dir}" lang="${lang}"><head><meta charset="utf-8"><title>${escapeHtml(
    project.title,
  )}</title><style>${PRINT_CSS}</style></head><body>${markup}</body></html>`;

  const cleanup = () => {
    window.setTimeout(() => iframe.remove(), 1000);
  };
  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    win.focus();
    win.print();
    cleanup();
  };
}
