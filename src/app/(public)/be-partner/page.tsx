import type { Metadata } from 'next';
import { applySeo, getSeoForPage } from '@/features/seo';
import { PageJsonLd } from '@/features/seo/components/PageJsonLd';
import { getTranslations } from 'next-intl/server';
import { fetchFeatureFlags } from '@/features/feature-flags';
import { PartnerPage } from '@/features/marketing/components/partner/PartnerPage';
import { PosterPage } from '@/shared/components/poster';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('bePartner');
  const title = t('meta.title');
  const description = t('meta.description');
  const base: Metadata = {
    title,
    description,
    alternates: { canonical: '/be-partner' },
    openGraph: { type: 'website', url: '/be-partner', title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
  return applySeo(base, await getSeoForPage('be-partner', '/be-partner'), {});
}

export default async function OrganizersLandingPage() {
  const flags = await fetchFeatureFlags();

  return (
    <PosterPage>
      <PageJsonLd pageKey="be-partner" path="/be-partner" />
      <PartnerPage applicationsOpen={flags.organizer_applications} />
    </PosterPage>
  );
}
