import type { ExtractedRuleCandidate, StandardCategory, StructuredRuleFields } from './types';

const keywordPatterns: Record<StandardCategory, RegExp> = {
  cover: /(صفحة الغلاف|الغلاف| couverture|page de garde|cover page)/iu,
  chapters: /(الفصل|فصول|chapitre|chapitres|chapter|chapters)/iu,
  margins: /(الهامش|الهوامش|hé?marge|marge|margin)/iu,
  typography: /(حجم الخط|الخط|police de caract|police|font size|interligne|line spacing|spacing|المسافة بين السطور)/iu,
  references: /(المراجع|المرجع|التوثيق|توثيق|bibliograph|référence|reference|citation)/iu,
  index: /(الفهرس|فهرس المحتويات|sommaire|table of contents|index)/iu,
};

function lineValue(line: string): string {
  return line.trim().replace(/\s+/g, ' ').slice(0, 240);
}

export function parseLineSpacing(text: string): number | undefined {
  const adjacent = text.match(
    /(?:المسافة بين السطور|مسافة الأسطر|interligne|line spacing|spacing)\D{0,30}(\d+(?:[.,]\d+)?)/iu,
  );
  if (adjacent) {
    const value = Number(adjacent[1].replace(',', '.'));
    if (Number.isFinite(value) && value >= 1 && value <= 3) return value;
  }
  const named = text.match(/1[.,]5|2[.,]0|double|مضاعف/iu);
  if (!named) return undefined;
  const raw = named[0].toLowerCase().replace(',', '.');
  return raw.includes('5') ? 1.5 : 2;
}

function structuredFor(category: StandardCategory, line: string): StructuredRuleFields {
  const structured: StructuredRuleFields = {};

  if (category === 'margins') {
    const matches = line.matchAll(/(\d+(?:[.,]\d+)?)\s*(cm|mm|centim[eè]tres?|millim[eè]tres?|سم|مم)/giu);
    for (const match of matches) {
      const value = Number((match[1] ?? '').replace(',', '.'));
      if (!Number.isFinite(value) || value <= 0 || value > 10) continue;
      const unit = (match[2] ?? '').toLowerCase();
      if (unit.startsWith('mm') || unit === 'مم') structured.marginsCm = value / 10;
      else structured.marginsCm = value;
      break;
    }
  }

  if (category === 'typography') {
    const font = line.match(/(\d{1,2})\s*(?:pt|points?|نقطة)/iu);
    if (font) structured.fontSizePt = Number(font[1]);
    const spacing = parseLineSpacing(line);
    if (spacing !== undefined) structured.lineSpacing = spacing;
  }

  if (category === 'references') {
    const style = line.match(/\b(APA|MLA|Chicago|Vancouver|ISO\s*690)\b/iu);
    if (style) structured.citationStyle = style[0].toUpperCase().replace(/\s+/g, ' ');
  }

  if (category === 'index' && /(إلزام|مطلوب|يجب|obligatoire|required|must)/iu.test(line)) {
    structured.includeIndex = true;
  }

  return structured;
}

/** Only explicit lines from a source document become candidates; each keeps its exact evidence. */
export function extractRuleCandidates(text: string): ExtractedRuleCandidate[] {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const candidates: ExtractedRuleCandidate[] = [];
  const seen = new Set<string>();

  lines.forEach((line, lineIndex) => {
    (Object.keys(keywordPatterns) as StandardCategory[]).forEach((category) => {
      if (!keywordPatterns[category].test(line)) return;
      const value = lineValue(line);
      if (value.length < 8) return;
      const key = `${category}:${value.toLocaleLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      candidates.push({
        id: `candidate-${lineIndex}-${category}`,
        category,
        value,
        evidence: value,
        structured: structuredFor(category, line),
        selected: false,
      });
    });
  });

  return candidates.slice(0, 60);
}
