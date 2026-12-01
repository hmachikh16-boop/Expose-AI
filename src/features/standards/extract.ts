import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';

export { extractRuleCandidates } from './extractRules';

const MAX_PDF_BYTES = 12 * 1024 * 1024;
const MAX_DOCX_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_CHARS = 200_000;

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

function cleanText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_TEXT_CHARS);
}

async function readPdf(file: File): Promise<string> {
  if (file.size > MAX_PDF_BYTES) throw new Error('guide_too_large');
  const data = new Uint8Array(await file.arrayBuffer());
  const document = await pdfjsLib.getDocument({ data }).promise;
  const chunks: string[] = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items.map((item) => ('str' in item ? item.str : '')).join(' ');
    chunks.push(text);
    if (chunks.join(' ').length > MAX_TEXT_CHARS) break;
  }
  await document.cleanup();
  return cleanText(chunks.join('\n'));
}

async function readDocx(file: File): Promise<string> {
  if (file.size > MAX_DOCX_BYTES) throw new Error('guide_too_large');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return cleanText(result.value);
}

export async function readGuideText(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) return readPdf(file);
  if (name.endsWith('.docx')) return readDocx(file);
  if (name.endsWith('.doc')) throw new Error('legacy_doc_unsupported');
  throw new Error('unsupported_format');
}
