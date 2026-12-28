'use client';

import { type KeyboardEvent, type PointerEvent, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ds/Button';
import { Icon, type IconName } from '@/components/ds/Icon';
import {
  applyOp,
  type Box,
  cleanEdit,
  CROP_RATIOS,
  cropForRatio,
  type CropHandle as Handle,
  dragCrop as dragBox,
  editedSize,
  type ImageEdit,
  type ImageSize,
  NO_EDIT,
  type Point,
  turnedSize,
} from '@/lib/doc/image';
import { cloudinaryUrl, delivery } from '@/lib/media/url';
import type { MediaItem } from '@/modules/media/types';
import ui from '../ui.module.css';
import styles from './editor.module.css';

// Edits an image block without changing the file: rotate, flip, crop (free or to a shape) and the focal point. The
// preview turns the original with CSS; the article gets the same result from Cloudinary (src/lib/doc/image.ts).

type Drag = { handle: Handle; start: Point; box: Box; rect: DOMRect };

const HANDLES: Exclude<Handle, 'move'>[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const FULL: Box = { x: 0, y: 0, w: 1, h: 1 };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function ImageEditDialog({
  media,
  initial,
  size,
  onSave,
  onClose,
}: {
  media: MediaItem;
  initial: ImageEdit | null;
  size: ImageSize;
  onSave: (edit: ImageEdit | null) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const uid = useId();
  const [edit, setEdit] = useState<ImageEdit>(initial ?? NO_EDIT);
  const [ratio, setRatio] = useState<string>('Free');
  const [mode, setMode] = useState<'crop' | 'focus'>('crop');
  const [drag, setDrag] = useState<Drag | null>(null);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  const turned = turnedSize(media, edit);
  const crop = edit.crop ?? FULL;
  const result = editedSize(media, cleanEdit(edit));
  const ratioValue = CROP_RATIOS.find((item) => item.label === ratio)?.value ?? null;
  const locked = typeof ratioValue === 'number' ? ratioValue : ratioValue === 'original' ? media.width / media.height : null;
  const sideways = edit.rotate === 90 || edit.rotate === 270;
  const config = delivery();
  const preview = config.cloudName ? cloudinaryUrl(config, { publicId: media.publicId, preset: 'original', width: 1280 }) : '';

  const setCrop = (box: Box) => setEdit((current) => ({ ...current, crop: box }));
  const op = (name: Parameters<typeof applyOp>[1]) => {
    setEdit((current) => applyOp(current, name));
    // A shape such as 16:9 turns into 9:16 with the picture: start again from a free crop.
    if (name.startsWith('rotate')) setRatio('Free');
  };

  function chooseRatio(label: string) {
    setRatio(label);
    const value = CROP_RATIOS.find((item) => item.label === label)?.value ?? null;
    if (value === null) return;
    if (value === 'original') {
      setEdit((current) => ({ ...current, crop: null }));
      return;
    }
    const centre = { x: crop.x + crop.w / 2, y: crop.y + crop.h / 2 };
    setCrop(cropForRatio(turned, value, centre));
  }

  const share = (event: PointerEvent, rect: DOMRect): Point => ({
    x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
    y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
  });

  function startDrag(event: PointerEvent<HTMLElement>, handle: Handle) {
    if (mode !== 'crop' || !stage.current) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = stage.current.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ handle, start: share(event, rect), box: crop, rect });
  }

  function moveDrag(event: PointerEvent) {
    if (!drag) return;
    const point = share(event, drag.rect);
    setCrop(dragBox(drag.box, drag.handle, point.x - drag.start.x, point.y - drag.start.y, locked, turned));
  }

  function stageDown(event: PointerEvent<HTMLDivElement>) {
    if (mode !== 'focus' || !stage.current) return;
    const point = share(event, stage.current.getBoundingClientRect());
    setEdit((current) => ({ ...current, focus: point }));
  }

  function boxKeys(event: KeyboardEvent) {
    const step = 0.01;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!delta) return;
    event.preventDefault();
    if (mode === 'focus') {
      const focus = edit.focus ?? { x: crop.x + crop.w / 2, y: crop.y + crop.h / 2 };
      setEdit((current) => ({ ...current, focus: { x: clamp(focus.x + delta[0], 0, 1), y: clamp(focus.y + delta[1], 0, 1) } }));
    } else if (event.shiftKey) setCrop(dragBox(crop, 'se', delta[0], delta[1], locked, turned));
    else setCrop(dragBox(crop, 'move', delta[0], delta[1], null, turned));
  }

  const tool = (label: string, icon: IconName, run: () => void) => (
    <Button key={label} type="button" size="sm" icon={icon} onClick={run}>
      {label}
    </Button>
  );

  const focus = edit.focus;
  const small = (size === 'wide' || size === 'full') && result.width < 1200;

  return createPortal(
    <dialog ref={dialog} className={`${ui.dialog} ${styles.editDialog}`} aria-labelledby={`${uid}-heading`} onCancel={onClose} onClose={onClose}>
      <form
        className={styles.editForm}
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onSave(cleanEdit(edit));
        }}
      >
        <h2 id={`${uid}-heading`} className={ui.dialogTitle}>
          Edit image
        </h2>
        <p className={styles.editHint}>The file in the media library stays as it is: these changes apply to this article only.</p>

        <div className={styles.editTools} role="group" aria-label="Turn and flip">
          {tool('Rotate left', 'rotate-left', () => op('rotateLeft'))}
          {tool('Rotate right', 'rotate-right', () => op('rotateRight'))}
          {tool('Flip horizontally', 'flip-h', () => op('flipHorizontal'))}
          {tool('Flip vertically', 'flip-v', () => op('flipVertical'))}
        </div>

        <div className={styles.editTools} role="radiogroup" aria-label="Crop shape">
          {CROP_RATIOS.map((item) => (
            <button
              key={item.label}
              type="button"
              role="radio"
              aria-checked={ratio === item.label}
              className={styles.ratio}
              onClick={() => chooseRatio(item.label)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className={styles.stageWrap}>
          <div
            ref={stage}
            className={styles.stage}
            data-mode={mode}
            style={{ aspectRatio: `${turned.width} / ${turned.height}`, width: `min(100%, calc(56vh * ${turned.width / turned.height}))` }}
            onPointerDown={stageDown}
            onPointerMove={moveDrag}
            onPointerUp={() => setDrag(null)}
            onPointerCancel={() => setDrag(null)}
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- a working preview of the original, turned with CSS.
              <img
                src={preview}
                alt=""
                draggable={false}
                className={styles.stageImage}
                style={{
                  width: sideways ? `${(turned.height / turned.width) * 100}%` : '100%',
                  height: sideways ? `${(turned.width / turned.height) * 100}%` : '100%',
                  transform: `translate(-50%, -50%) scaleX(${edit.flip ? -1 : 1}) rotate(${edit.rotate}deg)`,
                }}
              />
            ) : (
              <span className={styles.stageMissing}>Cloudinary is not connected, so there is no preview.</span>
            )}
            <div
              className={styles.cropBox}
              style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }}
              tabIndex={0}
              role="group"
              aria-roledescription="crop area"
              aria-label={
                mode === 'crop'
                  ? `Crop area, ${Math.round(crop.w * 100)} by ${Math.round(crop.h * 100)} per cent. Arrow keys move it, Shift and arrow keys resize it.`
                  : 'Focal point. Arrow keys move it.'
              }
              onKeyDown={boxKeys}
              onPointerDown={(event) => startDrag(event, 'move')}
            >
              {mode === 'crop' &&
                HANDLES.filter((handle) => !locked || handle.length === 2).map((handle) => (
                  <span key={handle} className={styles.handle} data-handle={handle} onPointerDown={(event) => startDrag(event, handle)} />
                ))}
            </div>
            {focus && (
              <span className={styles.focusMark} style={{ left: `${focus.x * 100}%`, top: `${focus.y * 100}%` }} aria-hidden="true">
                <Icon name="focus" size={22} />
              </span>
            )}
          </div>
        </div>

        <div className={styles.editTools} role="group" aria-label="Focal point">
          <Button type="button" size="sm" icon="focus" aria-pressed={mode === 'focus'} onClick={() => setMode(mode === 'focus' ? 'crop' : 'focus')}>
            {mode === 'focus' ? 'Done with the focal point' : 'Set the focal point'}
          </Button>
          {focus && (
            <Button type="button" size="sm" variant="quiet" onClick={() => setEdit((current) => ({ ...current, focus: null }))}>
              Clear the focal point
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="quiet"
            onClick={() => {
              setEdit(NO_EDIT);
              setRatio('Free');
            }}
          >
            Reset all changes
          </Button>
        </div>
        <p className={styles.editHint}>
          {mode === 'focus'
            ? 'Click the most important point of the picture. A full-width image that is too tall for the screen is cut around it.'
            : 'Drag the frame to crop, or its corners and sides to resize it.'}
        </p>
        <p className={styles.editResult} role="status">
          Result: {result.width} × {result.height} px
          {small && ' · Below 1,200 px wide, a wide or full-width image may look soft on large screens.'}
        </p>

        <div className={ui.dialogActions}>
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Apply
          </Button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
