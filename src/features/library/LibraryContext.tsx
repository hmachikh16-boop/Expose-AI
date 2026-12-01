import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LibraryItem } from '@shared/library';
import { desktopGetLibraryState, desktopSetLibraryState } from '../../lib/desktop/db';
import { isDesktopRuntime } from '../../lib/desktop/runtime';
import type { BookNote, LibraryState } from './types';

const STORAGE_KEY = 'expose.library.v1';

function emptyState(): LibraryState {
  return { schemaVersion: 1, favorites: [], folders: [], saved: [], history: {}, notes: [] };
}

function readLocal(): LibraryState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as Partial<LibraryState>;
    return {
      schemaVersion: 1,
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      folders: Array.isArray(parsed.folders) ? parsed.folders : [],
      saved: Array.isArray(parsed.saved) ? parsed.saved : [],
      history: parsed.history && typeof parsed.history === 'object' ? parsed.history : {},
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    };
  } catch {
    return emptyState();
  }
}

interface LibraryContextValue {
  state: LibraryState;
  ready: boolean;
  toggleFavorite: (bookId: string) => void;
  createFolder: (name: string) => string | null;
  addToFolder: (folderId: string, bookId: string) => void;
  removeFromFolder: (folderId: string, bookId: string) => void;
  saveBook: (item: LibraryItem, localName?: string) => void;
  removeSaved: (bookId: string) => void;
  recordReading: (item: LibraryItem, page: number) => void;
  addNote: (note: BookNote) => void;
  removeNote: (noteId: string) => void;
  replaceState: (next: LibraryState) => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LibraryState>(emptyState);
  const [ready, setReady] = useState(false);
  const skip = useRef(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      let loaded = readLocal();
      if (isDesktopRuntime()) {
        try {
          const raw = await desktopGetLibraryState('library');
          if (raw) loaded = JSON.parse(raw) as LibraryState;
        } catch {
          // fall back to localStorage state
        }
      }
      if (mounted) {
        setState(loaded);
        setReady(true);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (skip.current) {
      skip.current = false;
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage full or unavailable
    }
    if (isDesktopRuntime()) {
      void desktopSetLibraryState('library', JSON.stringify(state)).catch(() => undefined);
    }
  }, [state, ready]);

  const mutate = useCallback((updater: (current: LibraryState) => LibraryState) => {
    setState((current) => updater(current));
  }, []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      state,
      ready,
      toggleFavorite: (bookId) =>
        mutate((current) => ({
          ...current,
          favorites: current.favorites.includes(bookId)
            ? current.favorites.filter((id) => id !== bookId)
            : [...current.favorites, bookId],
        })),
      createFolder: (name) => {
        const trimmed = name.trim();
        if (!trimmed) return null;
        const id = `folder-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        mutate((current) => ({
          ...current,
          folders: [...current.folders, { id, name: trimmed, bookIds: [], createdAt: new Date().toISOString() }],
        }));
        return id;
      },
      addToFolder: (folderId, bookId) =>
        mutate((current) => ({
          ...current,
          folders: current.folders.map((folder) =>
            folder.id === folderId && !folder.bookIds.includes(bookId)
              ? { ...folder, bookIds: [...folder.bookIds, bookId] }
              : folder,
          ),
        })),
      removeFromFolder: (folderId, bookId) =>
        mutate((current) => ({
          ...current,
          folders: current.folders.map((folder) =>
            folder.id === folderId ? { ...folder, bookIds: folder.bookIds.filter((id) => id !== bookId) } : folder,
          ),
        })),
      saveBook: (item, localName) =>
        mutate((current) => ({
          ...current,
          saved: current.saved.some((book) => book.id === item.id)
            ? current.saved
            : [...current.saved, { id: item.id, item, savedAt: new Date().toISOString(), localName }],
        })),
      removeSaved: (bookId) =>
        mutate((current) => ({ ...current, saved: current.saved.filter((book) => book.id !== bookId) })),
      recordReading: (item, page) =>
        mutate((current) => ({
          ...current,
          history: {
            ...current.history,
            [item.id]: { bookId: item.id, title: item.title, page, updatedAt: new Date().toISOString() },
          },
        })),
      addNote: (note) => mutate((current) => ({ ...current, notes: [...current.notes, note] })),
      removeNote: (noteId) => mutate((current) => ({ ...current, notes: current.notes.filter((note) => note.id !== noteId) })),
      replaceState: (next) => mutate(() => next),
    }),
    [mutate, state, ready],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const context = useContext(LibraryContext);
  if (!context) throw new Error('useLibrary must be used inside LibraryProvider');
  return context;
}
