import type { LibraryItem } from '@shared/library';

export function badged(value: string, label: string): string {
  return `${label}: ${value || '—'}`;
}

export function itemToReferenceInput(item: LibraryItem) {
  return {
    author: item.authors.join(', ') || '—',
    title: item.title,
    year: item.year,
    url: item.sourceUrl,
    type: item.type === 'article' ? ('article' as const) : item.type === 'thesis' ? ('thesis' as const) : ('book' as const),
    publisher: item.publisher,
    place: '',
    edition: '',
    page: '',
    notes: `${badged(item.license, 'License')} — ${item.sourceLabel}`,
    verified: false,
  };
}
