import { useEffect, useRef, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChevronLeft, ChevronRight, Minus, Plus, Search, X } from 'lucide-react';
import type { LibraryItem } from '@shared/library';
import type { BookNote } from '../../features/library/types';
import { createId } from '../../lib/projects/factory';
import { useLanguage } from '../../i18n/LanguageContext';
import { Button } from '../ui/Button';
import { Input } from '../ui/Field';
import { cn } from '../../lib/utils';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

interface PdfReaderProps {
  book: LibraryItem | null;
  source: string;
  initialPage?: number;
  onClose: () => void;
  onRecordPage: (bookId: string, title: string, page: number) => void;
  onAddNote: (note: BookNote) => void;
}

export function PdfReader({ book, source, initialPage = 1, onClose, onRecordPage, onAddNote }: PdfReaderProps) {
  const { t } = useLanguage();
  const [pdf, setPdf] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(Math.max(1, initialPage));
  const [zoom, setZoom] = useState(1.2);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<number[]>([]);
  const [selection, setSelection] = useState('');
  const [noteText, setNoteText] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const sourceRef = useRef(source);
  sourceRef.current = source;

  useEffect(() => {
    let active = true;
    let document: pdfjs.PDFDocumentProxy | null = null;
    setLoading(true);
    setError('');
    setPdf(null);
    (async () => {
      try {
        const src = sourceRef.current;
        const task = src.startsWith('blob:') || src.startsWith('data:')
          ? pdfjs.getDocument({ url: src })
          : pdfjs.getDocument({ url: src });
        document = await task.promise;
        if (!active) {
          await document.cleanup();
          return;
        }
        setPdf(document);
        setPage((current) => Math.min(current, document?.numPages ?? 1));
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'pdf_load_error');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      void document?.cleanup();
    };
  }, [source]);

  useEffect(() => {
    if (!pdf || !canvasRef.current || !textLayerRef.current) return;
    let active = true;
    (async () => {
      try {
        const currentPage = await pdf.getPage(page);
        const viewport = currentPage.getViewport({ scale: zoom });
        const canvas = canvasRef.current;
        const textLayer = textLayerRef.current;
        if (!canvas || !textLayer) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        await currentPage.render({ canvas, viewport }).promise;
        if (!active) return;
        textLayer.innerHTML = '';
        textLayer.style.width = `${viewport.width}px`;
        textLayer.style.height = `${viewport.height}px`;
        const content = await currentPage.getTextContent();
        const layer = new pdfjs.TextLayer({
          textContentSource: content,
          container: textLayer,
          viewport,
        });
        await layer.render();
      } catch {
        // render errors are surfaced by the loading state on the next page change
      }
    })();
    return () => {
      active = false;
    };
  }, [pdf, page, zoom]);

  useEffect(() => {
    if (pdf) onRecordPage(book?.id ?? 'local', book?.title ?? t('library.readLocalPdf'), page);
  }, [book?.id, book?.title, onRecordPage, page, pdf, t]);

  const runSearch = async () => {
    if (!pdf || !query.trim()) {
      setMatches([]);
      return;
    }
    const found: number[] = [];
    const needle = query.trim().toLowerCase();
    const maxPages = Math.min(60, pdf.numPages);
    for (let index = 1; index <= maxPages; index += 1) {
      const currentPage = await pdf.getPage(index);
      const content = await currentPage.getTextContent();
      const text = content.items.map((item) => ('str' in item ? item.str : '')).join(' ');
      if (text.toLowerCase().includes(needle)) found.push(index);
    }
    setMatches(found);
    if (found.length > 0) setPage(found[0]);
  };

  const saveNote = () => {
    if (!selection.trim()) return;
    const author = book?.authors.join(', ') ?? '';
    const year = book?.year ?? '';
    const title = book?.title ?? t('library.readLocalPdf');
    const citation = `${author ? `${author} ` : ''}(${year || '—'}). ${title}, ${t('library.page')} ${page}. « ${selection.trim().slice(0, 400)} »`;
    onAddNote({
      id: createId(),
      bookId: book?.id ?? 'local',
      page,
      text: noteText.trim() || selection.trim(),
      citation,
      createdAt: new Date().toISOString(),
    });
    setSelection('');
    setNoteText('');
  };

  return (
    <div className="fixed inset-0 z-[96] flex flex-col bg-slate-950/95 text-white" role="dialog" aria-modal="true" aria-label={t('library.reader')}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/5 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{book?.title ?? t('library.readLocalPdf')}</p>
          <p className="text-[11px] text-white/60">{t('library.lastPage')}: {page} / {pdf?.numPages ?? '—'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto h-3.5 w-3.5 text-white/50" aria-hidden="true" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void runSearch();
              }}
              placeholder={t('common.search')}
              className="h-9 w-40 border-white/15 bg-white/10 ps-8 text-xs text-white placeholder:text-white/40 sm:w-56"
            />
          </div>
          <Button size="sm" variant="outlineWhite" onClick={() => void runSearch()}>{t('common.search')}</Button>
          <Button size="iconSm" variant="outlineWhite" onClick={() => setZoom((value) => Math.max(0.6, Number((value - 0.2).toFixed(2))))} aria-label={t('library.zoomOut')}>
            <Minus className="h-4 w-4" />
          </Button>
          <span className="w-12 text-center text-[11px] font-bold">{Math.round(zoom * 100)}%</span>
          <Button size="iconSm" variant="outlineWhite" onClick={() => setZoom((value) => Math.min(2.4, Number((value + 0.2).toFixed(2))))} aria-label={t('library.zoomIn')}>
            <Plus className="h-4 w-4" />
          </Button>
          <Button size="iconSm" variant="outlineWhite" onClick={onClose} aria-label={t('library.closeReader')}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {matches.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-brand-950/40 px-4 py-2 text-[11px]">
          <span className="font-bold text-brand-200">{matches.length} {t('library.page')}</span>
          {matches.slice(0, 20).map((value) => (
            <button key={value} type="button" onClick={() => setPage(value)} className={cn('rounded-md px-2 py-1 font-semibold transition', value === page ? 'bg-brand-500 text-white' : 'bg-white/10 hover:bg-white/20')}>
              {value}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex-1 overflow-auto p-4" onMouseUp={() => setSelection(window.getSelection()?.toString().trim() ?? '')}>
        {loading ? <p className="py-20 text-center text-sm text-white/60">{t('common.loading')}</p> : null}
        {error ? <p className="py-20 text-center text-sm text-rose-300">{error}</p> : null}
        {pdf ? (
          <div className="mx-auto w-fit bg-white shadow-2xl">
            <div className="relative">
              <canvas ref={canvasRef} className="block" />
              <div ref={textLayerRef} className="textLayer absolute inset-0 overflow-hidden opacity-40" dir="auto" />
            </div>
          </div>
        ) : null}
      </div>

      {selection ? (
        <div className="border-t border-white/10 bg-white/5 p-4">
          <p className="text-xs font-bold">{t('library.highlightNote')}</p>
          <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-white/70">« {selection.slice(0, 240)} »</p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Input value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder={t('library.noteText')} className="border-white/15 bg-white/10 text-white placeholder:text-white/40" />
            <Button size="sm" variant="outlineWhite" onClick={saveNote}>{t('library.createCitation')}</Button>
          </div>
        </div>
      ) : null}

      <footer className="flex items-center justify-center gap-3 border-t border-white/10 bg-white/5 py-3">
        <Button size="sm" variant="outlineWhite" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
          <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          {t('library.prev')}
        </Button>
        <Input
          type="number"
          min={1}
          max={pdf?.numPages ?? 1}
          value={page}
          onChange={(event) => setPage(Math.min(pdf?.numPages ?? 1, Math.max(1, Number(event.target.value) || 1)))}
          className="h-9 w-20 border-white/15 bg-white/10 text-center text-white"
          aria-label={t('library.jumpToPage')}
        />
        <Button size="sm" variant="outlineWhite" disabled={page >= (pdf?.numPages ?? 1)} onClick={() => setPage((value) => Math.min(pdf?.numPages ?? 1, value + 1))}>
          {t('library.next')}
          <ChevronRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
        </Button>
      </footer>
    </div>
  );
}
