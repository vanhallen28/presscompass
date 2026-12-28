// Image blocks in the article body: how an image is shown (size, link) and how it is edited (rotate, flip, crop,
// focal point). Edits never touch the file on Cloudinary: they are stored in the block and turned into a Cloudinary
// transformation chain when the image is delivered. Pure, shared by the editor, the sanitizer and the site.

export type ImageSize = 'column' | 'wide' | 'full' | 'left' | 'right';

export const IMAGE_SIZES: readonly { value: ImageSize; label: string; hint: string }[] = [
  { value: 'column', label: 'Column', hint: 'As wide as the text' },
  { value: 'wide', label: 'Wide', hint: 'Wider than the text on large screens' },
  { value: 'full', label: 'Full width', hint: 'Edge to edge across the screen' },
  { value: 'left', label: 'Left', hint: 'Small, on the left, with text beside it' },
  { value: 'right', label: 'Right', hint: 'Small, on the right, with text beside it' },
];

/** `sizes` for each image size in the article body (article.module.css lays them out). */
export const IMAGE_SIZES_ATTR: Record<ImageSize, string> = {
  column: '(max-width: 720px) 100vw, 680px',
  wide: '(max-width: 720px) 100vw, 1000px',
  full: '100vw',
  left: '(max-width: 720px) 100vw, 320px',
  right: '(max-width: 720px) 100vw, 320px',
};

/** A rectangle or point as shares (0 to 1) of the image as shown after rotating and flipping. */
export type Box = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };

/**
 * Rotation (clockwise) is applied first, then the optional mirror (left to right), then the crop. Every rotation and
 * flip a person makes reduces to this pair (the eight orientations of a rectangle).
 */
export type ImageEdit = { rotate: 0 | 90 | 180 | 270; flip: boolean; crop: Box | null; focus: Point | null };

export const NO_EDIT: ImageEdit = { rotate: 0, flip: false, crop: null, focus: null };

export type ImageAttrs = { mediaId: string; caption: string; size: ImageSize; link: string; edit: ImageEdit | null };

/** Smallest crop side, as a share of the image. */
export const MIN_CROP = 0.05;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number) => Math.round(value * 10000) / 10000;
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

export const isImageSize = (value: unknown): value is ImageSize => IMAGE_SIZES.some((size) => size.value === value);

/** An image link: https or http to another site, or an address on this one. */
export const IMAGE_LINK = /^(https?:\/\/[^\s/]+\.\S+|\/(?!\/)\S*)$/i;

function cleanBox(value: unknown): Box | null {
  if (typeof value !== 'object' || value === null) return null;
  const { x, y, w, h } = value as Record<string, unknown>;
  if (![x, y, w, h].every(isNumber)) return null;
  const width = clamp(w as number, MIN_CROP, 1);
  const height = clamp(h as number, MIN_CROP, 1);
  const box = { x: round(clamp(x as number, 0, 1 - width)), y: round(clamp(y as number, 0, 1 - height)), w: round(width), h: round(height) };
  // A crop that keeps the whole image is no crop.
  return box.w > 0.9995 && box.h > 0.9995 ? null : box;
}

function cleanPoint(value: unknown): Point | null {
  if (typeof value !== 'object' || value === null) return null;
  const { x, y } = value as Record<string, unknown>;
  return isNumber(x) && isNumber(y) ? { x: round(clamp(x, 0, 1)), y: round(clamp(y, 0, 1)) } : null;
}

/** The stored form of an edit, or null when it changes nothing. */
export function cleanEdit(value: unknown): ImageEdit | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  const rotate = [0, 90, 180, 270].includes(raw.rotate as number) ? (raw.rotate as ImageEdit['rotate']) : 0;
  const edit: ImageEdit = { rotate, flip: raw.flip === true, crop: cleanBox(raw.crop), focus: cleanPoint(raw.focus) };
  return edit.rotate === 0 && !edit.flip && !edit.crop && !edit.focus ? null : edit;
}

/** Image block attributes with defaults for anything missing (older articles stored only mediaId and caption). */
export function imageAttrs(value: Record<string, unknown>): Omit<ImageAttrs, 'mediaId' | 'caption'> {
  const link = typeof value.link === 'string' ? value.link.trim() : '';
  return {
    size: isImageSize(value.size) ? value.size : 'column',
    link: link.length <= 2000 && IMAGE_LINK.test(link) ? link : '',
    edit: cleanEdit(value.edit),
  };
}

// ---------------------------------------------------------------- editing operations (as the person sees them)

type Op = 'rotateRight' | 'rotateLeft' | 'flipHorizontal' | 'flipVertical';

/** Where a point of the shown image goes after an operation. */
function movePoint(op: Op, { x, y }: Point): Point {
  switch (op) {
    case 'rotateRight':
      return { x: 1 - y, y: x };
    case 'rotateLeft':
      return { x: y, y: 1 - x };
    case 'flipHorizontal':
      return { x: 1 - x, y };
    case 'flipVertical':
      return { x, y: 1 - y };
  }
}

function moveBox(op: Op, box: Box): Box {
  const a = movePoint(op, { x: box.x, y: box.y });
  const b = movePoint(op, { x: box.x + box.w, y: box.y + box.h });
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

const turn = (angle: number) => (((angle % 360) + 360) % 360) as ImageEdit['rotate'];

/**
 * Applies a rotation or flip to what the person sees, keeping the crop and focal point on the same part of the
 * picture. With R = rotation and H = mirror: R(a)·H = H·R(−a), and a vertical flip is H·R(180).
 */
export function applyOp(edit: ImageEdit, op: Op): ImageEdit {
  let { rotate, flip } = edit;
  if (op === 'rotateRight') rotate = turn(flip ? rotate - 90 : rotate + 90);
  if (op === 'rotateLeft') rotate = turn(flip ? rotate + 90 : rotate - 90);
  if (op === 'flipHorizontal') flip = !flip;
  if (op === 'flipVertical') {
    flip = !flip;
    rotate = turn(rotate + 180);
  }
  return {
    rotate,
    flip,
    crop: edit.crop ? moveBox(op, edit.crop) : null,
    focus: edit.focus ? movePoint(op, edit.focus) : null,
  };
}

// ---------------------------------------------------------------- delivery

/** Width and height after rotating (before cropping). */
export function turnedSize(image: { width: number; height: number }, edit: ImageEdit | null) {
  const sideways = edit?.rotate === 90 || edit?.rotate === 270;
  return sideways ? { width: image.height, height: image.width } : { width: image.width, height: image.height };
}

/** The crop in pixels of the turned image, kept inside it. */
export function cropPixels(image: { width: number; height: number }, edit: ImageEdit | null) {
  const turned = turnedSize(image, edit);
  if (!edit?.crop) return { x: 0, y: 0, ...turned };
  const width = Math.max(1, Math.round(edit.crop.w * turned.width));
  const height = Math.max(1, Math.round(edit.crop.h * turned.height));
  const x = Math.min(Math.round(edit.crop.x * turned.width), turned.width - width);
  const y = Math.min(Math.round(edit.crop.y * turned.height), turned.height - height);
  return { x, y, width, height };
}

/** Width and height of the image as delivered (after rotating and cropping). */
export function editedSize(image: { width: number; height: number }, edit: ImageEdit | null) {
  const { width, height } = cropPixels(image, edit);
  return { width, height };
}

/** Cloudinary transformation components that come before sizing, joined with slashes ('' for no edit). */
export function editChain(image: { width: number; height: number }, edit: ImageEdit | null): string {
  if (!edit) return '';
  const parts: string[] = [];
  if (edit.rotate) parts.push(`a_${edit.rotate}`);
  if (edit.flip) parts.push('a_hflip');
  if (edit.crop) {
    const { x, y, width, height } = cropPixels(image, edit);
    parts.push(`c_crop,x_${x},y_${y},w_${width},h_${height}`);
  }
  return parts.join('/');
}

/**
 * CSS object-position for the focal point, where the image has to be cut to fit (full width on a short screen). The
 * point is stored on the whole turned image; the delivered image is the crop, so it is measured inside the crop.
 */
export function focusPosition(edit: ImageEdit | null): string | undefined {
  if (!edit?.focus) return undefined;
  const crop = edit.crop ?? { x: 0, y: 0, w: 1, h: 1 };
  const x = clamp((edit.focus.x - crop.x) / crop.w, 0, 1);
  const y = clamp((edit.focus.y - crop.y) / crop.h, 0, 1);
  return `${Math.round(x * 100)}% ${Math.round(y * 100)}%`;
}

/** Aspect ratios offered by the crop tool: width ÷ height, or null for a free crop or the image's own shape. */
export const CROP_RATIOS: readonly { label: string; value: number | 'original' | null }[] = [
  { label: 'Free', value: null },
  { label: 'Original', value: 'original' },
  { label: '16:9', value: 16 / 9 },
  { label: '4:3', value: 4 / 3 },
  { label: '3:2', value: 3 / 2 },
  { label: '1:1', value: 1 },
  { label: '4:5', value: 4 / 5 },
];

/**
 * The largest crop of a given shape (width ÷ height in pixels) centred on a point, inside an image of the given turned
 * size. Used when a ratio is chosen.
 */
export function cropForRatio(turned: { width: number; height: number }, ratio: number, centre: Point = { x: 0.5, y: 0.5 }): Box {
  const imageRatio = turned.width / turned.height;
  const w = ratio >= imageRatio ? 1 : ratio / imageRatio;
  const h = ratio >= imageRatio ? imageRatio / ratio : 1;
  return { x: clamp(centre.x - w / 2, 0, 1 - w), y: clamp(centre.y - h / 2, 0, 1 - h), w, h };
}

// ---------------------------------------------------------------- the crop tool

export type CropHandle = 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

/** Moves or resizes a crop by a distance (shares of the image); keeps a pixel ratio (width ÷ height) when one is set. */
export function dragCrop(
  start: Box,
  handle: CropHandle,
  dx: number,
  dy: number,
  ratio: number | null,
  turned: { width: number; height: number },
): Box {
  if (handle === 'move') return { ...start, x: clamp(start.x + dx, 0, 1 - start.w), y: clamp(start.y + dy, 0, 1 - start.h) };
  let left = start.x;
  let top = start.y;
  let right = start.x + start.w;
  let bottom = start.y + start.h;
  if (handle.includes('w')) left = clamp(left + dx, 0, right - MIN_CROP);
  if (handle.includes('e')) right = clamp(right + dx, left + MIN_CROP, 1);
  if (handle.includes('n')) top = clamp(top + dy, 0, bottom - MIN_CROP);
  if (handle.includes('s')) bottom = clamp(bottom + dy, top + MIN_CROP, 1);
  if (ratio) {
    // Share-space ratio: (w × width) ÷ (h × height) = ratio.
    const shareRatio = (ratio * turned.height) / turned.width;
    let w = right - left;
    let h = w / shareRatio;
    const maxH = handle.includes('n') ? bottom : 1 - top;
    if (h > maxH) {
      h = maxH;
      w = h * shareRatio;
    }
    const maxW = handle.includes('w') ? right : 1 - left;
    if (w > maxW) {
      w = maxW;
      h = w / shareRatio;
    }
    if (handle.includes('w')) left = right - w;
    else right = left + w;
    if (handle.includes('n')) top = bottom - h;
    else bottom = top + h;
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}
