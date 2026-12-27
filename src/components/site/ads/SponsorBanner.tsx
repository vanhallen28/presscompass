import { delivery, imageSources } from '@/lib/media/url';
import type { Placement, SiteBanner } from '@/modules/ads/types';
import styles from './ads.module.css';
import { SponsorLink } from './SponsorLink';

// A live sponsor banner in place of an ad slot. Plain HTML (an image from Cloudinary and a link), so it shows
// without the cookie banner and keeps its own size (width and height on the image: no layout shift).

const SIZES: Record<Placement, string> = {
  top: '(min-width: 1240px) 1200px, 100vw',
  footer: '(min-width: 1240px) 1200px, 100vw',
  home_middle: '(min-width: 1240px) 1200px, 100vw',
  list: '(min-width: 900px) 760px, 100vw',
  article_inline_1: '(min-width: 900px) 680px, 100vw',
  article_inline_2: '(min-width: 900px) 680px, 100vw',
  article_end: '(min-width: 900px) 680px, 100vw',
  article_rail: '300px',
};

export function SponsorBanner({ banner, className }: { banner: SiteBanner; className?: string }) {
  const config = delivery();
  const alt = banner.image.alt || `Sponsored: ${banner.name}`;
  const desktop = config.cloudName ? imageSources(config, banner.image, 'original') : null;
  const mobile = config.cloudName && banner.mobileImage ? imageSources(config, banner.mobileImage, 'original') : null;
  return (
    <aside className={[styles.sponsor, className].filter(Boolean).join(' ')} aria-label="Sponsored" data-sponsor-placement={banner.placement}>
      <p className={styles.label} aria-hidden="true">
        Sponsored
      </p>
      <SponsorLink id={banner.id} name={banner.name} placement={banner.placement} href={banner.link} className={styles.sponsorLink}>
        {desktop ? (
          <picture>
            {mobile && <source media="(max-width: 47.99rem)" srcSet={mobile.srcSet} sizes="100vw" width={mobile.width} height={mobile.height} />}
            <img
              src={desktop.src}
              srcSet={desktop.srcSet}
              sizes={SIZES[banner.placement]}
              width={desktop.width}
              height={desktop.height}
              alt={alt}
              loading="lazy"
              decoding="async"
              className={styles.sponsorImage}
            />
          </picture>
        ) : (
          <span className={styles.sponsorText}>{alt}</span>
        )}
      </SponsorLink>
    </aside>
  );
}
