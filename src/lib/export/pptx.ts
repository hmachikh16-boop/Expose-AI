import PptxGenJS from 'pptxgenjs';
import type { PresentationTemplateId, Project, Slide } from '../projects/types';
import { downloadBlob, safeFileName } from '../utils';

const themes: Record<PresentationTemplateId, { primary: string; accent: string; bg: string; text: string }> = {
  violet: { primary: '5B21B6', accent: '8B5CF6', bg: 'F8F7FC', text: '211C33' },
  academic: { primary: '1E3A8A', accent: '335C9A', bg: 'F7F5EF', text: '1F2937' },
  minimal: { primary: '6D28D9', accent: 'A78BFA', bg: 'FFFFFF', text: '211C33' },
};

function bodyLines(body: string): string[] {
  return body
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^(?:[-*•]|\d+[.)])\s*/, ''))
    .filter(Boolean)
    .slice(0, 12);
}

function addCover(pptx: PptxGenJS, project: Project, theme: (typeof themes)[PresentationTemplateId]) {
  const slide = pptx.addSlide();
  slide.background = { color: theme.primary };
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 5.9,
    w: 13.333,
    h: 1.6,
    fill: { color: theme.accent, transparency: 35 },
    line: { color: theme.accent, transparency: 100 },
  });
  slide.addText('Exposé AI', {
    x: 0.8,
    y: 0.7,
    w: 4,
    h: 0.4,
    fontSize: 14,
    bold: true,
    color: 'EDE8FF',
    rtlMode: false,
    align: 'left',
  });
  slide.addText(project.title, {
    x: 0.8,
    y: 2.2,
    w: 11.7,
    h: 2.1,
    fontSize: 38,
    bold: true,
    color: 'FFFFFF',
    valign: 'middle',
    align: 'center',
    rtlMode: project.language === 'ar',
  });
  slide.addText(`${project.university}\n${project.major} · ${project.level}`, {
    x: 1,
    y: 4.5,
    w: 11.3,
    h: 1,
    fontSize: 16,
    color: 'EDE8FF',
    align: 'center',
    rtlMode: project.language === 'ar',
  });
  slide.addNotes(project.title);
}

function addContentSlide(
  pptx: PptxGenJS,
  project: Project,
  slideData: Slide,
  index: number,
  theme: (typeof themes)[PresentationTemplateId],
) {
  const slide = pptx.addSlide();
  slide.background = { color: theme.bg };
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.14,
    fill: { color: theme.accent },
    line: { color: theme.accent, transparency: 100 },
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: project.language === 'ar' ? 11.8 : 0.5,
    y: 0.45,
    w: 1,
    h: 0.08,
    fill: { color: theme.primary },
    line: { color: theme.primary, transparency: 100 },
  });
  slide.addText(slideData.title || `—`, {
    x: 0.7,
    y: 0.7,
    w: 11.9,
    h: 0.8,
    fontSize: 26,
    bold: true,
    color: theme.primary,
    align: project.language === 'ar' ? 'right' : 'left',
    rtlMode: project.language === 'ar',
  });

  const hasImage = Boolean(slideData.image);
  const textWidth = hasImage ? 7.2 : 11.9;
  const textX = project.language === 'ar' ? (hasImage ? 5 : 0.7) : 0.7;
  const lines = bodyLines(slideData.body);
  slide.addText(
    lines.length > 0
      ? lines.map((line) => ({ text: line, options: { bullet: { code: '2022' }, breakLine: true } }))
      : [{ text: '', options: {} }],
    {
      x: textX,
      y: 1.75,
      w: textWidth,
      h: 4.7,
      fontSize: lines.length > 7 ? 16 : 19,
      color: theme.text,
      align: project.language === 'ar' ? 'right' : 'left',
      rtlMode: project.language === 'ar',
      lineSpacingMultiple: 1.25,
      valign: 'top',
    },
  );

  if (slideData.image) {
    slide.addImage({
      data: slideData.image,
      x: project.language === 'ar' ? 0.7 : 8.2,
      y: 1.85,
      w: 4.4,
      h: 3.5,
      sizing: { type: 'contain', x: project.language === 'ar' ? 0.7 : 8.2, y: 1.85, w: 4.4, h: 3.5 },
    });
  }

  slide.addText(`${project.title}  ·  ${index + 1}`, {
    x: 0.7,
    y: 6.85,
    w: 11.9,
    h: 0.3,
    fontSize: 10,
    color: '9CA3AF',
    align: project.language === 'ar' ? 'left' : 'right',
    rtlMode: project.language === 'ar',
  });

  if (slideData.notes.trim()) slide.addNotes(slideData.notes);
}

export async function exportPresentationPptx(project: Project): Promise<void> {
  if (!project.presentation || project.presentation.slides.length === 0) {
    throw new Error('empty_presentation');
  }

  const pptx = new PptxGenJS();
  pptx.author = 'Exposé AI';
  pptx.company = project.university;
  pptx.title = project.title;
  pptx.subject = project.title;
  pptx.layout = 'LAYOUT_WIDE';

  const theme = themes[project.presentation.template];
  addCover(pptx, project, theme);
  project.presentation.slides.forEach((slideData, index) => {
    addContentSlide(pptx, project, slideData, index, theme);
  });

  const fileName = safeFileName(project.title, 'pptx');
  const out = await pptx.write({ outputType: 'blob' });
  if (!(out instanceof Blob)) throw new Error('pptx_export_failed');
  await downloadBlob(out, fileName);
}
