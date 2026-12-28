import { describe, expect, it } from 'vitest';
import { applyOp, cleanEdit, cropForRatio, cropPixels, editChain, editedSize, focusPosition, imageAttrs, NO_EDIT } from '@/lib/doc/image';
import { sanitizeDoc } from '@/lib/doc/sanitize';
import { editedImageSources } from '@/lib/media/url';

const PHOTO = { publicId: 'presscompass/images/harbour', width: 4000, height: 3000 };
const config = { cloudName: 'demo', deliveryUrl: 'https://res.cloudinary.com' };

describe('image edits', () => {
  it('stores only real edits, inside the image', () => {
    expect(cleanEdit(null)).toBeNull();
    expect(cleanEdit({ rotate: 0, flip: false, crop: { x: 0, y: 0, w: 1, h: 1 }, focus: null })).toBeNull();
    expect(cleanEdit({ rotate: 45, flip: 'yes', crop: { x: 0.9, y: -1, w: 0.5, h: 0.001 }, focus: { x: 2, y: 0.5 } })).toEqual({
      rotate: 0,
      flip: false,
      crop: { x: 0.5, y: 0, w: 0.5, h: 0.05 },
      focus: { x: 1, y: 0.5 },
    });
  });

  it('keeps the crop on the same part of the picture when turning and flipping', () => {
    // The top-left quarter, turned right, becomes the top-right quarter.
    const quarter = { ...NO_EDIT, crop: { x: 0, y: 0, w: 0.5, h: 0.5 }, focus: { x: 0.25, y: 0.25 } };
    const right = applyOp(quarter, 'rotateRight');
    expect(right).toEqual({ rotate: 90, flip: false, crop: { x: 0.5, y: 0, w: 0.5, h: 0.5 }, focus: { x: 0.75, y: 0.25 } });
    expect(applyOp(right, 'rotateLeft')).toEqual(quarter);
    const mirrored = applyOp(quarter, 'flipHorizontal');
    expect(mirrored.crop).toEqual({ x: 0.5, y: 0, w: 0.5, h: 0.5 });
    // A vertical flip is a mirror and a half turn.
    expect(applyOp(NO_EDIT, 'flipVertical')).toMatchObject({ rotate: 180, flip: true });
    // Mirror, then turn right: the same picture as turning left, then mirroring.
    expect(applyOp(applyOp(NO_EDIT, 'flipHorizontal'), 'rotateRight')).toMatchObject({ rotate: 270, flip: true });
    // Four turns come back to the start.
    let edit = mirrored;
    for (let i = 0; i < 4; i += 1) edit = applyOp(edit, 'rotateRight');
    expect(edit.rotate).toBe(0);
    expect(edit.flip).toBe(true);
    expect(edit.crop?.x).toBeCloseTo(0.5);
  });

  it('turns edits into a Cloudinary chain and sizes', () => {
    const edit = { rotate: 90 as const, flip: true, crop: { x: 0.1, y: 0.2, w: 0.5, h: 0.25 }, focus: { x: 0.3, y: 0.7 } };
    // Turned sideways, the 4000 × 3000 photo is 3000 × 4000.
    expect(cropPixels(PHOTO, edit)).toEqual({ x: 300, y: 800, width: 1500, height: 1000 });
    expect(editChain(PHOTO, edit)).toBe('a_90/a_hflip/c_crop,x_300,y_800,w_1500,h_1000');
    expect(editedSize(PHOTO, edit)).toEqual({ width: 1500, height: 1000 });
    expect(editChain(PHOTO, null)).toBe('');
    // The focal point is measured inside the crop: (0.3 − 0.1) ÷ 0.5 and (0.7 − 0.2) ÷ 0.25, kept inside.
    expect(focusPosition(edit)).toBe('40% 100%');
    expect(focusPosition({ ...edit, crop: null })).toBe('30% 70%');
    const sources = editedImageSources(config, PHOTO, edit);
    expect(sources.src).toBe(
      'https://res.cloudinary.com/demo/image/upload/a_90/a_hflip/c_crop,x_300,y_800,w_1500,h_1000/c_limit,w_1280,f_auto,q_auto/presscompass/images/harbour',
    );
    expect(sources.srcSet.split(', ').map((entry) => entry.split(' ')[1])).toEqual(['320w', '640w', '960w', '1280w', '1500w']);
    expect([sources.width, sources.height]).toEqual([1500, 1000]);
    expect(editedImageSources(config, PHOTO, null).src).toBe(
      'https://res.cloudinary.com/demo/image/upload/c_limit,w_1280,f_auto,q_auto/presscompass/images/harbour',
    );
  });

  it('finds the largest crop of a shape', () => {
    expect(cropForRatio({ width: 4000, height: 3000 }, 16 / 9)).toEqual({ x: 0, y: 0.125, w: 1, h: 0.75 });
    expect(cropForRatio({ width: 4000, height: 3000 }, 1, { x: 0.9, y: 0.5 })).toEqual({ x: 0.25, y: 0, w: 0.75, h: 1 });
  });
});

describe('image blocks in saved articles', () => {
  const block = (attrs: Record<string, unknown>) => sanitizeDoc({ type: 'doc', content: [{ type: 'image', attrs }] }).content[0];
  const id = '0f8a3c1e-1234-4abc-9def-0123456789ab';

  it('fills in defaults for articles saved before image editing', () => {
    expect(block({ mediaId: id, caption: 'Harbour at dawn' })).toEqual({
      type: 'image',
      attrs: { mediaId: id, caption: 'Harbour at dawn', size: 'column', link: '', edit: null },
    });
    expect(imageAttrs({})).toEqual({ size: 'column', link: '', edit: null });
  });

  it('keeps size, a safe link and the edit; drops the rest', () => {
    expect(
      block({
        mediaId: id,
        caption: '',
        size: 'wide',
        link: 'https://example.com/report',
        edit: { rotate: 180, flip: false, crop: null, focus: null },
        uploading: 'x',
      }),
    ).toEqual({
      type: 'image',
      attrs: {
        mediaId: id,
        caption: '',
        size: 'wide',
        link: 'https://example.com/report',
        edit: { rotate: 180, flip: false, crop: null, focus: null },
      },
    });
    for (const link of ['javascript:alert(1)', '//evil.example', 'https://localhost', 'mailto:a@b.c'])
      expect((block({ mediaId: id, caption: '', link }) as { attrs: { link: string } }).attrs.link, link).toBe('');
    expect((block({ mediaId: id, caption: '', link: '/business/rice-prices' }) as { attrs: { link: string } }).attrs.link).toBe(
      '/business/rice-prices',
    );
    expect((block({ mediaId: id, caption: '', size: 'giant' }) as { attrs: { size: string } }).attrs.size).toBe('column');
    // An image still uploading (no media id yet) is never saved.
    expect(sanitizeDoc({ type: 'doc', content: [{ type: 'image', attrs: { mediaId: '', uploading: 'u1' } }] }).content).toEqual([]);
  });
});
