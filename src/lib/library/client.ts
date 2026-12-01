import type { LibraryCategoryId, LibraryResponse } from '@shared/library';

export interface LibraryQuery {
  q: string;
  category: LibraryCategoryId;
  language: string;
  yearFrom: number;
  limit?: number;
}

export async function searchLibrary(query: LibraryQuery, signal?: AbortSignal): Promise<LibraryResponse> {
  const params = new URLSearchParams({
    q: query.q,
    category: query.category,
    language: query.language,
    yearFrom: String(query.yearFrom),
    limit: String(query.limit ?? 24),
  });
  const response = await fetch(`/api/library?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    signal,
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`library_http_${response.status}`);
  return (await response.json()) as LibraryResponse;
}

export function libraryNeedsInternet(): boolean {
  return true;
}
