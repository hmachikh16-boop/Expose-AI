import type { CatalogBook, HostedCatalog, LibraryItem } from '@shared/library';

const RAW_BASE = 'https://raw.githubusercontent.com/hmachikh16-boop/Expose-AI/main/library/';
const CDN_BASE = 'https://cdn.jsdelivr.net/gh/hmachikh16-boop/Expose-AI@main/library/';
const RELEASE_BASE = 'https://github.com/hmachikh16-boop/Expose-AI/releases/download/library-v1/';
const CACHE_KEY = 'expose.library.hostedCatalog.v1';
const FETCH_TIMEOUT = 12000;

export const HOSTED_SOURCE_LABEL = 'مكتبة Exposé';

export interface HostedCatalogResult {
  catalog: HostedCatalog;
  fromCache: boolean;
}

function isCatalog(value: unknown): value is HostedCatalog {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<HostedCatalog>;
  return Array.isArray(candidate.books) && candidate.books.every((book) => Boolean(book?.id && book?.title && book?.file));
}

async function fetchCatalogJson(url: string): Promise<HostedCatalog> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT);
  try {
    const response = await fetch(`${url}?t=${Date.now()}`, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`catalog_http_${response.status}`);
    const payload = (await response.json()) as unknown;
    if (!isCatalog(payload)) throw new Error('catalog_invalid');
    return payload;
  } finally {
    window.clearTimeout(timer);
  }
}

export function readCachedCatalog(): HostedCatalog | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HostedCatalog;
    return isCatalog(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function loadHostedCatalog(): Promise<HostedCatalogResult> {
  try {
    const catalog = await fetchCatalogJson(RAW_BASE + 'catalog.json');
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(catalog));
    } catch {
      // storage may be full; the in-memory catalog still works
    }
    return { catalog, fromCache: false };
  } catch {
    try {
      const catalog = await fetchCatalogJson(CDN_BASE + 'catalog.json');
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(catalog));
      } catch {
        // ignore storage errors
      }
      return { catalog, fromCache: false };
    } catch {
      const cached = readCachedCatalog();
      if (cached) return { catalog: cached, fromCache: true };
      throw new Error('catalog_unavailable');
    }
  }
}

export function hostedDownloadUrl(book: CatalogBook): string {
  if (book.downloadUrl) return book.downloadUrl;
  return RELEASE_BASE + encodeURIComponent(book.file);
}

export function hostedCoverUrl(book: CatalogBook): string {
  if (/^https?:\/\//i.test(book.cover)) return book.cover;
  return RAW_BASE + book.cover.split('/').map(encodeURIComponent).join('/');
}

export function catalogBookToItem(book: CatalogBook): LibraryItem {
  const downloadUrl = hostedDownloadUrl(book);
  return {
    id: `hosted:${book.id}`,
    source: 'hosted',
    sourceLabel: HOSTED_SOURCE_LABEL,
    title: book.title,
    authors: book.authors,
    year: book.year,
    publisher: book.publisher,
    language: book.language,
    license: book.license,
    subject: book.category,
    description: book.description,
    sourceUrl: book.sourceUrl,
    readUrl: downloadUrl,
    downloadUrl,
    coverUrl: hostedCoverUrl(book),
    type: 'book',
    category: book.category,
  };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '—';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
