import { useMemo, useState, type FormEvent } from 'react';
import {
  BookMarked,
  Check,
  Clipboard,
  ExternalLink,
  Library,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  ShieldX,
  Trash2,
} from 'lucide-react';
import { REFERENCE_TYPES, type ReferenceType } from '@shared/academic';
import type { Project, Reference } from '../../lib/projects/types';
import { createReference } from '../../lib/projects/factory';
import { itemToReferenceInput } from '../../lib/library/helpers';
import { LibraryPicker } from '../library/LibraryPicker';
import { referenceFormSchema } from '../../lib/validation';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { guidelinesContent } from '../../content/guidelines';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Field';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { cn, formatNumber } from '../../lib/utils';

interface ReferencesPanelProps {
  project: Project;
  updateProject: (updater: (project: Project) => Project) => void;
}

type Filter = 'all' | 'verified' | 'unverified';

const blankForm = {
  author: '',
  title: '',
  year: '',
  url: '',
  type: 'book' as ReferenceType,
  publisher: '',
  place: '',
  edition: '',
  page: '',
  notes: '',
  verified: false,
};

export function ReferencesPanel({ project, updateProject }: ReferencesPanelProps) {
  const { t, language, locale } = useLanguage();
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...blankForm });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<Reference | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return project.references.filter((reference) => {
      const matchesFilter =
        filter === 'all' || (filter === 'verified' ? reference.verified : !reference.verified);
      const matchesQuery =
        !needle ||
        [reference.author, reference.title, reference.url, reference.year, reference.notes]
          .join(' ')
          .toLocaleLowerCase()
          .includes(needle);
      return matchesFilter && matchesQuery;
    });
  }, [filter, project.references, query]);

  const unverifiedCount = project.references.filter((reference) => !reference.verified).length;
  const verifiedCount = project.references.length - unverifiedCount;
  const sources = guidelinesContent[language].sources;

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...blankForm });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (reference: Reference) => {
    setEditingId(reference.id);
    setForm({
      author: reference.author,
      title: reference.title,
      year: reference.year,
      url: reference.url,
      type: reference.type,
      publisher: reference.publisher ?? '',
      place: reference.place ?? '',
      edition: reference.edition ?? '',
      page: reference.page ?? '',
      notes: reference.notes,
      verified: reference.verified,
    });
    setErrors({});
    setFormOpen(true);
  };

  const saveReference = async (event: FormEvent) => {
    event.preventDefault();
    const result = referenceFormSchema.safeParse(form);
    if (!result.success) {
      const next: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const field = String(issue.path[0] ?? 'form');
        if (next[field]) continue;
        const messages: Record<string, string> = {
          author: t('references.validationAuthor'),
          title: t('references.validationTitle'),
          year: t('references.validationYear'),
          url: t('references.validationUrl'),
        };
        next[field] = messages[field] ?? t('common.error');
      }
      setErrors(next);
      return;
    }
    setSaving(true);
    const values = result.data;
    if (editingId) {
      updateProject((current) => ({
        ...current,
        references: current.references.map((reference) =>
          reference.id === editingId ? { ...reference, ...values } : reference,
        ),
      }));
      toast({ variant: 'success', title: t('references.updated') });
    } else {
      const reference = createReference(values);
      updateProject((current) => ({ ...current, references: [...current.references, reference] }));
      toast({ variant: 'success', title: t('references.added') });
    }
    setFormOpen(false);
    setSaving(false);
  };

  const toggleVerified = (reference: Reference) => {
    updateProject((current) => ({
      ...current,
      references: current.references.map((item) =>
        item.id === reference.id ? { ...item, verified: !item.verified } : item,
      ),
    }));
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    updateProject((current) => ({
      ...current,
      references: current.references.filter((reference) => reference.id !== deleteTarget.id),
    }));
    setDeleteTarget(null);
    toast({ variant: 'success', title: t('references.deleted') });
  };

  const copyCitation = async (reference: Reference) => {
    const citation = `${reference.author} (${reference.year || 'n.d.'}). ${reference.title}.${reference.url ? ` ${reference.url}` : ''}`;
    try {
      await navigator.clipboard.writeText(citation);
      toast({ variant: 'success', title: t('references.copied') });
    } catch {
      toast({ variant: 'error', title: t('common.error') });
    }
  };

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0 space-y-4">
        <Card className="p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">{t('references.title')}</h2>
              <p className="mt-1 max-w-2xl text-xs leading-6 text-muted">{t('references.subtitle')}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setLibraryOpen(true)} className="shrink-0">
                <Library className="h-4 w-4" aria-hidden="true" />
                {t('library.assistantSearch')}
              </Button>
              <Button onClick={openCreate} className="shrink-0">
                <Plus className="h-4 w-4" aria-hidden="true" />
                {t('references.add')}
              </Button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge variant="green">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              {formatNumber(verifiedCount, locale)} {t('references.verifiedLabel')}
            </Badge>
            <Badge variant="amber">
              <ShieldX className="h-3 w-3" aria-hidden="true" />
              {formatNumber(unverifiedCount, locale)} {t('references.unverifiedLabel')}
            </Badge>
          </div>

          {unverifiedCount > 0 ? (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] font-semibold text-amber-900">
              {t('references.warningUnverified', { count: unverifiedCount })}
            </div>
          ) : null}

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-slate-400" aria-hidden="true" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('references.searchPlaceholder')}
                className="ps-9"
              />
            </div>
            <Select value={filter} onChange={(event) => setFilter(event.target.value as Filter)} className="sm:w-48" aria-label={t('common.status')}>
              <option value="all">{t('references.filterAll')}</option>
              <option value="verified">{t('references.verified')}</option>
              <option value="unverified">{t('references.unverified')}</option>
            </Select>
          </div>
        </Card>

        {project.references.length === 0 ? (
          <EmptyState
            icon={Library}
            title={t('references.emptyTitle')}
            body={t('references.emptyBody')}
            action={<Button onClick={openCreate}>{t('references.addFirst')}</Button>}
          />
        ) : filtered.length === 0 ? (
          <EmptyState icon={Search} title={t('references.noResults')} body={t('references.searchPlaceholder')} />
        ) : (
          <div className="space-y-3">
            {filtered.map((reference) => (
              <Card key={reference.id} className="p-4 transition hover:shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="slate">{t(`references.types.${reference.type}`)}</Badge>
                      <Badge variant={reference.verified ? 'green' : 'amber'}>
                        {reference.verified ? t('references.verifiedLabel') : t('references.unverifiedLabel')}
                      </Badge>
                      <span className="text-[10px] text-slate-400">{reference.year || t('common.notAvailable')}</span>
                    </div>
                    <h3 className="mt-2 font-display text-sm font-bold text-ink">{reference.title}</h3>
                    <p className="mt-0.5 text-xs text-muted">{reference.author}</p>
                    {reference.url ? (
                      <a
                        href={reference.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline"
                        dir="ltr"
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        {reference.url}
                      </a>
                    ) : null}
                    {reference.notes ? (
                      <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-5 text-muted">{reference.notes}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={() => toggleVerified(reference)}
                      aria-label={reference.verified ? t('references.markUnverified') : t('references.markVerified')}
                      title={reference.verified ? t('references.unverifiedHint') : t('references.verifiedHint')}
                      className={reference.verified ? 'text-emerald-600' : 'text-amber-600'}
                    >
                      <ShieldCheck className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="iconSm" onClick={() => void copyCitation(reference)} aria-label={t('references.copyCitation')} title={t('references.copyCitation')}>
                      <Clipboard className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="iconSm" onClick={() => openEdit(reference)} aria-label={t('references.edit')} title={t('references.edit')}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="iconSm" onClick={() => setDeleteTarget(reference)} aria-label={t('common.delete')} title={t('common.delete')} className="text-rose-600 hover:bg-rose-50">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6">
        <Card className="border-emerald-100 bg-emerald-50/40 p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold text-ink">{t('references.verified')}</h2>
          </div>
          <p className="mt-2 text-[11px] leading-6 text-muted">{t('references.verifiedHint')}</p>
          <div className="mt-3 space-y-1.5 text-[11px] leading-5 text-emerald-900/80">
            <p className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{t('references.unverifiedHint')}</p>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-brand-600" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold text-ink">{t('references.databasesTitle')}</h2>
          </div>
          <p className="mt-2 text-[11px] leading-6 text-muted">{t('references.databasesBody')}</p>
          <div className="mt-3 space-y-2">
            {sources.map((source) => (
              <a
                key={source.url}
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 text-xs font-bold text-ink transition hover:border-brand-200 hover:bg-brand-25"
              >
                {source.name}
                <ExternalLink className="h-3.5 w-3.5 text-muted group-hover:text-brand-600" aria-hidden="true" />
              </a>
            ))}
            <div className="rounded-xl border border-line bg-slate-50 px-3 py-2.5 text-xs font-semibold text-muted">
              {t('references.databaseLibrary')}
            </div>
          </div>
        </Card>
      </aside>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? t('references.edit') : t('references.add')}
        size="lg"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>{t('common.cancel')}</Button>
            <Button form="reference-form" type="submit" loading={saving}>{t('references.save')}</Button>
          </>
        }
      >
        <form id="reference-form" onSubmit={(event) => void saveReference(event)} className="space-y-4" noValidate>
          <Field label={t('references.author')} htmlFor="ref-author" error={errors.author} required>
            <Input
              id="ref-author"
              value={form.author}
              onChange={(event) => setForm({ ...form, author: event.target.value })}
              placeholder={t('references.authorPlaceholder')}
              aria-invalid={Boolean(errors.author)}
            />
          </Field>
          <Field label={t('references.titleField')} htmlFor="ref-title" error={errors.title} required>
            <Input
              id="ref-title"
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              placeholder={t('references.titlePlaceholder')}
              aria-invalid={Boolean(errors.title)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('references.year')} htmlFor="ref-year" error={errors.year}>
              <Input
                id="ref-year"
                inputMode="numeric"
                value={form.year}
                onChange={(event) => setForm({ ...form, year: event.target.value })}
                placeholder={t('references.yearPlaceholder')}
                aria-invalid={Boolean(errors.year)}
              />
            </Field>
            <Field label={t('references.type')} htmlFor="ref-type">
              <Select id="ref-type" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as ReferenceType })}>
                {REFERENCE_TYPES.map((type) => (
                  <option key={type} value={type}>{t(`references.types.${type}`)}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('references.place')} htmlFor="ref-place">
              <Input id="ref-place" value={form.place} onChange={(event) => setForm({ ...form, place: event.target.value })} placeholder={t('references.placePlaceholder')} />
            </Field>
            <Field label={t('references.publisher')} htmlFor="ref-publisher">
              <Input id="ref-publisher" value={form.publisher} onChange={(event) => setForm({ ...form, publisher: event.target.value })} placeholder={t('references.publisherPlaceholder')} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('references.edition')} htmlFor="ref-edition">
              <Input id="ref-edition" value={form.edition} onChange={(event) => setForm({ ...form, edition: event.target.value })} placeholder={t('references.editionPlaceholder')} />
            </Field>
            <Field label={t('references.page')} htmlFor="ref-page">
              <Input id="ref-page" value={form.page} onChange={(event) => setForm({ ...form, page: event.target.value })} placeholder={t('references.pageRangePlaceholder')} />
            </Field>
          </div>
          <Field label={t('references.url')} htmlFor="ref-url" error={errors.url}>
            <Input
              id="ref-url"
              dir="ltr"
              value={form.url}
              onChange={(event) => setForm({ ...form, url: event.target.value })}
              placeholder={t('references.urlOptional')}
              className="text-start"
              aria-invalid={Boolean(errors.url)}
            />
          </Field>
          <Field label={t('references.notes')} htmlFor="ref-notes">
            <Textarea
              id="ref-notes"
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
              placeholder={t('references.notesPlaceholder')}
              className="min-h-20"
            />
          </Field>
          <label className={cn('flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition', form.verified ? 'border-emerald-200 bg-emerald-50/60' : 'border-line bg-slate-50/60')}>
            <input
              type="checkbox"
              checked={form.verified}
              onChange={(event) => setForm({ ...form, verified: event.target.checked })}
              className="mt-0.5 h-4 w-4 accent-emerald-600"
            />
            <span>
              <span className="block text-xs font-bold text-ink">{t('references.verifiedLabel')}</span>
              <span className="mt-0.5 block text-[11px] leading-5 text-muted">{t('references.verifiedHint')}</span>
            </span>
          </label>
        </form>
      </Modal>

      <Modal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        title={t('library.assistantSearch')}
        description={t('library.referenceAdded')}
        size="lg"
        closeLabel={t('common.close')}
      >
        <LibraryPicker
          onSelect={(item) => {
            const reference = createReference(itemToReferenceInput(item));
            updateProject((current) => ({ ...current, references: [...current.references, reference] }));
            setLibraryOpen(false);
            toast({ variant: 'success', title: t('library.addedToReference') });
          }}
        />
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('references.deleteTitle')}
        body={t('references.deleteBody', { title: deleteTarget?.title ?? '' })}
        confirmLabel={t('common.delete')}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
