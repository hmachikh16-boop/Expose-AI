import { useState } from 'react';
import { BookOpen, Check, Download, Heart, Info, Plus, Trash2 } from 'lucide-react';
import type { CatalogBook, LibraryItem } from '@shared/library';
import { LIBRARY_CATEGORIES } from '@shared/library';
import { useLanguage } from '../../i18n/LanguageContext';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { cn } from '../../lib/utils';
import { formatBytes } from '../../lib/library/catalog';

interface HostedBookCardProps {
  book: CatalogBook;
  item: LibraryItem;
  favorite: boolean;
  downloaded: boolean;
  progress?: number;
  onRead: () => void;
  onReadOnline: () => void;
  onDownload: () => void;
  onRemove: () => void;
  onDetails: () => void;
  onReference: () => void;
  onFavorite: () => void;
}

export function HostedBookCard({
  book,
  item,
  favorite,
  downloaded,
  progress,
  onRead,
  onReadOnline,
  onDownload,
  onRemove,
  onDetails,
  onReference,
  onFavorite,
}: HostedBookCardProps) {
  const { t, language } = useLanguage();
  const [coverFailed, setCoverFailed] = useState(false);
  const category = LIBRARY_CATEGORIES.find((entry) => entry.id === book.category);
  const categoryLabel = category ? category.label[language] ?? category.label.ar : book.category;
  const downloading = typeof progress === 'number' && progress > 0 && progress < 1;
  const percent = Math.round((progress ?? 0) * 100);

  return (
    <Card className="group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-card">
      <div className="relative aspect-[3/4] overflow-hidden bg-gradient-to-br from-brand-800 via-brand-600 to-brand-300">
        {!coverFailed ? (
          <img
            src={item.coverUrl}
            alt={book.title}
            loading="lazy"
            onError={() => setCoverFailed(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center text-white/90">
            <BookOpen className="h-12 w-12" aria-hidden="true" />
            <p className="line-clamp-4 font-display text-sm font-bold leading-6">{book.title}</p>
          </div>
        )}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/55 to-transparent p-2.5">
          <Badge variant="outline" className="border-white/25 bg-black/25 text-[10px] text-white ring-white/20">{categoryLabel}</Badge>
          <button
            type="button"
            onClick={onFavorite}
            className="rounded-lg bg-black/30 p-1.5 text-white backdrop-blur transition hover:bg-black/50"
            aria-label={favorite ? t('library.unfavorite') : t('library.favorite')}
          >
            <Heart className={cn('h-4 w-4', favorite && 'fill-rose-400 text-rose-400')} aria-hidden="true" />
          </button>
        </div>
        {downloaded ? (
          <span className="absolute bottom-2 end-2 inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-1 text-[10px] font-bold text-white shadow">
            <Check className="h-3 w-3" aria-hidden="true" />
            {t('library.bookAvailableOffline')}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <button type="button" onClick={onDetails} className="text-start font-display text-sm font-bold leading-6 text-ink transition hover:text-brand-700">
          {book.title}
        </button>
        <p className="mt-1 line-clamp-1 text-[11px] text-muted">{book.authors.join('، ') || '—'}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
          <span>{book.year || '—'}</span>
          <span aria-hidden="true">·</span>
          <span>{formatBytes(book.sizeBytes)}</span>
          {book.words ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{book.words.toLocaleString('ar-DZ')} {t('library.words')}</span>
            </>
          ) : null}
        </div>
        <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-[10px] leading-5 text-slate-500">{book.description || book.publisher || t('library.hostedSource')}</p>

        {downloading ? (
          <div className="mt-3">
            <div className="flex items-center justify-between text-[10px] font-bold text-brand-700">
              <span>{t('library.downloading', { percent })}</span>
              <span>{percent}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-100">
              <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${Math.max(3, percent)}%` }} />
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
            {downloaded ? (
              <Button size="sm" variant="primary" onClick={onRead}>
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {t('library.readDownloaded')}
              </Button>
            ) : (
              <Button size="sm" variant="primary" onClick={onDownload}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {t('library.downloadBook')}
              </Button>
            )}
            {!downloaded ? (
              <Button size="sm" variant="secondary" onClick={onReadOnline}>
                {t('library.readOnline')}
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={onRemove} aria-label={t('library.removeDownload')} title={t('library.removeDownload')}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={onReference} aria-label={t('library.addReference')} title={t('library.addReference')}>
              <Plus className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button size="sm" variant="ghost" onClick={onDetails} aria-label={t('library.bookDetails')} title={t('library.bookDetails')}>
              <Info className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
