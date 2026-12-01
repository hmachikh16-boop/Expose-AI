import type { LibraryItem } from '@shared/library';

export interface LibraryFolder {
  id: string;
  name: string;
  bookIds: string[];
  createdAt: string;
}

export interface SavedBook {
  id: string;
  item: LibraryItem;
  savedAt: string;
  localName?: string;
}

export interface ReadingRecord {
  bookId: string;
  title: string;
  page: number;
  updatedAt: string;
}

export interface BookNote {
  id: string;
  bookId: string;
  page: number;
  text: string;
  citation: string;
  createdAt: string;
}

export interface LibraryState {
  schemaVersion: 1;
  favorites: string[];
  folders: LibraryFolder[];
  saved: SavedBook[];
  history: Record<string, ReadingRecord>;
  notes: BookNote[];
}
