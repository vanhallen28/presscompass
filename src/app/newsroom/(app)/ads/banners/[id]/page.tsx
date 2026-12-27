import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BannerForm } from '@/components/newsroom/ads/BannerForm';
import styles from '@/components/newsroom/ads/panel.module.css';
import { ConfirmButton } from '@/components/newsroom/ConfirmButton';
import { PageHeader } from '@/components/newsroom/ui';
import { toWibInput } from '@/lib/time';
import { deleteBanner } from '@/modules/ads/actions';
import { BANNER_STATUS_LABELS, bannerStatus } from '@/modules/ads/banners';
import { getBanner } from '@/modules/ads/queries';
import { requireStaff } from '@/modules/auth/staff';

export const metadata: Metadata = { title: 'Sponsor banner' };

// The Newsroom reads the session on every request, so its pages block on the server (Cache Components).
export const instant = false;

export default async function BannerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const banner = await getBanner(id);
  if (!banner) notFound();
  const status = bannerStatus(banner, new Date());

  return (
    <>
      <PageHeader
        title={banner.name}
        description={`Status: ${BANNER_STATUS_LABELS[status]}.`}
        back={{ href: '/newsroom/ads#banners', label: 'Ads & tracking' }}
      />
      <BannerForm
        id={banner.id}
        initial={{
          name: banner.name,
          placement: banner.placement,
          mediaId: banner.mediaId,
          mobileMediaId: banner.mobileMediaId ?? '',
          linkUrl: banner.linkUrl,
          startsAt: banner.startsAt ? toWibInput(new Date(banner.startsAt)) : '',
          endsAt: banner.endsAt ? toWibInput(new Date(banner.endsAt)) : '',
          enabled: banner.enabled,
        }}
        media={banner.media}
        mobileMedia={banner.mobileMedia}
      />
      <section className={styles.card} aria-label="Delete" style={{ marginTop: 'var(--space-6)' }}>
        <div className={styles.dangerZone}>
          <p className={styles.note}>Deleting removes the banner and its view and click numbers. To pause it, turn off Show this banner instead.</p>
          <form action={deleteBanner}>
            <input type="hidden" name="id" value={banner.id} />
            <ConfirmButton
              icon="trash"
              title="Delete this banner?"
              body="The banner and its numbers are removed. The images stay in the media library. This cannot be undone."
              confirmLabel="Delete banner"
              danger
            >
              Delete banner
            </ConfirmButton>
          </form>
        </div>
      </section>
    </>
  );
}
