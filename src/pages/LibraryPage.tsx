import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Download,
  ExternalLink,
  FolderPlus,
  Heart,
  History,
  LibraryBig,
  NotebookPen,
  Plus,
  RefreshCw,
  Search,
  WifiOff,
} from 'lucide-react';
import { LIBRARY_CATEGORIES, type LibraryCategoryId, type LibraryItem } from '@shared/library';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../contexts/ToastContext';
import { useLibrary } from '../features/library/LibraryContext';
import { useProjects } from '../contexts/ProjectsContext';
import { createReference } from '../lib/projects/factory';
import { searchLibrary, type LibraryQuery } from '../lib/library/client';
import { isOnline } from '../lib/desktop/runtime';
import { badged } from '../lib/library/helpers';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Field';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { PdfReader } from '../components/library/PdfReader';
import { LibraryPicker } from '../components/library/LibraryPicker';
import { cn } from '../lib/utils';

type Tab = 'explore' | 'mine';
type MineTab = 'favorites' | 'saved' | 'history' | 'folders' | 'notes';

export function LibraryPage() {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const { state, toggleFavorite, saveBook, removeSaved, createFolder, addToFolder, recordReading, addNote, removeNote } = useLibrary();
  const { projects, getProject, saveProject } = useProjects();
  const [tab, setTab] = useState<Tab>('explore');
  const [mineTab, setMineTab] = useState<MineTab>('favorites');
  const [query, setQuery] = useState<LibraryQuery>({ q: '', category: 'all', language: '', yearFrom: 0, limit: 24 });
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [sources, setSources] = useState<Array<{ id: string; status: string; count: number; message?: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<LibraryItem | null>(null);
  const [folderFor, setFolderFor] = useState<LibraryItem | null>(null);
  const [folderName, setFolderName] = useState('');
  const [reader, setReader] = useState<{ item: LibraryItem | null; url: string; page: number } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [projectId, setProjectId] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const online = isOnline();

  const runSearch = useMemo(
    () =>
      async (next: LibraryQuery = query) => {
        if (!isOnline()) {
          setError(t('library.offlineNotice'));
          setItems([]);
          return;
        }
        setLoading(true);
        setError('');
        try {
          const response = await searchLibrary(next);
          setItems(response.items);
          setSources(response.sources);
        } catch {
          setError(t('library.error'));
        } finally {
          setLoading(false);
        }
      },
    [query, t],
  );

  useEffect(() => {
    void runSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mineItems = useMemo(() => {
    if (mineTab === 'favorites') return state.saved.filter((book) => state.favorites.includes(book.id)).map((book) => book.item);
    if (mineTab === 'saved') return state.saved.map((book) => book.item);
    if (mineTab === 'history') return Object.values(state.history)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((record) => state.saved.find((book) => book.id === record.bookId)?.item)
      .filter((item): item is LibraryItem => Boolean(item));
    if (mineTab === 'folders') return [];
    return [];
  }, [mineTab, state]);

  const openReader = (item: LibraryItem, page = 1) => {
    const readUrl = item.readUrl || item.sourceUrl;
    if (!readUrl) {
      toast({ variant: 'warning', title: t('library.noDownload') });
      return;
    }
    setReader({ item, url: readUrl, page });
  };

  const openLocalPdf = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setReader({ item: null, url, page: state.history['local']?.page ?? 1 });
    if (fileRef.current) fileRef.current.value = '';
  };

  const addAsReference = (item: LibraryItem) => {
    if (!projects.length) {
      toast({ variant: 'warning', title: t('library.selectProject') });
      return;
    }
    const project = getProject(projectId) ?? projects[0];
    const reference = createReference({
      author: item.authors.join(', ') || t('common.notAvailable'),
      title: item.title,
      year: item.year,
      url: item.sourceUrl,
      type: item.type === 'article' ? 'article' : item.type === 'thesis' ? 'thesis' : 'book',
      publisher: item.publisher,
      place: '',
      edition: '',
      page: '',
      notes: `${badged(item.license, t('library.license'))} — ${item.sourceLabel}`,
      verified: false,
    });
    void saveProject({ ...project, references: [...project.references, reference] });
    setPickerOpen(false);
    toast({ variant: 'success', title: t('library.addedToReference'), description: t('library.referenceAdded') });
  };

  const categoryLabel = (id: LibraryCategoryId) => {
    const category = LIBRARY_CATEGORIES.find((entry) => entry.id === id);
    return category ? category.label[language] ?? category.label.ar : id;
  };

  return (
    <div className="page-container py-7 sm:py-9">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-600">Academic Library</p>
          <h1 className="page-title mt-1">{t('library.title')}</h1>
          <p className="page-subtitle">{t('library.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
            <BookMarked className="h-4 w-4" aria-hidden="true" />
            {t('library.openLocalPdf')}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void runSearch()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t('common.refresh')}
          </Button>
        </div>
        <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(event) => void openLocalPdf(event.target.files?.[0])} aria-label={t('library.openLocalPdf')} />
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-brand-100 bg-brand-25/60 px-4 py-3 text-[11px] leading-6 text-brand-950">
        <LibraryBig className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
        {t('library.disclaimer')}
      </div>

      {!online ? (
        <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-6 text-amber-900">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          {t('library.offlineNotice')}
        </div>
      ) : null}

      <div className="mt-5 flex gap-1 border-b border-line">
        <button type="button" onClick={() => setTab('explore')} className={cn('px-4 py-2.5 text-xs font-bold transition', tab === 'explore' ? 'border-b-2 border-brand-600 text-brand-800' : 'text-muted hover:text-ink')}>
          {t('library.sources')}
        </button>
        <button type="button" onClick={() => setTab('mine')} className={cn('px-4 py-2.5 text-xs font-bold transition', tab === 'mine' ? 'border-b-2 border-brand-600 text-brand-800' : 'text-muted hover:text-ink')}>
          {t('library.myLibrary')}
        </button>
      </div>

      {tab === 'explore' ? (
        <div className="mt-5 space-y-5">
          <Card className="p-4 sm:p-5">
            <div className="relative">
              <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
              <Input
                value={query.q}
                onChange={(event) => setQuery({ ...query, q: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void runSearch();
                }}
                placeholder={t('library.searchPlaceholder')}
                className="ps-9"
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {LIBRARY_CATEGORIES.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => {
                    const next = { ...query, category: category.id };
                    setQuery(next);
                    void runSearch(next);
                  }}
                  className={cn(
                    'rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition',
                    query.category === category.id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-muted hover:bg-brand-50 hover:text-brand-700',
                  )}
                >
                  {categoryLabel(category.id)}
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Field label={t('library.language')} htmlFor="lib-language">
                <Select id="lib-language" value={query.language} onChange={(event) => setQuery({ ...query, language: event.target.value })}>
                  <option value="">{t('library.allLanguages')}</option>
                  <option value="العربية">العربية</option>
                  <option value="Français">Français</option>
                  <option value="English">English</option>
                </Select>
              </Field>
              <Field label={t('library.yearFrom')} htmlFor="lib-year">
                <Input id="lib-year" type="number" min={1500} max={2100} value={query.yearFrom || ''} onChange={(event) => setQuery({ ...query, yearFrom: Number(event.target.value) || 0 })} placeholder="2000" />
              </Field>
              <div className="flex items-end">
                <Button onClick={() => void runSearch()} loading={loading} className="w-full">{t('common.search')}</Button>
              </div>
            </div>
          </Card>

          {sources.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {sources.map((source) => (
                <Badge key={source.id} variant={source.status === 'ok' ? 'green' : 'slate'}>
                  {source.id} · {source.count}
                </Badge>
              ))}
            </div>
          ) : null}

          {error ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">{error}</p> : null}
          {loading ? <p className="py-10 text-center text-sm text-muted">{t('library.loading')}</p> : null}

          {!loading && items.length === 0 ? (
            <EmptyState icon={LibraryBig} title={t('library.noResults')} body={t('library.requiresInternet')} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => (
                <LibraryCard
                  key={item.id}
                  item={item}
                  favorite={state.favorites.includes(item.id)}
                  saved={state.saved.some((book) => book.id === item.id)}
                  onFavorite={() => toggleFavorite(item.id)}
                  onDetails={() => setDetail(item)}
                  onRead={() => openReader(item)}
                  onSave={() => {
                    saveBook(item);
                    toast({ variant: 'success', title: t('library.savedLocally') });
                  }}
                  onFolder={() => setFolderFor(item)}
                  onReference={() => addAsReference(item)}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap gap-1.5">
            {([
              ['favorites', Heart, t('library.favoritesTab')],
              ['saved', BookMarked, t('library.savedTab')],
              ['history', History, t('library.history')],
              ['folders', FolderPlus, t('library.folders')],
              ['notes', NotebookPen, t('library.notes')],
            ] as const).map(([id, Icon, label]) => (
              <button key={id} type="button" onClick={() => setMineTab(id)} className={cn('inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold transition', mineTab === id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-muted hover:bg-brand-50')}>
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          {mineTab === 'folders' ? (
            <Card className="p-5">
              <div className="flex flex-wrap gap-2">
                <Input value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder={t('library.folderName')} className="max-w-xs" />
                <Button onClick={() => { createFolder(folderName); setFolderName(''); }} disabled={!folderName.trim()}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t('library.newFolder')}
                </Button>
              </div>
              <div className="mt-4 space-y-2">
                {state.folders.length === 0 ? <p className="text-sm text-muted">{t('library.folders')}: 0</p> : state.folders.map((folder) => (
                  <div key={folder.id} className="rounded-xl border border-line p-3">
                    <p className="text-sm font-bold text-ink">{folder.name}</p>
                    <p className="mt-1 text-[11px] text-muted">{folder.bookIds.length} {t('library.resultsCount', { count: '' }).trim()}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {folder.bookIds.map((bookId) => {
                        const item = state.saved.find((book) => book.id === bookId)?.item;
                        return item ? <Badge key={bookId} variant="brand">{item.title}</Badge> : null;
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : mineTab === 'notes' ? (
            <div className="grid gap-3 md:grid-cols-2">
              {state.notes.length === 0 ? <EmptyState icon={NotebookPen} title={t('library.notes')} body={t('library.readerStart')} /> : state.notes.map((note) => (
                <Card key={note.id} className="p-4">
                  <p className="text-xs font-bold text-ink">{note.citation}</p>
                  <p className="mt-2 text-[11px] leading-6 text-muted">{note.text}</p>
                  <Button variant="ghost" size="sm" className="mt-2 text-rose-600" onClick={() => removeNote(note.id)}>{t('common.delete')}</Button>
                </Card>
              ))}
            </div>
          ) : mineItems.length === 0 ? (
            <EmptyState icon={BookMarked} title={t('library.myLibrary')} body={t('library.readerStart')} action={<Button onClick={() => setTab('explore')}>{t('library.assistantSearch')}</Button>} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {mineItems.map((item) => (
                <LibraryCard
                  key={item.id}
                  item={item}
                  favorite={state.favorites.includes(item.id)}
                  saved={state.saved.some((book) => book.id === item.id)}
                  onFavorite={() => toggleFavorite(item.id)}
                  onDetails={() => setDetail(item)}
                  onRead={() => openReader(item, state.history[item.id]?.page ?? 1)}
                  onSave={() => removeSaved(item.id)}
                  onFolder={() => setFolderFor(item)}
                  onReference={() => addAsReference(item)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={t('library.bookDetails')} size="lg" closeLabel={t('common.close')}>
        {detail ? (
          <div className="space-y-3 text-xs leading-6">
            <h3 className="font-display text-lg font-bold text-ink">{detail.title}</h3>
            <p><span className="font-bold text-muted">{t('references.author')}:</span> {detail.authors.join(', ') || '—'}</p>
            <p><span className="font-bold text-muted">{t('library.publisher')}:</span> {detail.publisher || '—'} · {detail.year || '—'}</p>
            <p><span className="font-bold text-muted">{t('library.language')}:</span> {detail.language} · {categoryLabel(detail.category)}</p>
            <p><span className="font-bold text-muted">{t('library.license')}:</span> {detail.license}</p>
            {detail.description ? <p className="rounded-xl bg-slate-50 p-3 text-muted">{detail.description}</p> : null}
            <a href={detail.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-brand-700 hover:underline">
              {t('library.sourceLink')}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        ) : null}
      </Modal>

      <Modal open={Boolean(folderFor)} onClose={() => setFolderFor(null)} title={t('library.addToFolder')} size="sm" closeLabel={t('common.close')}>
        <div className="space-y-2">
          {state.folders.map((folder) => (
            <button key={folder.id} type="button" onClick={() => { if (folderFor) addToFolder(folder.id, folderFor.id); setFolderFor(null); }} className="flex w-full items-center justify-between rounded-xl border border-line px-3 py-2.5 text-start text-xs font-bold text-ink hover:border-brand-200 hover:bg-brand-25">
              {folder.name}
              <Plus className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            </button>
          ))}
        </div>
      </Modal>

      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title={t('library.assistantSearch')} size="lg" closeLabel={t('common.close')}>
        <div className="space-y-3">
          <Field label={t('standards.selectProject')} htmlFor="library-project">
            <Select id="library-project" value={projectId || projects[0]?.id || ''} onChange={(event) => setProjectId(event.target.value)}>
              {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
            </Select>
          </Field>
          <LibraryPicker onSelect={addAsReference} />
        </div>
      </Modal>

      {reader ? (
        <PdfReader
          book={reader.item}
          source={reader.url}
          initialPage={reader.page}
          onClose={() => {
            if (reader.url.startsWith('blob:')) URL.revokeObjectURL(reader.url);
            setReader(null);
          }}
          onRecordPage={(bookId, title, page) => {
            const item = state.saved.find((book) => book.id === bookId)?.item ?? reader.item;
            if (item) recordReading(item, page);
            else window.localStorage.setItem('expose.library.localPage', String(page));
            void title;
          }}
          onAddNote={(note) => {
            addNote(note);
            toast({ variant: 'success', title: t('library.noteSaved') });
          }}
        />
      ) : null}
    </div>
  );
}

function LibraryCard({
  item,
  favorite,
  saved,
  onFavorite,
  onDetails,
  onRead,
  onSave,
  onFolder,
  onReference,
}: {
  item: LibraryItem;
  favorite: boolean;
  saved: boolean;
  onFavorite: () => void;
  onDetails: () => void;
  onRead: () => void;
  onSave: () => void;
  onFolder: () => void;
  onReference: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Card className="flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-card">
      <div className="relative flex h-32 items-center justify-center bg-gradient-to-br from-brand-700 via-brand-600 to-brand-400">
        {item.coverUrl ? (
          <img src={item.coverUrl} alt={item.title} className="h-full w-full object-contain" loading="lazy" />
        ) : (
          <BookMarked className="h-10 w-10 text-white/80" aria-hidden="true" />
        )}
        <Badge variant="outline" className="absolute start-2 top-2 bg-white/15 text-white ring-white/20">{item.sourceLabel}</Badge>
        <button type="button" onClick={onFavorite} className="absolute end-2 top-2 rounded-lg bg-white/15 p-1.5 text-white transition hover:bg-white/25" aria-label={favorite ? t('library.unfavorite') : t('library.favorite')}>
          <Heart className={cn('h-4 w-4', favorite && 'fill-rose-400 text-rose-400')} aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <button type="button" onClick={onDetails} className="text-start font-display text-sm font-bold leading-6 text-ink hover:text-brand-700">{item.title}</button>
        <p className="mt-1 line-clamp-1 text-[11px] text-muted">{item.authors.join(', ') || '—'}</p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-muted">
          <span>{item.year || '—'}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{item.publisher || item.sourceLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{item.language}</span>
        </div>
        <p className="mt-2 line-clamp-2 text-[10px] leading-5 text-slate-400">{t('library.license')}: {item.license}</p>
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
          <Button size="sm" variant="soft" onClick={onRead}>{t('library.read')}</Button>
          {item.downloadUrl ? (
            <a href={item.downloadUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink transition hover:border-brand-200 hover:bg-brand-25" title={t('library.downloadAllowed')}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t('library.download')}
            </a>
          ) : (
            <span className="inline-flex h-9 items-center rounded-xl px-2 text-[10px] text-slate-400" title={t('library.downloadRestricted')}>
              {t('library.noDownload')}
            </span>
          )}
          <Button size="sm" variant="ghost" onClick={onSave}>{saved ? t('library.savedLocally') : t('library.saveLocal')}</Button>
          <Button size="sm" variant="ghost" onClick={onFolder} aria-label={t('library.addToFolder')} title={t('library.addToFolder')}>
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button size="sm" variant="ghost" onClick={onReference} aria-label={t('library.addReference')} title={t('library.addReference')}>
            <Plus className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
