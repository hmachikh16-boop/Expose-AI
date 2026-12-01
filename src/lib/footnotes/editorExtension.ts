import { Node, mergeAttributes } from '@tiptap/core';

export interface FootnoteMarkerOptions {
  startNumber: number;
}

/** An inline atom rendered as <sup data-footnote-id="…">n</sup>. Numbers are recomputed in document order. */
export const FootnoteMarker = Node.create<FootnoteMarkerOptions>({
  name: 'footnoteMarker',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,

  addOptions() {
    return { startNumber: 1 };
  },

  addAttributes() {
    return {
      noteId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-footnote-id'),
        renderHTML: (attributes) => ({ 'data-footnote-id': attributes.noteId }),
      },
      referenceId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-reference-id'),
        renderHTML: (attributes) => ({ 'data-reference-id': attributes.referenceId }),
      },
      number: {
        default: 1,
        parseHTML: (element) => Number(element.textContent?.trim()) || 1,
        renderHTML: (attributes) => ({ 'data-number': attributes.number }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'sup[data-footnote-id]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'sup',
      mergeAttributes(HTMLAttributes, {
        class: 'footnote-ref',
        role: 'note',
        'aria-label': `footnote-${node.attrs.number}`,
      }),
      String(node.attrs.number || 1),
    ];
  },

  addCommands() {
    return {
      insertFootnoteMarker:
        (attrs: { noteId: string; referenceId: string; number: number }) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    };
  },
});

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    footnoteMarker: {
      insertFootnoteMarker: (attrs: {
        noteId: string;
        referenceId: string;
        number: number;
      }) => ReturnType;
    };
  }
}
