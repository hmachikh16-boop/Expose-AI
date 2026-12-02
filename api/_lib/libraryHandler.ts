import { XMLParser } from 'fast-xml-parser';
import {
  LIBRARY_SOURCES,
  type LibraryCategoryId,
  type LibraryItem,
  type LibraryResponse,
  type LibrarySourceId,
  type LibrarySourceStatus,
} from '../../shared/library';

const CACHE_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; items: LibraryItem[] }>();

const categoryKeywords: Record<Exclude<LibraryCategoryId, 'all'>, RegExp> = {
  business: /(econom|business|account|commerce|finance|management|marketing)/i,
  law: /(law|legal|political|droit|politique|justice|constitution)/i,
  medicine: /(medic|pharmac|health|clinical|santé|médecine)/i,
  engineering: /(engineer|technolog|comput|informat|building|machine|génie)/i,
  media: /(media|communicat|journal|information|média)/i,
  history: /(histor|geograph|history|géograph|archaeolog)/i,
  psychology: /(psycholog|sociolog|society|social|psychologie)/i,
  philosophy: /(philosoph|literat|art|lettres|littérature)/i,
  environment: /(environment|ecolog|marine|ocean|climate|biodivers|environnement|climat)/i,
  science: /(science|physics|chemistry|biology|astronom|math|sciences)/i,
  theses: /(thesis|dissertation|mémoire|thèse)/i,
  articles: /(article|journal|paper|review|revue)/i,
};

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function text(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object' && '#text' in value) return String((value as { '#text': unknown })['#text']).trim();
  return '';
}

function languageLabel(code: string): string {
  const value = code.toLowerCase();
  if (value.startsWith('ara') || value.startsWith('ar')) return 'العربية';
  if (value.startsWith('fre') || value.startsWith('fra') || value.startsWith('fr')) return 'Français';
  if (value.startsWith('eng') || value.startsWith('en')) return 'English';
  return value || '—';
}

function guessCategory(raw: string, type: LibraryItem['type']): LibraryCategoryId {
  if (type === 'thesis') return 'theses';
  if (type === 'article') return 'articles';
  for (const [id, pattern] of Object.entries(categoryKeywords)) {
    if (id !== 'theses' && id !== 'articles' && pattern.test(raw)) return id as LibraryCategoryId;
  }
  return 'all';
}

function matches(item: LibraryItem, query: string, category: LibraryCategoryId, language: string, yearFrom: number): boolean {
  if (category !== 'all' && item.category !== category) return false;
  if (language && !item.language.toLowerCase().includes(language.toLowerCase()) && !languageLabel(item.language).toLowerCase().includes(language.toLowerCase())) return false;
  const year = Number(item.year.match(/\d{4}/)?.[0] ?? 0);
  if (yearFrom && year && year < yearFrom) return false;
  if (!query) return true;
  const haystack = [item.title, item.authors.join(' '), item.subject, item.description, item.publisher].join(' ').toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

async function fetchJson<T>(url: string, timeoutMs = 12000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'Exposé AI academic library client' },
    });
    if (!response.ok) throw new Error(`http_${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url: string, timeoutMs = 14000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/xml', 'User-Agent': 'Exposé AI academic library client' },
    });
    if (!response.ok) throw new Error(`http_${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  removeNSPrefix: true,
  trimValues: true,
});

function parseOai(xml: string, source: 'doab' | 'oapen', limit: number): LibraryItem[] {
  const parsed = parser.parse(xml) as Record<string, unknown>;
  const root = (parsed['OAI-PMH'] ?? {}) as Record<string, unknown>;
  const list = (root.ListRecords ?? {}) as Record<string, unknown>;
  const records = asArray(list.record as unknown[]).slice(0, limit);
  const items: LibraryItem[] = [];

  for (const record of records) {
    const rec = record as Record<string, unknown>;
    const metadata = (rec.metadata ?? {}) as Record<string, unknown>;
    const dc = (metadata.dc ?? metadata['oai_dc'] ?? metadata) as Record<string, unknown>;
    const title = text(dc.title);
    if (!title) continue;
    const creators = asArray(dc.creator as unknown[]).map(text).filter(Boolean);
    const dates = asArray(dc.date as unknown[]).map(text).filter(Boolean);
    const year = dates.map((d) => d.match(/\b(19|20)\d{2}\b/)?.[0] ?? '').find(Boolean) ?? '';
    const identifiers = asArray(dc.identifier as unknown[]).map(text).filter(Boolean);
    const sourceUrl = identifiers.find((value) => /^https?:\/\//i.test(value) && !/\.pdf($|\?)/i.test(value)) ?? '';
    const pdfUrl = identifiers.find((value) => /^https?:\/\//i.test(value) && /\.pdf($|\?)/i.test(value));
    const rights = asArray(dc.rights as unknown[]).map(text).join(' ');
    const licenses = asArray(dc.licenseCondition as unknown[]).map(text).filter(Boolean);
    const licenseUri = (dc.licenseCondition as Record<string, unknown> | undefined)?.['@_uri'];
    const language = text(dc.language) || 'und';
    const subjects = asArray(dc.subject as unknown[]).map(text).filter(Boolean);
    const description = text(dc.description).slice(0, 1200);
    const publisher = text(dc.publisher);
    const combined = [title, subjects.join(' '), description].join(' ');
    const type: LibraryItem['type'] = /dissertation|thèse|thesis/i.test(combined)
      ? 'thesis'
      : /article|journal/i.test(combined)
        ? 'article'
        : 'book';
    const isOpen = /open access|cc by|creativecommons/i.test(`${rights} ${licenses.join(' ')} ${String(licenseUri ?? '')}`);

    items.push({
      id: `${source}:${text((rec.header as Record<string, unknown> | undefined)?.identifier) || title}`,
      source,
      sourceLabel: LIBRARY_SOURCES.find((entry) => entry.id === source)?.label ?? source,
      title,
      authors: creators,
      year,
      publisher,
      language: languageLabel(language),
      license: licenses[0] || (typeof licenseUri === 'string' ? licenseUri : '') || (isOpen ? 'Open access' : ' voir la source'),
      subject: subjects.join(', '),
      description,
      sourceUrl: sourceUrl || `https://${source === 'doab' ? 'directory.doabooks.org' : 'library.oapen.org'}`,
      readUrl: sourceUrl || undefined,
      downloadUrl: isOpen && pdfUrl ? pdfUrl : undefined,
      type,
      category: guessCategory(combined, type),
    });
  }
  return items;
}

async function sourceOai(source: 'doab' | 'oapen', limit: number): Promise<LibraryItem[]> {
  const key = `${source}:${limit}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.items;
  const base = source === 'doab' ? 'https://directory.doabooks.org' : 'https://library.oapen.org';
  const xml = await fetchText(`${base}/oai/request?verb=ListRecords&metadataPrefix=oai_dc`);
  const items = parseOai(xml, source, limit);
  cache.set(key, { at: Date.now(), items });
  return items;
}

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  publisher?: string[];
  language?: string[];
  cover_i?: number;
  subject?: string[];
  ebook_access?: string;
}

async function sourceOpenLibrary(limit: number, query: string): Promise<LibraryItem[]> {
  const key = `openlibrary:${limit}:${query}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.items;
  const search = query || 'academic';
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(search)}&limit=${limit}&fields=key,title,author_name,first_publish_year,publisher,language,cover_i,subject,ebook_access`;
  const data = await fetchJson<{ docs?: OpenLibraryDoc[] }>(url);
  const items = (data.docs ?? []).map((doc, index): LibraryItem => {
    const subject = (doc.subject ?? []).join(', ');
    const language = (doc.language ?? [])[0] ?? 'eng';
    const id = doc.key ?? `openlibrary:${index}`;
    return {
      id: `openlibrary:${id}`,
      source: 'openlibrary',
      sourceLabel: 'Open Library',
      title: doc.title ?? 'Sans titre',
      authors: doc.author_name ?? [],
      year: doc.first_publish_year ? String(doc.first_publish_year) : '',
      publisher: (doc.publisher ?? [])[0] ?? '',
      language: languageLabel(language),
      license: doc.ebook_access === 'public' ? 'Consulter les conditions sur Open Library' : ' voir la source',
      subject,
      description: subject,
      sourceUrl: `https://openlibrary.org${id.startsWith('/') ? id : `/${id}`}`,
      readUrl: `https://openlibrary.org${id.startsWith('/') ? id : `/${id}`}`,
      coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : undefined,
      type: 'book',
      category: guessCategory(subject, 'book'),
    };
  });
  cache.set(key, { at: Date.now(), items });
  return items;
}

interface GutenbergBook {
  id: number;
  title: string;
  authors: Array<{ name: string }>;
  languages: string[];
  formats: Record<string, string>;
  subjects: string[];
  bookshelves: string[];
}

async function sourceGutenberg(limit: number): Promise<LibraryItem[]> {
  const key = `gutenberg:${limit}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.items;
  const data = await fetchJson<{ results?: GutenbergBook[] }>(`https://gutendex.com/books?limit=${limit}`);
  const items = (data.results ?? []).map((book): LibraryItem => ({
    id: `gutenberg:${book.id}`,
    source: 'gutenberg',
    sourceLabel: 'Project Gutenberg',
    title: book.title,
    authors: book.authors.map((author) => author.name).filter(Boolean),
    year: '',
    publisher: 'Project Gutenberg',
    language: languageLabel(book.languages[0] ?? 'en'),
    license: 'Public domain (voir les conditions locales)',
    subject: [...book.subjects, ...book.bookshelves].join(', '),
    description: book.subjects.join(', '),
    sourceUrl: `https://www.gutenberg.org/ebooks/${book.id}`,
    readUrl: book.formats['text/html'] ?? `https://www.gutenberg.org/ebooks/${book.id}`,
    downloadUrl: book.formats['application/pdf'] ?? undefined,
    type: 'book',
    category: guessCategory(book.subjects.join(' '), 'book'),
  }));
  cache.set(key, { at: Date.now(), items });
  return items;
}

export async function handleLibraryRequest(url: URL): Promise<LibraryResponse> {
  const q = (url.searchParams.get('q') ?? '').trim();
  const category = (url.searchParams.get('category') ?? 'all') as LibraryCategoryId;
  const language = (url.searchParams.get('language') ?? '').trim();
  const yearFrom = Number(url.searchParams.get('yearFrom') ?? 0);
  const limit = Math.min(60, Math.max(8, Number(url.searchParams.get('limit') ?? 24)));

  const tasks: Array<{ id: LibrarySourceId; run: () => Promise<LibraryItem[]> }> = [
    { id: 'openlibrary', run: () => sourceOpenLibrary(limit, q) },
    { id: 'doab', run: () => sourceOai('doab', limit) },
    { id: 'oapen', run: () => sourceOai('oapen', limit) },
    { id: 'gutenberg', run: () => sourceGutenberg(limit) },
  ];

  const settled = await Promise.allSettled(tasks.map((task) => task.run()));
  const items: LibraryItem[] = [];
  const sources: LibrarySourceStatus[] = [];
  settled.forEach((result, index) => {
    const task = tasks[index];
    if (result.status === 'fulfilled') {
      const filtered = result.value.filter((item) => matches(item, q, category, language, yearFrom));
      sources.push({ id: task.id, status: 'ok', count: filtered.length });
      items.push(...filtered);
    } else {
      sources.push({
        id: task.id,
        status: 'unavailable',
        count: 0,
        message: result.reason instanceof Error ? result.reason.message : 'unavailable',
      });
    }
  });

  for (const source of LIBRARY_SOURCES) {
    if (!sources.some((entry) => entry.id === source.id)) {
      sources.push({
        id: source.id,
        status: 'unavailable',
        count: 0,
        message: 'لا توجد واجهة برمجية موثقة مدعومة حالياً؛ استخدم رابط المصدر الرسمي.',
      });
    }
  }

  // Deterministic order: relevance-ish (title match first), then year.
  items.sort((a, b) => {
    const score = (item: LibraryItem) =>
      (q && item.title.toLowerCase().includes(q.toLowerCase()) ? 0 : 1);
    return score(a) - score(b) || Number(b.year.match(/\d{4}/)?.[0] ?? 0) - Number(a.year.match(/\d{4}/)?.[0] ?? 0);
  });

  return { items: items.slice(0, limit), sources, hasMore: items.length > limit };
}
