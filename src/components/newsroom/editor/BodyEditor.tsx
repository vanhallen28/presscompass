'use client';

import { NodeSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { type Ref, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/ds/Icon';
import type { Doc } from '@/lib/doc/schema';
import { ImagePickerDialog } from '@/components/media/ImagePickerDialog';
import { uploadImage } from '@/components/media/upload';
import { ArticleIdContext, BlockCard } from './BlockCard';
import { BlockDialog, type DialogKind } from './BlockDialog';
import { type BlockId, blockKeys, BlockMenu, filterBlocks } from './BlockMenu';
import styles from './editor.module.css';
import { editorExtensions, SPECIAL_DEFAULTS, type SpecialKind } from './extensions';
import { ImageView, UploadsContext } from './ImageView';
import { MediaLookupContext } from './media-context';

export type BodyEditorHandle = { getJSON: () => unknown; getText: () => string; focus: () => void };

type Tool = { label: string; icon?: IconName; text?: string; active?: boolean; disabled?: boolean; run: () => void };

type Slash = { query: string; from: number; to: number; x: number; y: number; above: boolean };

/** Image files in a drop or paste (other files and text are left to the editor). */
function imageFiles(list: FileList | null | undefined): File[] {
  return Array.from(list ?? []).filter((file) => file.type.startsWith('image/'));
}

let uploadCount = 0;

/** The article body: Tiptap with the PressCompass blocks, a formatting toolbar, the + inserter and the / command. */
export function BodyEditor({
  ref,
  initial,
  articleId,
  editable,
  invalid,
  describedBy,
  onChange,
}: {
  ref: Ref<BodyEditorHandle>;
  initial: Doc;
  articleId: string;
  editable: boolean;
  invalid?: boolean;
  describedBy?: string;
  onChange: (text: string) => void;
}) {
  const extensions = useMemo(() => editorExtensions(BlockCard, ImageView), []);
  const [dialog, setDialog] = useState<{ kind: DialogKind; attrs: Record<string, unknown>; mode: 'insert' | 'edit' } | null>(null);
  const [picking, setPicking] = useState(false);
  const [inserter, setInserter] = useState<{ query: string; active: number } | null>(null);
  const [slashPick, setSlashPick] = useState({ key: '', active: 0 });
  const [dismissed, setDismissed] = useState('');
  const lookup = useContext(MediaLookupContext);
  const [uploads, setUploads] = useState<Map<string, { name: string; share: number }>>(() => new Map());
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  // ProseMirror calls this for every key press in the text; it reads the / menu as last rendered.
  const keys = useRef<(event: KeyboardEvent) => boolean>(() => false);
  const handleKeyDown = useMemo(() => (_view: unknown, event: KeyboardEvent) => keys.current(event), []);
  // Image files dropped or pasted into the text: uploaded to Cloudinary, shown in place while they go.
  const files = useRef<(view: EditorView, list: File[], at: number) => void>(() => {});
  const handleDrop = useMemo(
    () => (view: EditorView, event: DragEvent, _slice: unknown, moved: boolean) => {
      const list = moved ? [] : imageFiles(event.dataTransfer?.files);
      setDragging(false);
      if (!list.length) return false;
      event.preventDefault();
      const point = view.posAtCoords({ left: event.clientX, top: event.clientY });
      const $pos = view.state.doc.resolve(point?.pos ?? view.state.selection.to);
      files.current(view, list, $pos.depth > 0 ? $pos.after(1) : $pos.pos);
      return true;
    },
    [],
  );
  const handlePaste = useMemo(
    () => (view: EditorView, event: ClipboardEvent) => {
      const list = imageFiles(event.clipboardData?.files);
      if (!list.length) return false;
      event.preventDefault();
      const { $to } = view.state.selection;
      files.current(view, list, $to.depth > 0 ? $to.after(1) : $to.pos);
      return true;
    },
    [],
  );
  const editorProps = (invalidNow?: boolean, describedByNow?: string) => ({
    attributes: textboxAttributes(invalidNow, describedByNow),
    handleKeyDown,
    handleDrop,
    handlePaste,
  });

  const editor = useEditor({
    extensions,
    // ProseMirror needs at least one block; a new article is stored with an empty content list.
    content: initial.content.length ? initial : { type: 'doc', content: [{ type: 'paragraph' }] },
    editable,
    immediatelyRender: false,
    editorProps: editorProps(invalid, describedBy),
    onUpdate: ({ editor: current }) => onChange(current.getText()),
  });

  useEffect(() => {
    editor?.setOptions({ editorProps: editorProps(invalid, describedBy) });
    // editorProps only reads the stable handlers and these two values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, invalid, describedBy, handleKeyDown]);

  // Uploads: a placeholder block per file at the drop point, replaced by the image (or removed) when the upload ends.
  useEffect(() => {
    files.current = (view, list, at) => {
      if (!editor || !editable) return;
      const jobs = list.map((file) => ({ file, id: `upload-${(uploadCount += 1)}` }));
      setUploadErrors([]);
      setUploads((current) => {
        const next = new Map(current);
        for (const job of jobs) next.set(job.id, { name: job.file.name, share: 0 });
        return next;
      });
      const placeholders = jobs.map((job) => ({ type: 'image', attrs: { ...SPECIAL_DEFAULTS.image, uploading: job.id } }));
      editor.chain().insertContentAt(Math.min(at, view.state.doc.content.size), placeholders).run();

      const finish = (id: string, attrs: Record<string, unknown> | null) => {
        if (editor.isDestroyed) return;
        editor
          .chain()
          .command(({ tr, state }) => {
            state.doc.descendants((node, pos) => {
              if (node.type.name !== 'image' || node.attrs.uploading !== id) return true;
              if (attrs) tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs, uploading: null });
              else tr.delete(pos, pos + node.nodeSize);
              return false;
            });
            // The upload is not an editing step: undo should not bring the placeholder back.
            tr.setMeta('addToHistory', false);
            return true;
          })
          .run();
        setUploads((current) => {
          const next = new Map(current);
          next.delete(id);
          return next;
        });
      };

      void (async () => {
        for (const job of jobs) {
          try {
            const media = await uploadImage(job.file, (share) =>
              setUploads((current) => new Map(current).set(job.id, { name: job.file.name, share })),
            );
            lookup.remember(media);
            finish(job.id, { mediaId: media.id });
          } catch (problem) {
            finish(job.id, null);
            setUploadErrors((current) => [...current, `${job.file.name}: ${(problem as Error).message}`]);
          }
        }
      })();
    };
  });

  useEffect(() => {
    if (editor && editor.isEditable !== editable) editor.setEditable(editable);
  }, [editor, editable]);

  useImperativeHandle(ref, () => ({
    // ProseMirror keeps attributes in null-prototype objects, which Server Action arguments drop.
    // A JSON round trip turns the document into plain objects.
    getJSON: () => JSON.parse(JSON.stringify(editor?.getJSON() ?? initial)),
    getText: () => editor?.getText() ?? '',
    focus: () => editor?.commands.focus(),
  }));

  // The store's editor stays null until the first transaction, so fall back to the instance itself.
  const state = useEditorState({
    editor,
    selector: ({ editor: fromStore }) => {
      const e = fromStore ?? editor;
      return e
        ? {
            h2: e.isActive('heading', { level: 2 }),
            h3: e.isActive('heading', { level: 3 }),
            bold: e.isActive('bold'),
            italic: e.isActive('italic'),
            link: e.isActive('link'),
            bullet: e.isActive('bulletList'),
            ordered: e.isActive('orderedList'),
            quote: e.isActive('blockquote'),
            table: e.isActive('table'),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
            slash: slashAt(e),
          }
        : null;
    },
  });

  const slash = state?.slash ?? null;
  const slashKey = slash ? `${slash.from}:${slash.query}` : '';
  const slashOpen = Boolean(slash) && editable && dismissed !== slashKey && !dialog && !picking;
  const slashItems = slash ? filterBlocks(slash.query) : [];
  const slashActive = slashPick.key === slashKey ? Math.min(slashPick.active, Math.max(0, slashItems.length - 1)) : 0;

  // Keys while the / menu is open.
  useEffect(() => {
    keys.current = (event: KeyboardEvent) => {
      if (!slashOpen || !slash) return false;
      const handled = blockKeys(event.key, {
        count: slashItems.length,
        active: slashActive,
        setActive: (active) => setSlashPick({ key: slashKey, active }),
        pick: () => pickFromSlash(slashItems[slashActive].id),
        close: () => setDismissed(slashKey),
      });
      if (handled) event.preventDefault();
      return handled;
    };
  });

  if (!editor || !state) return <div className={styles.bodyLoading} aria-hidden="true" />;

  const chain = () => editor.chain().focus();
  const insert = (kind: SpecialKind) => setDialog({ kind, attrs: { ...SPECIAL_DEFAULTS[kind] }, mode: 'insert' });
  // Insert after a selected block instead of replacing it, and leave a paragraph to keep writing in.
  const insertBlock = (type: string, attrs: Record<string, unknown>) => {
    const { selection } = editor.state;
    const content = [{ type, attrs }, { type: 'paragraph' }];
    if (selection instanceof NodeSelection) chain().insertContentAt(selection.to, content).run();
    else chain().insertContent(content).run();
  };

  const runBlock = (id: BlockId) => {
    switch (id) {
      case 'paragraph':
        return chain().setParagraph().run();
      case 'h2':
        return chain().setHeading({ level: 2 }).run();
      case 'h3':
        return chain().setHeading({ level: 3 }).run();
      case 'bullet':
        return chain().toggleBulletList().run();
      case 'ordered':
        return chain().toggleOrderedList().run();
      case 'quote':
        return chain().toggleBlockquote().run();
      case 'divider':
        return chain().setHorizontalRule().run();
      case 'table':
        return chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
      case 'image':
        return setPicking(true);
      default:
        return insert(id);
    }
  };
  function pickFromSlash(id: BlockId) {
    if (!slash) return;
    editor?.chain().focus().deleteRange({ from: slash.from, to: slash.to }).run();
    runBlock(id);
  }
  const inserterItems = inserter ? filterBlocks(inserter.query) : [];
  const pickFromInserter = (id: BlockId) => {
    setInserter(null);
    runBlock(id);
  };

  const groups: Tool[][] = [
    [
      { label: 'H2 heading', text: 'H2', active: state.h2, run: () => chain().toggleHeading({ level: 2 }).run() },
      { label: 'H3 subheading', text: 'H3', active: state.h3, run: () => chain().toggleHeading({ level: 3 }).run() },
    ],
    [
      { label: 'Bold', icon: 'bold', active: state.bold, run: () => chain().toggleBold().run() },
      { label: 'Italic', icon: 'italic', active: state.italic, run: () => chain().toggleItalic().run() },
      {
        label: 'Link',
        icon: 'link',
        active: state.link,
        run: () => setDialog({ kind: 'link', attrs: { href: editor.getAttributes('link').href ?? '' }, mode: state.link ? 'edit' : 'insert' }),
      },
    ],
    [
      { label: 'Bulleted list', icon: 'list', active: state.bullet, run: () => chain().toggleBulletList().run() },
      { label: 'Numbered list', icon: 'list-ordered', active: state.ordered, run: () => chain().toggleOrderedList().run() },
      { label: 'Quote', icon: 'quote', active: state.quote, run: () => chain().toggleBlockquote().run() },
      { label: 'Divider', icon: 'minus', run: () => chain().setHorizontalRule().run() },
      { label: 'Table', icon: 'table', active: state.table, run: () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
    ],
    [
      { label: 'Image', icon: 'image', run: () => setPicking(true) },
      { label: 'Pull quote', text: 'Pull quote', run: () => insert('pullQuote') },
      { label: 'Key figures', text: 'Figures', run: () => insert('keyFigures') },
      { label: 'Chart', icon: 'trend', run: () => insert('chart') },
      { label: "Editor's note", text: 'Note', run: () => insert('editorNote') },
      { label: 'YouTube video', icon: 'video', run: () => insert('youtube') },
      { label: 'Read more card', text: 'Read more', run: () => insert('readMore') },
    ],
    [
      { label: 'Undo', icon: 'undo', disabled: !state.canUndo, run: () => chain().undo().run() },
      { label: 'Redo', icon: 'redo', disabled: !state.canRedo, run: () => chain().redo().run() },
    ],
  ];

  const tableTools: Tool[] = [
    { label: 'Add row', text: 'Add row', run: () => chain().addRowAfter().run() },
    { label: 'Add column', text: 'Add column', run: () => chain().addColumnAfter().run() },
    { label: 'Delete row', text: 'Delete row', run: () => chain().deleteRow().run() },
    { label: 'Delete column', text: 'Delete column', run: () => chain().deleteColumn().run() },
    { label: 'Delete table', text: 'Delete table', run: () => chain().deleteTable().run() },
  ];

  const button = (tool: Tool) => (
    <button
      key={tool.label}
      type="button"
      className={styles.tool}
      aria-label={tool.label}
      title={tool.label}
      aria-pressed={tool.active === undefined ? undefined : tool.active}
      disabled={tool.disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={tool.run}
    >
      {tool.icon ? <Icon name={tool.icon} size={18} /> : tool.text}
    </button>
  );

  return (
    <ArticleIdContext value={articleId}>
      <div
        className={styles.body}
        data-invalid={invalid || undefined}
        data-editor-body=""
        data-dragging={dragging || undefined}
        onDragOver={(event) => {
          if (editable && event.dataTransfer.types.includes('Files')) setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
      >
        {editable && (
          <div className={styles.toolbarWrap}>
            <div className={styles.toolbar} role="toolbar" aria-label="Formatting">
              <div className={styles.toolGroup}>
                <button
                  type="button"
                  className={`${styles.tool} ${styles.addBlock}`}
                  aria-label="Add a block"
                  title="Add a block (or type / in an empty line)"
                  aria-expanded={Boolean(inserter)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setInserter(inserter ? null : { query: '', active: 0 })}
                >
                  <Icon name="plus" size={18} />
                </button>
              </div>
              {groups.map((group, index) => (
                <div key={index} className={styles.toolGroup}>
                  {group.map(button)}
                </div>
              ))}
              {state.table && (
                <div className={`${styles.toolGroup} ${styles.tableTools}`} role="group" aria-label="Table">
                  {tableTools.map(button)}
                </div>
              )}
            </div>
            {inserter && (
              <>
                <div className={styles.menuBackdrop} aria-hidden="true" onMouseDown={() => setInserter(null)} />
                <BlockMenu
                  label="Add a block"
                  items={inserterItems}
                  active={Math.min(inserter.active, Math.max(0, inserterItems.length - 1))}
                  onActive={(active) => setInserter({ ...inserter, active })}
                  onPick={pickFromInserter}
                  style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 8 }}
                  search={{
                    value: inserter.query,
                    onChange: (query) => setInserter({ query, active: 0 }),
                    onKeyDown: (event) => {
                      const handled = blockKeys(event.key, {
                        count: inserterItems.length,
                        active: Math.min(inserter.active, Math.max(0, inserterItems.length - 1)),
                        setActive: (active) => setInserter({ ...inserter, active }),
                        pick: () => pickFromInserter(inserterItems[Math.min(inserter.active, inserterItems.length - 1)].id),
                        close: () => {
                          setInserter(null);
                          editor.commands.focus();
                        },
                      });
                      if (handled) event.preventDefault();
                    },
                  }}
                />
              </>
            )}
          </div>
        )}
        {uploadErrors.length > 0 && (
          <div className={styles.uploadErrors} role="alert">
            <p>
              {uploadErrors.length === 1 ? 'One image could not be uploaded:' : `${uploadErrors.length} images could not be uploaded:`}
            </p>
            <ul>
              {uploadErrors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
            <button type="button" className={styles.linkButton} onClick={() => setUploadErrors([])}>
              Dismiss
            </button>
          </div>
        )}
        <UploadsContext value={uploads}>
          <EditorContent editor={editor} />
        </UploadsContext>
        {dragging && (
          <div className={styles.dropOverlay} aria-hidden="true">
            <Icon name="image" size={22} /> Drop images to upload them here
          </div>
        )}
        {editable && <p className={styles.editorHint}>Drag images into the text, or paste them, to upload and place them in one go.</p>}
        <div className="sr-only" role="status">
          {uploads.size ? `Uploading ${uploads.size === 1 ? 'one image' : `${uploads.size} images`}.` : ''}
        </div>
        {slashOpen && slash && (
          <BlockMenu
            label="Blocks"
            items={slashItems}
            active={slashActive}
            onActive={(active) => setSlashPick({ key: slashKey, active })}
            onPick={pickFromSlash}
            style={{ position: 'absolute', top: slash.y, left: slash.x, transform: slash.above ? 'translateY(-100%)' : undefined }}
          />
        )}
      </div>
      {dialog && (
        <BlockDialog
          kind={dialog.kind}
          mode={dialog.mode}
          initial={dialog.attrs}
          articleId={articleId}
          onClose={() => setDialog(null)}
          onRemove={
            dialog.kind === 'link' && dialog.mode === 'edit'
              ? () => {
                  chain().extendMarkRange('link').unsetLink().run();
                  setDialog(null);
                }
              : undefined
          }
          onSave={(attrs) => {
            if (dialog.kind === 'link') {
              const href = String(attrs.href);
              if (editor.state.selection.empty && !state.link)
                chain()
                  .insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] })
                  .run();
              else chain().extendMarkRange('link').setLink({ href }).run();
            } else {
              insertBlock(dialog.kind, attrs);
            }
            setDialog(null);
          }}
        />
      )}
      {picking && (
        <ImagePickerDialog
          title="Insert an image"
          initial={null}
          caption=""
          submitLabel="Insert"
          onClose={() => setPicking(false)}
          onSave={({ media, caption }) => {
            lookup.remember(media);
            insertBlock('image', { mediaId: media.id, caption });
            setPicking(false);
          }}
        />
      )}
    </ArticleIdContext>
  );
}

/** A / typed at the start of an empty top-level paragraph, with what follows it and where the cursor is. */
function slashAt(e: NonNullable<ReturnType<typeof useEditor>>): Slash | null {
  const { selection } = e.state;
  if (!selection.empty || !e.isEditable) return null;
  const $from = selection.$from;
  if ($from.depth !== 1 || $from.parent.type.name !== 'paragraph') return null;
  const text = $from.parent.textContent;
  if (!text.startsWith('/') || $from.parentOffset !== text.length || text.length > 25 || /\s/.test(text)) return null;
  try {
    // Placed inside the editor box, so the menu stays at the cursor when the page scrolls.
    const coords = e.view.coordsAtPos($from.pos);
    const box = e.view.dom.closest('[data-editor-body]')?.getBoundingClientRect();
    if (!box) return null;
    const x = Math.max(8, Math.min(coords.left - box.left, box.width - 348));
    // Near the bottom of the window the menu opens upwards.
    const above = coords.bottom + 300 > window.innerHeight && coords.top > 320;
    const y = above ? coords.top - box.top - 6 : coords.bottom - box.top + 6;
    return { query: text.slice(1), from: $from.start(), to: $from.pos, x: Math.round(x), y: Math.round(y), above };
  } catch {
    return null;
  }
}

function textboxAttributes(invalid?: boolean, describedBy?: string): Record<string, string> {
  return {
    class: styles.prose,
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-label': 'Article text',
    ...(invalid ? { 'aria-invalid': 'true' } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
  };
}
