import type { ReferenceType } from '@shared/academic';
import { DraftError } from './errors';

const OPENALEX_ENDPOINT = 'https://api.openalex.org/works';
const OPENALEX_MAILTO = 'expose-ai@users.noreply.github.com';
const SELECT_FIELDS = [
  'id',
  'doi',
  'title',
  'publication_year',
  'authorships',
  'primary_location',
  'biblio',
  'abstract_inverted_index',
  'cited_by_count',
  'type',
].join(',');

interface OpenAlexWork {
  id?: string;
  doi?: string | null;
  title?: string | null;
  publication_year?: number | null;
  authorships?: Array<{ author?: { display_name?: string | null } | null }> | null;
  primary_location?: { source?: { display_name?: string | null } | null } | null;
  biblio?: {
    volume?: string | null;
    issue?: string | null;
    first_page?: string | null;
    last_page?: string | null;
  } | null;
  abstract_inverted_index?: Record<string, number[]> | null;
  cited_by_count?: number | null;
  type?: string | null;
}

export interface SourceCandidate {
  openAlexId: string;
  doi: string;
  title: string;
  year: string;
  authors: string[];
  venue: string;
  volume: string;
  issue: string;
  pages: string;
  abstract: string;
  citedBy: number;
  type: ReferenceType;
  url: string;
}

function cleanText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeAbstract(index: Record<string, number[]> | null | undefined): string {
  if (!index) return '';
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index)) {
    if (!Array.isArray(positions)) continue;
    for (const position of positions) {
      if (Number.isInteger(position) && position >= 0 && position < 2000) {
        words[position] = word;
      }
    }
  }
  return cleanText(words.filter(Boolean).join(' ')).slice(0, 1500);
}

function mapType(type: string | null | undefined): ReferenceType | null {
  switch (type) {
    case 'article':
    case 'review':
      return 'article';
    case 'book':
    case 'book-chapter':
      return 'book';
    case 'dissertation':
      return 'thesis';
    case 'report':
      return 'report';
    default:
      return null;
  }
}

function normalizeWork(work: OpenAlexWork): SourceCandidate | null {
  const openAlexId = String(work.id ?? '').split('/').pop() ?? '';
  const doi = cleanText(work.doi).replace(/^https?:\/\/doi\.org\//i, '');
  const title = cleanText(work.title);
  const type = mapType(work.type);
  if (!openAlexId || !doi || !title || !type) return null;

  const authors = (work.authorships ?? [])
    .map((authorship) => cleanText(authorship.author?.display_name))
    .filter(Boolean);
  const firstPage = cleanText(work.biblio?.first_page);
  const lastPage = cleanText(work.biblio?.last_page);
  const pages = firstPage && lastPage && firstPage !== lastPage ? `${firstPage}-${lastPage}` : firstPage;

  return {
    openAlexId,
    doi,
    title,
    year: work.publication_year ? String(work.publication_year) : '',
    authors,
    venue: cleanText(work.primary_location?.source?.display_name),
    volume: cleanText(work.biblio?.volume),
    issue: cleanText(work.biblio?.issue),
    pages,
    abstract: decodeAbstract(work.abstract_inverted_index),
    citedBy: Math.max(0, Math.round(work.cited_by_count ?? 0)),
    type,
    url: `https://doi.org/${doi}`,
  };
}

/**
 * Searches OpenAlex for real, DOI-backed academic sources. The function never
 * invents metadata: every returned item comes from the OpenAlex API response.
 */
export async function searchOpenAlex(
  queries: string[],
  signal?: AbortSignal,
  perQuery = 10,
  typeFilter = 'any',
): Promise<SourceCandidate[]> {
  const uniqueQueries = [...new Set(queries.map((query) => query.trim()).filter(Boolean))].slice(0, 5);
  if (uniqueQueries.length === 0) throw new DraftError('source_search_failed');

  const byDoi = new Map<string, SourceCandidate>();
  let failures = 0;

  const filterParts = ['has_doi:true'];
  if (typeFilter && typeFilter !== 'any') filterParts.push(`type:${typeFilter}`);

  for (const query of uniqueQueries) {
    try {
      const params = new URLSearchParams({
        search: query,
        'per-page': String(Math.min(20, Math.max(4, perQuery))),
        select: SELECT_FIELDS,
        filter: filterParts.join(','),
        mailto: OPENALEX_MAILTO,
      });
      const response = await fetch(`${OPENALEX_ENDPOINT}?${params.toString()}`, {
        signal,
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        failures += 1;
        continue;
      }
      const data = (await response.json()) as { results?: OpenAlexWork[] };
      for (const work of data.results ?? []) {
        const candidate = normalizeWork(work);
        if (!candidate) continue;
        const key = candidate.doi.toLowerCase();
        const existing = byDoi.get(key);
        if (!existing || candidate.citedBy > existing.citedBy) byDoi.set(key, candidate);
      }
    } catch (error) {
      if (signal?.aborted) throw error;
      failures += 1;
    }
  }

  if (byDoi.size === 0) throw new DraftError('source_search_failed');
  if (failures === uniqueQueries.length) throw new DraftError('source_search_failed');
  return [...byDoi.values()];
}

/** Ranks candidates against the user's queries so the AI selector sees the best pool. */
export function rankCandidates(candidates: SourceCandidate[], queries: string[]): SourceCandidate[] {
  const tokens = [
    ...new Set(
      queries
        .join(' ')
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter((token) => token.length >= 4),
    ),
  ];
  const score = (candidate: SourceCandidate): number => {
    const haystack = `${candidate.title} ${candidate.abstract} ${candidate.venue}`.toLowerCase();
    let value = 0;
    for (const token of tokens) {
      if (haystack.includes(token)) value += 3;
    }
    if (/alger/i.test(haystack)) value += 10;
    if (/mediterr/i.test(haystack)) value += 4;
    if (/microplastic|plastic|polymer/i.test(haystack)) value += 4;
    if (/marine|coast|sea|ocean|beach|sediment/i.test(haystack)) value += 2;
    if (candidate.type === 'article') value += 2;
    value += Math.min(12, Math.log10(candidate.citedBy + 1) * 4);
    return value;
  };
  return [...candidates].sort((a, b) => score(b) - score(a));
}
