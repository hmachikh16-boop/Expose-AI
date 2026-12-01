import { useState } from 'react';
import type { LibraryItem } from '@shared/library';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { searchLibrary } from '../../lib/library/client';
import { Button } from '../ui/Button';
import { Input } from '../ui/Field';
import { Badge } from '../ui/Badge';

export function LibraryPicker({ onSelect }: { onSelect: (item: LibraryItem) => void }) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    setLoading(true);
    try {
      const response = await searchLibrary({ q: query, category: 'all', language: '', yearFrom: 0, limit: 12 });
      setItems(response.items);
    } catch {
      toast({ variant: 'error', title: t('library.error') });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void search(); }} placeholder={t('library.searchPlaceholder')} />
        <Button onClick={() => void search()} loading={loading}>{t('common.search')}</Button>
      </div>
      <div className="max-h-80 space-y-2 overflow-y-auto">
        {items.map((item) => (
          <button key={item.id} type="button" onClick={() => onSelect(item)} className="flex w-full flex-col gap-1 rounded-xl border border-line px-3 py-2.5 text-start transition hover:border-brand-200 hover:bg-brand-25">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-ink">{item.title}</span>
              <Badge variant="slate">{item.sourceLabel}</Badge>
            </span>
            <span className="text-[10px] text-muted">{item.authors.join(', ') || '—'} · {item.year || '—'} · {item.license}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
