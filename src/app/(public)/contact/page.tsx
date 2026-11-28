import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ContactPageContent } from '@/features/marketing/components/contact/ContactPageContent';

// Sem applySeo/PageJsonLd: 'contact' ainda não é uma SeoPageKey do contrato da API.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('contactPage');
  const title = t('metaTitle');
  const description = t('subtitle');
  return {
    title,
    description,
    alternates: { canonical: '/contact' },
    openGraph: { type: 'website', url: '/contact', title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default function ContactPage() {
  return <ContactPageContent />;
}
