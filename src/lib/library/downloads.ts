import { invoke } from '@tauri-apps/api/core';
import { BaseDirectory, readFile, remove } from '@tauri-apps/plugin-fs';
import type { CatalogBook } from '@shared/library';
import { isDesktopRuntime } from '../desktop/runtime';
import { hostedDownloadUrl } from './catalog';

const DOWNLOADS_KEY = 'expose.library.downloads.v1';
const BOOKS_DIR = 'books';

export interface DownloadRecord {
  bookId: string;
  bytes: number;
  downloadedAt: string;
}

export function readDownloads(): DownloadRecord[] {
  try {
    const raw = window.localStorage.getItem(DOWNLOADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is DownloadRecord => Boolean(entry && typeof entry.bookId === 'string'));
  } catch {
    return [];
  }
}

function saveDownloads(records: DownloadRecord[]): void {
  try {
    window.localStorage.setItem(DOWNLOADS_KEY, JSON.stringify(records));
  } catch {
    // storage full or unavailable
  }
}

export function getDownload(bookId: string): DownloadRecord | null {
  return readDownloads().find((entry) => entry.bookId === bookId) ?? null;
}

export function isDownloaded(bookId: string): boolean {
  return Boolean(getDownload(bookId));
}

export function bookPath(bookId: string): string {
  return `${BOOKS_DIR}/${bookId}.pdf`;
}

function recordDownload(book: CatalogBook, bytes: number): DownloadRecord {
  const record: DownloadRecord = {
    bookId: book.id,
    bytes,
    downloadedAt: new Date().toISOString(),
  };
  const next = readDownloads().filter((entry) => entry.bookId !== book.id);
  saveDownloads([...next, record]);
  return record;
}

export async function downloadBook(book: CatalogBook, onProgress?: (ratio: number) => void): Promise<DownloadRecord> {
  const url = hostedDownloadUrl(book);
  if (!isDesktopRuntime()) {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.download = book.file;
    anchor.click();
    return recordDownload(book, book.sizeBytes);
  }

  onProgress?.(0.04);
  let fake = 0.04;
  const timer = window.setInterval(() => {
    fake = Math.min(0.92, fake + 0.015);
    onProgress?.(fake);
  }, 700);

  try {
    const bytes = await invoke<number>('download_library_file', {
      url,
      fileName: `${book.id}.pdf`,
    });
    onProgress?.(1);
    return recordDownload(book, bytes || book.sizeBytes);
  } finally {
    window.clearInterval(timer);
  }
}

export async function readDownloadedBook(bookId: string): Promise<string> {
  if (!isDesktopRuntime()) throw new Error('desktop_only');
  const bytes = await readFile(bookPath(bookId), { baseDir: BaseDirectory.AppData });
  const blob = new Blob([bytes], { type: 'application/pdf' });
  return URL.createObjectURL(blob);
}

export async function removeDownload(bookId: string): Promise<void> {
  if (isDesktopRuntime()) {
    try {
      await remove(bookPath(bookId), { baseDir: BaseDirectory.AppData });
    } catch {
      // file may already be gone
    }
  }
  saveDownloads(readDownloads().filter((entry) => entry.bookId !== bookId));
}
