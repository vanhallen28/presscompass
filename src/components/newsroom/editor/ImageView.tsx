'use client';

import { type ReactNodeViewProps, NodeViewWrapper } from '@tiptap/react';
import { createContext, type FormEvent, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ds/Button';
import { Icon } from '@/components/ds/Icon';
import { CloudImage } from '@/components/media/CloudImage';
import { ImagePickerDialog } from '@/components/media/ImagePickerDialog';
import { focusPosition, IMAGE_LINK, IMAGE_SIZES, IMAGE_SIZES_ATTR, imageAttrs, type ImageEdit, type ImageSize } from '@/lib/doc/image';
import { LIMITS } from '@/lib/doc/schema';
import { creditLine } from '@/lib/media/credit';
import { saveMediaDetails } from '@/modules/media/actions';
import { TextArea, TextField } from '../Field';
import ui from '../ui.module.css';
import styles from './editor.module.css';
import { ImageEditDialog } from './ImageEditDialog';
import { MediaLookupContext } from './media-context';

// An image block in the article editor, shown as readers will see it (crop, turn, size, caption, credit), with a
// toolbar on hover, focus or selection: edit, size, alt text, link, replace, remove. The caption is typed under the
// image. Uploads dropped or pasted into the text show here while they are on their way (UploadsContext).

/** Uploads in progress, by the placeholder's `uploading` id: file name and share sent (0 to 1). */
export const UploadsContext = createContext<Map<string, { name: string; share: number }>>(new Map());

const SIZE_SHORT: Record<ImageSize, string> = { column: 'Column', wide: 'Wide', full: 'Full', left: 'Left', right: 'Right' };

type Panel = 'edit' | 'alt' | 'link' | 'replace' | null;

export function ImageView({ node, updateAttributes, deleteNode, selected, editor }: ReactNodeViewProps) {
  const lookup = useContext(MediaLookupContext);
  const uploads = useContext(UploadsContext);
  const uid = useId();
  const [panel, setPanel] = useState<Panel>(null);
  const caption = useRef<HTMLTextAreaElement>(null);
  const attrs = node.attrs as Record<string, unknown>;
  const mediaId = String(attrs.mediaId ?? '');
  const { size, link, edit } = imageAttrs(attrs);
  const media = mediaId ? lookup.get(mediaId) : undefined;
  const editable = editor.isEditable;
  const uploadId = typeof attrs.uploading === 'string' ? attrs.uploading : '';
  const upload = uploadId ? uploads.get(uploadId) : undefined;
  const text = String(attrs.caption ?? '');

  // The caption box grows with its text.
  useLayoutEffect(() => {
    const box = caption.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight}px`;
  }, [text, size]);

  if (uploadId) {
    return (
      <NodeViewWrapper className={styles.imageBlock} data-uploading="">
        <div className={styles.imageUploading} role="status">
          <Icon name="image" size={20} />
          {upload ? `Uploading ${upload.name}: ${Math.round(upload.share * 100)}%` : 'Uploading…'}
        </div>
      </NodeViewWrapper>
    );
  }

  const set = (next: Record<string, unknown>) => updateAttributes(next);

  return (
    <NodeViewWrapper className={styles.imageBlock} data-selected={selected || undefined} data-size={size}>
      {editable && (
        <div className={styles.imageToolbar} role="toolbar" aria-label="Image" data-drag-handle="">
          <Button size="sm" icon="crop" onClick={() => setPanel('edit')} disabled={!media}>
            Edit image
          </Button>
          <div className={styles.sizeGroup} role="group" aria-label="Size">
            {IMAGE_SIZES.map((item) => (
              <button
                key={item.value}
                type="button"
                className={styles.sizeButton}
                aria-pressed={size === item.value}
                title={`${item.label}: ${item.hint}`}
                onClick={() => set({ size: item.value })}
              >
                {SIZE_SHORT[item.value]}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={() => setPanel('alt')} disabled={!media}>
            Alt text
          </Button>
          <Button size="sm" icon="link" onClick={() => setPanel('link')} aria-pressed={Boolean(link)}>
            Link
          </Button>
          <Button size="sm" icon="image" onClick={() => setPanel('replace')}>
            Replace
          </Button>
          <Button size="sm" variant="quiet" icon="trash" onClick={() => deleteNode()} aria-label="Remove image" title="Remove image" />
        </div>
      )}

      {media ? (
        <figure className={styles.imageFigure} data-size={size} contentEditable={false}>
          <div className={styles.imageFrame}>
            <CloudImage
              image={media}
              alt={media.alt}
              sizes={IMAGE_SIZES_ATTR[size]}
              edit={edit}
              className={styles.imageImg}
              style={size === 'full' ? { objectPosition: focusPosition(edit) } : undefined}
            />
            {size !== 'column' && <span className={styles.imageBadge}>{IMAGE_SIZES.find((item) => item.value === size)?.label}</span>}
            {link && (
              <span className={styles.imageLinkBadge} title={link}>
                <Icon name="link" size={14} /> {link}
              </span>
            )}
            {!media.alt && editable && (
              <button type="button" className={styles.altMissing} onClick={() => setPanel('alt')}>
                <Icon name="alert" size={16} /> No alt text: add it before publishing
              </button>
            )}
          </div>
          <figcaption className={styles.imageCaption}>
            {editable ? (
              <textarea
                ref={caption}
                className={styles.captionInput}
                rows={1}
                value={text}
                maxLength={LIMITS.imageCaption}
                placeholder="Add a caption (optional)"
                aria-label="Caption"
                onChange={(event) => set({ caption: event.target.value.replace(/\n/g, ' ') })}
              />
            ) : (
              text
            )}
            {media.credit && <span className={styles.imageCredit}>{creditLine(media.credit)}</span>}
          </figcaption>
        </figure>
      ) : (
        <div className={styles.imageMissing} contentEditable={false}>
          <Icon name="alert" size={18} /> This image is no longer in the media library. Replace it or remove the block.
        </div>
      )}

      {panel === 'edit' && media && (
        <ImageEditDialog
          media={media}
          initial={edit}
          size={size}
          onClose={() => setPanel(null)}
          onSave={(next: ImageEdit | null) => {
            set({ edit: next });
            setPanel(null);
          }}
        />
      )}
      {panel === 'alt' && media && (
        <SmallDialog
          title="Alt text and credit"
          uid={uid}
          onClose={() => setPanel(null)}
          fields={[
            {
              name: 'alt',
              label: 'Alt text',
              value: media.alt,
              area: true,
              hint: 'What the picture shows, for readers who cannot see it. Saved with the image: it changes wherever the image is used.',
            },
            { name: 'credit', label: 'Credit', value: media.credit, hint: 'Shown as “Photo: …”. Also saved with the image.' },
          ]}
          onSave={async (values) => {
            const result = await saveMediaDetails(media.id, { alt: values.alt, credit: values.credit, caption: media.caption });
            if (!result.ok) return result.errors ? Object.values(result.errors).filter(Boolean).join(' ') : (result.error ?? 'Not saved.');
            lookup.remember(result.media);
            setPanel(null);
            return null;
          }}
        />
      )}
      {panel === 'link' && (
        <SmallDialog
          title="Link"
          uid={uid}
          onClose={() => setPanel(null)}
          onRemove={
            link
              ? () => {
                  set({ link: '' });
                  setPanel(null);
                }
              : undefined
          }
          fields={[
            {
              name: 'link',
              label: 'Where the image goes when clicked',
              value: link,
              hint: 'A full address starting with https://, or an address on this site such as /business.',
            },
          ]}
          onSave={async (values) => {
            const value = values.link.trim();
            if (value && (!IMAGE_LINK.test(value) || value.length > 2000))
              return 'Use a full address starting with https://, or an address on this site such as /business.';
            set({ link: value });
            setPanel(null);
            return null;
          }}
        />
      )}
      {panel === 'replace' && (
        <ImagePickerDialog
          title="Replace the image"
          initial={media ?? null}
          caption={text}
          submitLabel="Use this image"
          onClose={() => setPanel(null)}
          onSave={({ media: picked, caption: nextCaption }) => {
            lookup.remember(picked);
            // A crop belongs to the old picture.
            set({ mediaId: picked.id, caption: nextCaption, edit: picked.id === mediaId ? edit : null });
            setPanel(null);
          }}
        />
      )}
    </NodeViewWrapper>
  );
}

type Field = { name: string; label: string; value: string; hint?: string; area?: boolean };

/** A small form dialog in a portal, so typing in it never reaches the article. `onSave` returns an error or null. */
function SmallDialog({
  title,
  uid,
  fields,
  onSave,
  onRemove,
  onClose,
}: {
  title: string;
  uid: string;
  fields: Field[];
  onSave: (values: Record<string, string>) => Promise<string | null>;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((field) => [field.name, field.value])));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    setSaving(true);
    const problem = await onSave(values);
    setSaving(false);
    setError(problem);
  }

  return createPortal(
    <dialog
      ref={dialog}
      className={`${ui.dialog} ${styles.blockDialog}`}
      aria-labelledby={`${uid}-dialog-title`}
      onCancel={onClose}
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate className={styles.smallForm}>
        <h2 id={`${uid}-dialog-title`} className={ui.dialogTitle}>
          {title}
        </h2>
        {fields.map((field) =>
          field.area ? (
            <TextArea
              key={field.name}
              id={`${uid}-${field.name}`}
              name={field.name}
              label={field.label}
              rows={3}
              value={values[field.name]}
              onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
              hint={field.hint}
            />
          ) : (
            <TextField
              key={field.name}
              id={`${uid}-${field.name}`}
              name={field.name}
              label={field.label}
              value={values[field.name]}
              onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
              hint={field.hint}
            />
          ),
        )}
        {error && (
          <p className={styles.dialogError} role="alert">
            {error}
          </p>
        )}
        <div className={ui.dialogActions}>
          {onRemove && (
            <Button type="button" variant="quiet" onClick={onRemove} className={styles.remove}>
              Remove link
            </Button>
          )}
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
