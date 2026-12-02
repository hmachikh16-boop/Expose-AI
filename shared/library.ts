export const LIBRARY_CATEGORIES = [
  { id: 'all', label: { ar: 'الكل', fr: 'Tous', en: 'All' } },
  { id: 'business', label: { ar: 'الاقتصاد والتجارة والمحاسبة', fr: 'Économie, commerce et comptabilité', en: 'Economics, business and accounting' } },
  { id: 'law', label: { ar: 'القانون والعلوم السياسية', fr: 'Droit et sciences politiques', en: 'Law and political science' } },
  { id: 'medicine', label: { ar: 'الطب والصيدلة', fr: 'Médecine et pharmacie', en: 'Medicine and pharmacy' } },
  { id: 'engineering', label: { ar: 'الهندسة والتكنولوجيا', fr: 'Ingénierie et technologie', en: 'Engineering and technology' } },
  { id: 'media', label: { ar: 'الإعلام والاتصال', fr: 'Information et communication', en: 'Media and communication' } },
  { id: 'history', label: { ar: 'التاريخ والجغرافيا', fr: 'Histoire et géographie', en: 'History and geography' } },
  { id: 'psychology', label: { ar: 'علم النفس والاجتماع', fr: 'Psychologie et sociologie', en: 'Psychology and sociology' } },
  { id: 'philosophy', label: { ar: 'الفلسفة والأدب', fr: 'Philosophie et littérature', en: 'Philosophy and literature' } },
  { id: 'environment', label: { ar: 'العلوم البيئية والبحار', fr: 'Environnement et sciences marines', en: 'Environment and marine science' } },
  { id: 'science', label: { ar: 'العلوم العامة', fr: 'Sciences', en: 'General science' } },
  { id: 'theses', label: { ar: 'رسائل الماجستير والدكتوراه', fr: 'Mémoires et thèses', en: 'Master’s and doctoral theses' } },
  { id: 'articles', label: { ar: 'المقالات والأبحاث الأكاديمية', fr: 'Articles et recherches', en: 'Articles and academic research' } },
] as const;

export type LibraryCategoryId = (typeof LIBRARY_CATEGORIES)[number]['id'];

export const LIBRARY_SOURCES = [
  { id: 'openlibrary', label: 'Open Library', url: 'https://openlibrary.org' },
  { id: 'doab', label: 'DOAB', url: 'https://directory.doabooks.org' },
  { id: 'oapen', label: 'OAPEN', url: 'https://library.oapen.org' },
  { id: 'gutenberg', label: 'Project Gutenberg (Gutendex)', url: 'https://www.gutenberg.org' },
  { id: 'openstax', label: 'OpenStax', url: 'https://openstax.org' },
  { id: 'obp', label: 'Open Book Publishers', url: 'https://www.openbookpublishers.com' },
  { id: 'openedition', label: 'OpenEdition Books', url: 'https://books.openedition.org' },
] as const;

export type LibrarySourceId = (typeof LIBRARY_SOURCES)[number]['id'] | 'hosted';

export interface LibraryItem {
  id: string;
  source: LibrarySourceId;
  sourceLabel: string;
  title: string;
  authors: string[];
  year: string;
  publisher: string;
  language: string;
  license: string;
  subject: string;
  description: string;
  sourceUrl: string;
  readUrl?: string;
  downloadUrl?: string;
  coverUrl?: string;
  type: 'book' | 'thesis' | 'article';
  category: LibraryCategoryId;
}

export interface CatalogBook {
  id: string;
  title: string;
  authors: string[];
  year: string;
  publisher: string;
  language: string;
  license: string;
  category: LibraryCategoryId;
  description: string;
  words?: number;
  cover: string;
  file: string;
  hosted?: boolean;
  downloadUrl?: string;
  sizeBytes: number;
  sha256?: string;
  sourceUrl: string;
  tags?: string[];
}

export interface HostedCatalog {
  version: number;
  updatedAt: string;
  books: CatalogBook[];
}

export interface LibrarySourceStatus {
  id: LibrarySourceId;
  status: 'ok' | 'error' | 'unavailable';
  count: number;
  message?: string;
}

export interface LibraryResponse {
  items: LibraryItem[];
  sources: LibrarySourceStatus[];
  hasMore: boolean;
}
