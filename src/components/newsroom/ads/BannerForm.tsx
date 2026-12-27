'use client';

import { useActionState, useId, useState } from 'react';
import { Button, ButtonLink } from '@/components/ds/Button';
import { CloudImage } from '@/components/media/CloudImage';
import { ImagePickerDialog } from '@/components/media/ImagePickerDialog';
import { type BannerFormState, saveBanner } from '@/modules/ads/actions';
import type { BannerValues } from '@/modules/ads/banners';
import { PLACEMENTS, type Placement } from '@/modules/ads/types';
import type { MediaItem } from '@/modules/media/types';
import { CheckboxField, SelectField, TextField } from '../Field';
import forms from '../forms.module.css';
import { SubmitButton } from '../SubmitButton';
import { Notice } from '../ui';
import styles from './panel.module.css';

// Add or change a sponsor banner. Images come from the media library (Cloudinary), chosen or uploaded in the picker.

/** Image shapes that fit each place (twice the shown size, for sharp screens). */
const SIZE_ADVICE: Record<Placement, string> = {
  top: 'About 8 : 1, at least 1456 × 180 px.',
  footer: 'About 8 : 1, at least 1456 × 180 px.',
  home_middle: 'About 4 : 1, at least 1456 × 360 px.',
  list: 'About 4 : 1, at least 1360 × 340 px.',
  article_inline_1: 'About 4 : 1, at least 1360 × 340 px.',
  article_inline_2: 'About 4 : 1, at least 1360 × 340 px.',
  article_end: 'About 4 : 1, at least 1360 × 340 px.',
  article_rail: 'About 1 : 2, at least 600 × 1200 px (wide screens only).',
};

function ImageChoice({
  label,
  name,
  hint,
  optional,
  error,
  image,
  onChange,
}: {
  label: string;
  name: string;
  hint: string;
  optional?: boolean;
  error?: string;
  image: MediaItem | null;
  onChange: (image: MediaItem | null) => void;
}) {
  const [picking, setPicking] = useState(false);
  const uid = useId();
  return (
    <fieldset className={forms.fieldset} aria-describedby={`${uid}-hint`}>
      <legend className={forms.label}>
        {label}
        {optional && <span className={forms.optional}> (optional)</span>}
      </legend>
      <input type="hidden" name={name} value={image?.id ?? ''} />
      {error && (
        <p className={forms.error} role="alert">
          {error}
        </p>
      )}
      {image ? (
        <CloudImage image={image} alt={image.alt} sizes="(min-width: 900px) 560px, 100vw" className={styles.bannerPreview} />
      ) : (
        <span className={styles.bannerEmpty} aria-hidden="true" />
      )}
      <p id={`${uid}-hint`} className={forms.hint}>
        {image
          ? image.alt
            ? `${image.width} × ${image.height} px. Alt text: ${image.alt}`
            : `${image.width} × ${image.height} px. No alt text yet: add it in the picker so screen readers can describe the banner.`
          : hint}
      </p>
      <div className={styles.buttons}>
        <Button size="sm" icon="image" onClick={() => setPicking(true)}>
          {image ? `Change ${label.toLowerCase()}` : `Choose ${label.toLowerCase()}`}
        </Button>
        {image && optional && (
          <Button size="sm" variant="quiet" onClick={() => onChange(null)}>
            Remove
          </Button>
        )}
      </div>
      {picking && (
        <ImagePickerDialog
          title={label}
          initial={image}
          caption={null}
          submitLabel="Use this image"
          onClose={() => setPicking(false)}
          onSave={({ media }) => {
            onChange(media);
            setPicking(false);
          }}
        />
      )}
    </fieldset>
  );
}

export function BannerForm({
  id,
  initial,
  media,
  mobileMedia,
}: {
  id?: string;
  initial: BannerValues;
  media: MediaItem | null;
  mobileMedia: MediaItem | null;
}) {
  const [state, action] = useActionState<BannerFormState, FormData>(saveBanner, { errors: {} });
  const uid = useId();
  const values = { ...initial, ...(state.values as Partial<BannerValues> | undefined) };
  const errors = state.errors;
  const [image, setImage] = useState<MediaItem | null>(media);
  const [mobile, setMobile] = useState<MediaItem | null>(mobileMedia);
  const [placement, setPlacement] = useState<Placement>(values.placement);

  return (
    <form action={action} className={styles.form} noValidate>
      {state.message && <Notice tone="error">{state.message}</Notice>}
      {id && <input type="hidden" name="id" value={id} />}
      <div className={styles.card}>
        <TextField
          id={`${uid}-name`}
          name="name"
          label="Name"
          defaultValue={values.name}
          error={errors.name}
          maxLength={80}
          hint="For you, not readers: the sponsor and the campaign, for example Bank Nusantara, December savings."
        />
        <SelectField
          id={`${uid}-placement`}
          name="placement"
          label="Place on the site"
          defaultValue={values.placement}
          error={errors.placement}
          onChange={(event) => setPlacement(event.target.value as Placement)}
          hint={PLACEMENTS.find((p) => p.key === placement)?.where}
        >
          {PLACEMENTS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <TextField
          id={`${uid}-link`}
          name="link_url"
          label="Link"
          defaultValue={values.linkUrl}
          error={errors.linkUrl}
          placeholder="https://"
          hint="Where the banner goes. It opens in a new tab, marked as sponsored for search engines."
          mono
          inputMode="url"
          autoComplete="off"
        />
      </div>

      <div className={styles.card}>
        <ImageChoice label="Banner image" name="media_id" hint={SIZE_ADVICE[placement]} error={errors.mediaId} image={image} onChange={setImage} />
        <ImageChoice
          label="Image for phones"
          name="mobile_media_id"
          optional
          hint="Shown on screens narrower than 768 px instead of the banner image. About 3 : 1, at least 640 × 200 px."
          error={errors.mobileMediaId}
          image={mobile}
          onChange={setMobile}
        />
      </div>

      <div className={styles.card}>
        <div className={styles.fields}>
          <TextField
            id={`${uid}-starts`}
            name="starts_at"
            type="datetime-local"
            label="Starts"
            optional
            defaultValue={values.startsAt}
            error={errors.startsAt}
            hint="Western Indonesia Time (WIB). Empty: straight away."
          />
          <TextField
            id={`${uid}-ends`}
            name="ends_at"
            type="datetime-local"
            label="Ends"
            optional
            defaultValue={values.endsAt}
            error={errors.endsAt}
            hint="WIB. Empty: until you turn it off."
          />
        </div>
        <CheckboxField
          id={`${uid}-enabled`}
          name="enabled"
          label="Show this banner"
          defaultChecked={values.enabled}
          hint="Banners show only while ads are on (Ads & tracking, Status). Starting and ending reach the site within five minutes."
        />
      </div>

      <div className={forms.actions}>
        <SubmitButton pendingLabel="Saving…">{id ? 'Save banner' : 'Add banner'}</SubmitButton>
        <ButtonLink href="/newsroom/ads#banners" variant="quiet">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
