import { useEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import TextAlign from '@tiptap/extension-text-align';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  ChevronUp,
  FileText,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pencil,
  Plus,
  Quote,
  Redo2,
  Settings2,
  StickyNote,
  Table2,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  Eye,
  Library,
} from 'lucide-react';
import type { Chapter, FootnoteSettings, Project } from '../../lib/projects/types';
import { FootnoteMarker } from '../../lib/footnotes/editorExtension';
import {
  buildFootnoteEntries,
  createFootnote,
  removeFootnoteFromProject,
  renumberFootnotes,
  updateFootnotePage,
} from '../../lib/footnotes/domain';
import { chapterTree, deleteChapterCascade, nextOrder } from '../../lib/projects/chapters';
import { createChapter } from '../../lib/projects/factory';
import { countWords, stripHtml } from '../../lib/projects/text';
import { useLanguage } from '../../i18n/LanguageContext';
import { useToast } from '../../contexts/ToastContext';
import { compressImageFile } from '../../lib/utils';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Field, Input, Select, Textarea } from '../ui/Field';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { useStandards } from '../../features/standards/StandardsContext';
import { resolveStandards } from '../../features/standards/apply';
import { cn } from '../../lib/utils';

interface EditorPanelProps {
  project: Project;
  updateProject: (updater: (project: Project) => Project) => void;
}

function ToolButton({
  label,
  icon: Icon,
  onClick,
  active,
  disabled,
}: {
  label: string;
  icon: typeof Bold;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        'grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-white hover:text-brand-700 disabled:opacity-35',
        active && 'bg-white text-brand-700 shadow-sm ring-1 ring-line',
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export function EditorPanel({ project, updateProject }: EditorPanelProps) {
  const { t, locale } = useLanguage();
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<string>(() => project.chapters[0]?.id ?? '');
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [renameTarget, setRenameTarget] = useState<Chapter | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Chapter | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState('');
  const [citationOpen, setCitationOpen] = useState(false);
  const [footnoteOpen, setFootnoteOpen] = useState<'insert' | 'list' | 'settings' | null>(null);
  const [footnoteReferenceId, setFootnoteReferenceId] = useState('');
  const [footnotePage, setFootnotePage] = useState('');
  const [settingsDraft, setSettingsDraft] = useState<FootnoteSettings>(project.footnoteSettings);
  const { profile, catalog } = useStandards();
  const appliedStandards = useMemo(
    () => resolveStandards(profile, catalog, project.language),
    [profile, catalog, project.language],
  );
  const selectedRef = useRef(selectedId);
  const projectRef = useRef(project);
  const fileRef = useRef<HTMLInputElement>(null);

  selectedRef.current = selectedId;
  projectRef.current = project;
  const selectedChapter = project.chapters.find((chapter) => chapter.id === selectedId);
  const tree = useMemo(() => chapterTree(project.chapters), [project.chapters]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } }),
      Image.configure({ allowBase64: true, HTMLAttributes: { class: 'editor-image' } }),
      Placeholder.configure({ placeholder: t('editor.contentPlaceholder') }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      FootnoteMarker.configure({ startNumber: project.footnoteSettings.startNumber }),
    ],
    content: selectedChapter?.content ?? '',
    editorProps: { attributes: { dir: project.language === 'ar' ? 'rtl' : 'ltr', 'aria-label': t('editor.contentPlaceholder') } },
    onUpdate: ({ editor: current }) => {
      const id = selectedRef.current;
      const html = current.getHTML();
      updateProject((currentProject) =>
        renumberFootnotes({
          ...currentProject,
          chapters: currentProject.chapters.map((chapter) =>
            chapter.id === id ? { ...chapter, content: html } : chapter,
          ),
        }),
      );
    },
  });

  useEffect(() => {
    if (!editor) return;
    const current = projectRef.current;
    const renumbered = renumberFootnotes(current);
    const chapter = renumbered.chapters.find((item) => item.id === selectedId);
    editor.commands.setContent(chapter?.content || '', false);
    // Content is applied only when switching chapters; editor.onUpdate owns later changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, selectedId]);

  useEffect(() => {
    editor?.setOptions({
      editorProps: { attributes: { dir: project.language === 'ar' ? 'rtl' : 'ltr', 'aria-label': t('editor.contentPlaceholder') } },
    });
  }, [editor, project.language, t]);

  const addChapter = (parentId: string | null) => {
    const chapter = createChapter(
      parentId ? t('editor.sectionTitle') : t('editor.untitledChapter'),
      nextOrder(project.chapters, parentId),
      parentId,
    );
    updateProject((current) => ({ ...current, chapters: [...current.chapters, chapter] }));
    setSelectedId(chapter.id);
    setRenameTarget(chapter);
    setRenameValue(chapter.title);
  };

  const applyRename = () => {
    if (!renameTarget || !renameValue.trim()) return;
    updateProject((current) => ({
      ...current,
      chapters: current.chapters.map((chapter) =>
        chapter.id === renameTarget.id ? { ...chapter, title: renameValue.trim() } : chapter,
      ),
    }));
    setRenameTarget(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const remaining = deleteChapterCascade(project.chapters, deleteTarget.id);
    updateProject((current) => ({ ...current, chapters: remaining }));
    if (selectedId === deleteTarget.id || remaining.some((chapter) => chapter.parentId === deleteTarget.id)) {
      setSelectedId(remaining[0]?.id ?? '');
    }
    setDeleteTarget(null);
    toast({ variant: 'success', title: t('common.success') });
  };

  const handleImage = async (file: File | undefined) => {
    if (!file || !editor) return;
    try {
      const src = await compressImageFile(file);
      editor.chain().focus().setImage({ src }).run();
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      const message =
        code === 'image_too_large'
          ? t('editor.imageTooLarge')
          : code === 'invalid_image_type'
            ? t('editor.imageTypeError')
            : t('editor.imageError');
      toast({ variant: 'error', title: message });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const applyLink = () => {
    if (!editor) return;
    const value = linkValue.trim();
    if (!/^https?:\/\/\S+$/i.test(value)) {
      toast({ variant: 'error', title: t('editor.linkInvalid') });
      return;
    }
    editor.chain().focus().setLink({ href: value }).run();
    setLinkOpen(false);
    setLinkValue('');
  };

  const insertCitation = (index: number) => {
    const reference = project.references[index];
    if (!editor || !reference) return;
    const label = `${reference.author}، ${reference.year || '—'}`.replace(/[<>]/g, '');
    editor.chain().focus().insertContent({ type: 'text', text: `(${label})` }).run();
    setCitationOpen(false);
  };

  const footnoteEntries = useMemo(
    () => buildFootnoteEntries(project, project.language),
    [project],
  );

  const insertFootnote = () => {
    if (!footnoteReferenceId) {
      toast({ variant: 'warning', title: t('footnotes.warningNoRefSelected') });
      return;
    }
    const note = createFootnote(footnoteReferenceId, footnotePage);
    updateProject((current) => ({ ...current, footnotes: [...current.footnotes, note] }));
    editor
      ?.chain()
      .focus()
      .insertFootnoteMarker({
        noteId: note.id,
        referenceId: footnoteReferenceId,
        number: project.footnotes.length + project.footnoteSettings.startNumber,
      })
      .run();
    setFootnoteOpen(null);
    toast({ variant: 'success', title: t('footnotes.added') });
  };

  const saveFootnoteSettings = () => {
    updateProject((current) =>
      renumberFootnotes({ ...current, footnoteSettings: settingsDraft }),
    );
    setFootnoteOpen(null);
    toast({ variant: 'success', title: t('footnotes.settingsSaved') });
  };

  const safePreviewHtml = (html: string) =>
    DOMPurify.sanitize(html || '', {
      ADD_DATA_URI_TAGS: ['img'],
      ADD_ATTR: ['data-footnote-id', 'data-reference-id', 'data-number'],
    });

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[270px_minmax(0,1fr)]">
      <Card className="overflow-hidden lg:sticky lg:top-6">
        <div className="flex items-center justify-between gap-2 border-b border-line bg-slate-50/60 px-4 py-3">
          <h2 className="font-display text-sm font-bold text-ink">{t('editor.treeTitle')}</h2>
          <Button variant="ghost" size="iconSm" onClick={() => addChapter(null)} aria-label={t('editor.addChapter')} title={t('editor.addChapter')}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="max-h-[520px] overflow-y-auto p-2">
          {tree.length === 0 ? (
            <div className="px-3 py-6 text-center">
              <p className="text-xs leading-6 text-muted">{t('editor.emptyBody')}</p>
              <Button size="sm" className="mt-3" onClick={() => addChapter(null)}>
                {t('editor.addFirstChapter')}
              </Button>
            </div>
          ) : (
            tree.map((chapter) => (
              <div key={chapter.id} className="mb-1">
                <div
                  className={cn(
                    'group flex items-center gap-1 rounded-xl px-1.5 py-1.5 transition',
                    selectedId === chapter.id ? 'bg-brand-50' : 'hover:bg-slate-50',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(chapter.id);
                      setMode('write');
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-start"
                  >
                    <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-lg', selectedId === chapter.id ? 'bg-brand-600 text-white' : 'bg-white text-muted ring-1 ring-line')}>
                      <FileText className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span className={cn('truncate text-xs font-semibold', selectedId === chapter.id ? 'text-brand-900' : 'text-ink')}>
                      {chapter.title || t('editor.untitledChapter')}
                    </span>
                  </button>
                  <div className="hidden shrink-0 items-center group-hover:flex group-focus-within:flex">
                    <button type="button" onClick={() => addChapter(chapter.id)} className="rounded-md p-1 text-muted hover:bg-white hover:text-brand-700" aria-label={t('editor.addSection')} title={t('editor.addSection')}>
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => { setRenameTarget(chapter); setRenameValue(chapter.title); }} className="rounded-md p-1 text-muted hover:bg-white hover:text-brand-700" aria-label={t('editor.rename')} title={t('editor.rename')}>
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => setDeleteTarget(chapter)} className="rounded-md p-1 text-muted hover:bg-white hover:text-rose-600" aria-label={t('editor.delete')} title={t('editor.delete')}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {chapter.children.length > 0 ? (
                  <div className="ms-5 border-s line ps-2">
                    {chapter.children.map((section) => (
                      <div
                        key={section.id}
                        className={cn(
                          'group flex items-center gap-1 rounded-lg px-1.5 py-1.5 transition',
                          selectedId === section.id ? 'bg-brand-50' : 'hover:bg-slate-50',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(section.id);
                            setMode('write');
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 text-start"
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-300" aria-hidden="true" />
                          <span className={cn('truncate text-[11px]', selectedId === section.id ? 'font-bold text-brand-900' : 'text-muted')}>
                            {section.title || t('editor.sectionTitle')}
                          </span>
                        </button>
                        <div className="hidden shrink-0 items-center group-hover:flex">
                          <button type="button" onClick={() => { setRenameTarget(section); setRenameValue(section.title); }} className="rounded-md p-1 text-muted hover:bg-white hover:text-brand-700" aria-label={t('editor.rename')}>
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button type="button" onClick={() => setDeleteTarget(section)} className="rounded-md p-1 text-muted hover:bg-white hover:text-rose-600" aria-label={t('editor.delete')}>
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
        <div className="border-t border-line bg-slate-50/50 px-4 py-3 text-[10px] leading-4 text-muted">
          {t('editor.saveHint')}
        </div>
      </Card>

      <div className="min-w-0">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-slate-50/60 px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label={t('editor.toolbarTitle')}>
              <ToolButton label={t('editor.toolbar.bold')} icon={Bold} onClick={() => editor?.chain().focus().toggleBold().run()} active={editor?.isActive('bold')} />
              <ToolButton label={t('editor.toolbar.italic')} icon={Italic} onClick={() => editor?.chain().focus().toggleItalic().run()} active={editor?.isActive('italic')} />
              <ToolButton label={t('editor.toolbar.underline')} icon={UnderlineIcon} onClick={() => editor?.chain().focus().toggleUnderline().run()} active={editor?.isActive('underline')} />
              <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
              {[1, 2, 3].map((level) => {
                const label = level === 1 ? t('editor.toolbar.heading1') : level === 2 ? t('editor.toolbar.heading2') : t('editor.toolbar.heading3');
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => editor?.chain().focus().toggleHeading({ level: level as 1 | 2 | 3 }).run()}
                    className={cn(
                      'h-8 rounded-lg px-2 text-[11px] font-bold text-muted transition hover:bg-white hover:text-brand-700',
                      editor?.isActive('heading', { level }) && 'bg-white text-brand-700 shadow-sm ring-1 ring-line',
                    )}
                    aria-label={label}
                    title={label}
                  >
                    H{level}
                  </button>
                );
              })}
              <ToolButton label={t('editor.toolbar.paragraph')} icon={FileText} onClick={() => editor?.chain().focus().setParagraph().run()} active={editor?.isActive('paragraph')} />
              <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
              <ToolButton label={t('editor.toolbar.bulletList')} icon={List} onClick={() => editor?.chain().focus().toggleBulletList().run()} active={editor?.isActive('bulletList')} />
              <ToolButton label={t('editor.toolbar.orderedList')} icon={ListOrdered} onClick={() => editor?.chain().focus().toggleOrderedList().run()} active={editor?.isActive('orderedList')} />
              <ToolButton label={t('editor.toolbar.blockquote')} icon={Quote} onClick={() => editor?.chain().focus().toggleBlockquote().run()} active={editor?.isActive('blockquote')} />
              <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
              <ToolButton label={t('editor.toolbar.alignRight')} icon={AlignRight} onClick={() => editor?.chain().focus().setTextAlign('right').run()} active={editor?.isActive({ textAlign: 'right' })} />
              <ToolButton label={t('editor.toolbar.alignCenter')} icon={AlignCenter} onClick={() => editor?.chain().focus().setTextAlign('center').run()} active={editor?.isActive({ textAlign: 'center' })} />
              <ToolButton label={t('editor.toolbar.alignLeft')} icon={AlignLeft} onClick={() => editor?.chain().focus().setTextAlign('left').run()} active={editor?.isActive({ textAlign: 'left' })} />
              <ToolButton label={t('editor.toolbar.justify')} icon={AlignJustify} onClick={() => editor?.chain().focus().setTextAlign('justify').run()} active={editor?.isActive({ textAlign: 'justify' })} />
              <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
              <ToolButton label={t('editor.toolbar.link')} icon={Link2} onClick={() => { setLinkValue(editor?.getAttributes('link').href ?? ''); setLinkOpen(true); }} active={editor?.isActive('link')} />
              <ToolButton label={t('editor.toolbar.image')} icon={ImagePlus} onClick={() => fileRef.current?.click()} />
              <ToolButton label={t('editor.toolbar.table')} icon={Table2} onClick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} active={editor?.isActive('table')} />
              <ToolButton label={t('editor.toolbar.addRow')} icon={Plus} onClick={() => editor?.chain().focus().addRowAfter().run()} disabled={!editor?.isActive('table')} />
              <ToolButton label={t('editor.toolbar.addColumn')} icon={ChevronUp} onClick={() => editor?.chain().focus().addColumnAfter().run()} disabled={!editor?.isActive('table')} />
              <ToolButton label={t('editor.toolbar.deleteTable')} icon={Minus} onClick={() => editor?.chain().focus().deleteTable().run()} disabled={!editor?.isActive('table')} />
              <ToolButton label={t('editor.toolbar.citation')} icon={Library} onClick={() => setCitationOpen(true)} disabled={project.references.length === 0} />
              <ToolButton label={t('footnotes.insert')} icon={StickyNote} onClick={() => { setFootnoteReferenceId(project.references[0]?.id ?? ''); setFootnotePage(''); setFootnoteOpen('insert'); }} disabled={project.references.length === 0} />
              <ToolButton label={t('footnotes.listTitle')} icon={ListOrdered} onClick={() => setFootnoteOpen('list')} />
              <ToolButton label={t('footnotes.settingsTitle')} icon={Settings2} onClick={() => { setSettingsDraft({ ...project.footnoteSettings }); setFootnoteOpen('settings'); }} />
              <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
              <ToolButton label={t('editor.toolbar.undo')} icon={Undo2} onClick={() => editor?.chain().focus().undo().run()} disabled={!editor?.can().undo()} />
              <ToolButton label={t('editor.toolbar.redo')} icon={Redo2} onClick={() => editor?.chain().focus().redo().run()} disabled={!editor?.can().redo()} />
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMode('write')}
                className={cn('rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition', mode === 'write' ? 'bg-brand-600 text-white' : 'text-muted hover:bg-white')}
              >
                {t('editor.write')}
              </button>
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={cn('inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition', mode === 'preview' ? 'bg-brand-600 text-white' : 'text-muted hover:bg-white')}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {t('editor.preview')}
              </button>
            </div>
          </div>

          {mode === 'write' ? (
            selectedChapter ? (
              <div className="rich-editor">
                <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
                  <div className="flex min-w-0 items-center gap-2">
                    <Badge variant="slate">{selectedChapter.parentId ? t('editor.sectionTitle') : t('editor.rootTitle')}</Badge>
                    <h2 className="truncate font-display text-sm font-bold text-ink">{selectedChapter.title || t('editor.untitledChapter')}</h2>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-muted">
                    {t('editor.wordsCount', { count: countWords(stripHtml(selectedChapter.content)).toLocaleString(locale) })}
                  </span>
                </div>
                <EditorContent editor={editor} />
                <div className="border-t border-line bg-slate-50/50 px-5 py-2.5 text-[10px] leading-4 text-muted">
                  {t('editor.tableHint')} · {t('editor.saveHint')}
                </div>
              </div>
            ) : (
              <EmptyState
                icon={BookOpen}
                title={t('editor.selectTitle')}
                body={t('editor.selectBody')}
                action={<Button onClick={() => addChapter(null)}>{t('editor.addFirstChapter')}</Button>}
              />
            )
          ) : (
            <div className="p-4 sm:p-6">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-muted">{t('editor.previewNote')}</p>
                <Badge variant="brand">{t('editor.previewTitle')}</Badge>
              </div>
              <article className="research-document mx-auto max-w-3xl bg-white p-6 shadow-soft sm:p-10" dir={project.language === 'ar' ? 'rtl' : 'ltr'}>
                <div className="mb-10 border-b-2 border-brand-600 pb-6 text-center">
                  <p className="text-xs font-bold uppercase tracking-widest text-brand-600">{project.university}</p>
                  <h1 className="mt-3 font-display text-2xl font-extrabold text-ink">{project.title}</h1>
                  <p className="mt-2 text-xs text-muted">
                    {project.major} · {t(`levels.${project.level}`)} · {t(`languages.${project.language}`)}
                  </p>
                </div>
                {tree.length === 0 ? (
                  <p className="text-center text-sm text-muted">{t('editor.previewEmpty')}</p>
                ) : (
                  tree.map((chapter) => (
                    <section key={chapter.id} className="doc-chapter">
                      <h2 className="doc-chapter-title">{chapter.title}</h2>
                      {chapter.content ? (
                        <div dangerouslySetInnerHTML={{ __html: safePreviewHtml(chapter.content) }} />
                      ) : (
                        <p className="text-xs italic text-slate-400">{t('editor.emptyDocument')}</p>
                      )}
                      {chapter.children.map((section) => (
                        <div key={section.id} className="mt-6">
                          <h3 className="doc-section-title">{section.title}</h3>
                          {section.content ? (
                            <div dangerouslySetInnerHTML={{ __html: safePreviewHtml(section.content) }} />
                          ) : null}
                        </div>
                      ))}
                    </section>
                  ))
                )}
              </article>
            </div>
          )}
        </Card>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(event) => void handleImage(event.target.files?.[0])}
        aria-label={t('editor.toolbar.image')}
      />

      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title={t('editor.renameTitle')}
        size="sm"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>{t('common.cancel')}</Button>
            <Button onClick={applyRename} disabled={!renameValue.trim()}>{t('editor.apply')}</Button>
          </>
        }
      >
        <Field label={t('editor.renameLabel')} htmlFor="rename-input">
          <Input id="rename-input" value={renameValue} onChange={(event) => setRenameValue(event.target.value)} autoFocus />
        </Field>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('editor.chapterDeleteTitle')}
        body={t('editor.chapterDeleteBody', { title: deleteTarget?.title ?? '' })}
        confirmLabel={t('editor.confirmDelete')}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />

      <Modal
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        title={t('editor.linkTitle')}
        size="sm"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setLinkOpen(false)}>{t('common.cancel')}</Button>
            <Button onClick={applyLink} disabled={!linkValue.trim()}>{t('editor.apply')}</Button>
          </>
        }
      >
        <Field label={t('editor.linkLabel')} htmlFor="link-input" hint={t('editor.linkInvalid')}>
          <Input id="link-input" dir="ltr" value={linkValue} onChange={(event) => setLinkValue(event.target.value)} placeholder={t('editor.linkPlaceholder')} className="text-start" />
        </Field>
      </Modal>

      <Modal
        open={citationOpen}
        onClose={() => setCitationOpen(false)}
        title={t('editor.citationTitle')}
        description={t('editor.citationHint')}
        size="sm"
        closeLabel={t('common.close')}
      >
        {project.references.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">{t('editor.citationEmpty')}</p>
        ) : (
          <div className="space-y-2">
            {project.references.map((reference, index) => (
              <button
                key={reference.id}
                type="button"
                onClick={() => insertCitation(index)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5 text-start transition hover:border-brand-200 hover:bg-brand-25"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-ink">{reference.author} — {reference.title}</span>
                  <span className="block text-[10px] text-muted">{reference.year || t('common.notAvailable')}</span>
                </span>
                <span className="shrink-0 text-[11px] font-bold text-brand-700">{t('editor.insertReference')}</span>
              </button>
            ))}
          </div>
        )}
      </Modal>

      <Modal
        open={footnoteOpen === 'insert'}
        onClose={() => setFootnoteOpen(null)}
        title={t('footnotes.insertTitle')}
        description={t('footnotes.autoNumberHint')}
        size="sm"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFootnoteOpen(null)}>{t('common.cancel')}</Button>
            <Button onClick={insertFootnote} disabled={!footnoteReferenceId}>{t('footnotes.add')}</Button>
          </>
        }
      >
        {project.references.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">{t('footnotes.warningNoRefs')}</p>
        ) : (
          <div className="space-y-4">
            <Field label={t('footnotes.chooseReference')} htmlFor="footnote-reference">
              <Select id="footnote-reference" value={footnoteReferenceId} onChange={(event) => setFootnoteReferenceId(event.target.value)}>
                {project.references.map((reference) => (
                  <option key={reference.id} value={reference.id}>
                    {reference.author} — {reference.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('footnotes.pageNumber')} htmlFor="footnote-page">
              <Input
                id="footnote-page"
                value={footnotePage}
                onChange={(event) => setFootnotePage(event.target.value)}
                placeholder={t('footnotes.pagePlaceholder')}
                maxLength={40}
              />
            </Field>
          </div>
        )}
      </Modal>

      <Modal
        open={footnoteOpen === 'list'}
        onClose={() => setFootnoteOpen(null)}
        title={t('footnotes.listTitle')}
        description={t('footnotes.listBody')}
        size="lg"
        closeLabel={t('common.close')}
      >
        {footnoteEntries.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">{t('footnotes.noFootnotes')}</p>
        ) : (
          <div className="space-y-2">
            {footnoteEntries.map((entry) => {
              const reference = project.references.find((item) => item.id === entry.referenceId);
              return (
                <div key={entry.id} className="rounded-xl border border-line p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Badge variant="brand">{entry.number}</Badge>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-ink">{reference?.title ?? t('footnotes.referenceLabel')}</p>
                        <p className="mt-1 text-[11px] leading-5 text-muted">{entry.text}</p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      className="text-rose-600 hover:bg-rose-50"
                      onClick={() => {
                        updateProject((current) => removeFootnoteFromProject(current, entry.id));
                        toast({ variant: 'success', title: t('footnotes.deleted') });
                      }}
                      aria-label={t('footnotes.delete')}
                      title={t('footnotes.delete')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="mt-2 flex items-center gap-2 border-t border-line pt-2.5">
                    <span className="shrink-0 text-[10px] font-semibold text-muted">{t('footnotes.editPage')}</span>
                    <Input
                      value={project.footnotes.find((note) => note.id === entry.id)?.page ?? ''}
                      onChange={(event) => updateProject((current) => updateFootnotePage(current, entry.id, event.target.value))}
                      placeholder={t('footnotes.pagePlaceholder')}
                      className="h-8 w-24 py-1 text-xs"
                      maxLength={40}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <p className="mt-3 text-[10px] leading-5 text-muted">{t('footnotes.exportHint')}</p>
      </Modal>

      <Modal
        open={footnoteOpen === 'settings'}
        onClose={() => setFootnoteOpen(null)}
        title={t('footnotes.settingsTitle')}
        description={t('footnotes.customNoteHint')}
        size="lg"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFootnoteOpen(null)}>{t('common.cancel')}</Button>
            <Button onClick={saveFootnoteSettings}>{t('footnotes.saveSettings')}</Button>
          </>
        }
      >
        {appliedStandards.citationStyleLabel ? (
          <p className="mb-4 rounded-xl border border-brand-100 bg-brand-50 px-3.5 py-2.5 text-[11px] font-semibold text-brand-900">
            {t('footnotes.stdHint', { style: appliedStandards.citationStyleLabel })}
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('footnotes.style')} htmlFor="footnote-style">
            <Select id="footnote-style" value={settingsDraft.style} onChange={(event) => setSettingsDraft({ ...settingsDraft, style: event.target.value as FootnoteSettings['style'] })}>
              <option value="arabic">{t('footnotes.style.arabic')}</option>
              <option value="french">{t('footnotes.style.french')}</option>
            </Select>
          </Field>
          <Field label={t('footnotes.numberFormat')} htmlFor="footnote-numbers">
            <Select id="footnote-numbers" value={settingsDraft.numberFormat} onChange={(event) => setSettingsDraft({ ...settingsDraft, numberFormat: event.target.value as FootnoteSettings['numberFormat'] })}>
              <option value="western">{t('footnotes.number.western')}</option>
              <option value="arabic-indic">{t('footnotes.number.arabic-indic')}</option>
            </Select>
          </Field>
          <Field label={t('footnotes.repeatRule')} htmlFor="footnote-repeat">
            <Select id="footnote-repeat" value={settingsDraft.repeatRule} onChange={(event) => setSettingsDraft({ ...settingsDraft, repeatRule: event.target.value as FootnoteSettings['repeatRule'] })}>
              <option value="full">{t('footnotes.repeat.full')}</option>
              <option value="short">{t('footnotes.repeat.short')}</option>
              <option value="ibid">{t('footnotes.repeat.ibid')}</option>
            </Select>
          </Field>
          <Field label={t('footnotes.previousRule')} htmlFor="footnote-previous">
            <Select id="footnote-previous" value={settingsDraft.previousRule} onChange={(event) => setSettingsDraft({ ...settingsDraft, previousRule: event.target.value as FootnoteSettings['previousRule'] })}>
              <option value="ibid">{t('footnotes.previous.ibid')}</option>
              <option value="opcit">{t('footnotes.previous.opcit')}</option>
              <option value="short">{t('footnotes.previous.short')}</option>
            </Select>
          </Field>
          <Field label={t('footnotes.startNumber')} htmlFor="footnote-start">
            <Input id="footnote-start" type="number" min={1} max={99} value={settingsDraft.startNumber} onChange={(event) => setSettingsDraft({ ...settingsDraft, startNumber: Number(event.target.value) || 1 })} />
          </Field>
          <Field label={t('footnotes.pageLabel')} htmlFor="footnote-page-label">
            <Input id="footnote-page-label" value={settingsDraft.pageLabel} onChange={(event) => setSettingsDraft({ ...settingsDraft, pageLabel: event.target.value })} />
          </Field>
          <Field label={t('footnotes.editionLabel')} htmlFor="footnote-edition-label">
            <Input id="footnote-edition-label" value={settingsDraft.editionLabel} onChange={(event) => setSettingsDraft({ ...settingsDraft, editionLabel: event.target.value })} />
          </Field>
          <Field label={t('footnotes.sourceLabel')} htmlFor="footnote-source-label">
            <Input id="footnote-source-label" value={settingsDraft.sourceLabel} onChange={(event) => setSettingsDraft({ ...settingsDraft, sourceLabel: event.target.value })} />
          </Field>
        </div>
        <label className="mt-4 flex items-center gap-2 text-xs font-semibold text-ink">
          <input type="checkbox" checked={settingsDraft.includeUrl} onChange={(event) => setSettingsDraft({ ...settingsDraft, includeUrl: event.target.checked })} className="h-4 w-4 accent-brand-600" />
          {t('footnotes.includeUrl')}
        </label>
        <Field label={t('footnotes.customNote')} htmlFor="footnote-custom" className="mt-4" hint={t('footnotes.customNoteHint')}>
          <Textarea id="footnote-custom" value={settingsDraft.customNote} onChange={(event) => setSettingsDraft({ ...settingsDraft, customNote: event.target.value })} className="min-h-20" />
        </Field>
      </Modal>
    </div>
  );
}
