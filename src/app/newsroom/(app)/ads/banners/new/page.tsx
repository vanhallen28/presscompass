import type { Metadata } from 'next';
import { BannerForm } from '@/components/newsroom/ads/BannerForm';
import { PageHeader } from '@/components/newsroom/ui';
import { requireStaff } from '@/modules/auth/staff';

export const metadata: Metadata = { title: 'New sponsor banner' };

// The Newsroom reads the session on every request, so its pages block on the server (Cache Components).
export const instant = false;

export default async function NewBannerPage() {
  await requireStaff();
  return (
    <>
      <PageHeader title="New sponsor banner" back={{ href: '/newsroom/ads#banners', label: 'Ads & tracking' }} />
      <BannerForm
        initial={{ name: '', placement: 'top', mediaId: '', mobileMediaId: '', linkUrl: '', startsAt: '', endsAt: '', enabled: true }}
        media={null}
        mobileMedia={null}
      />
    </>
  );
}
