import { describe, it, expect, vi } from 'vitest';

const MESSAGES: Record<string, string> = {
  metaTitle: 'Fale conosco',
  subtitle: 'Dúvida sobre ingressos, transmissões ou eventos?',
};

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => MESSAGES[key] ?? key,
}));
vi.mock('@/features/marketing/components/contact/ContactPageContent', () => ({ ContactPageContent: () => null }));

import { generateMetadata } from './page';

describe('/contact metadata', () => {
  it('sets canonical, openGraph and twitter metadata', async () => {
    const meta = await generateMetadata();

    expect(meta.title).toBe(MESSAGES.metaTitle);
    expect(meta.description).toBe(MESSAGES.subtitle);
    expect(meta.alternates?.canonical).toBe('/contact');
    expect(meta.openGraph?.title).toBe(meta.title);
    expect(meta.openGraph?.url).toBe('/contact');
    expect(meta.twitter && 'card' in meta.twitter && meta.twitter.card).toBe('summary_large_image');
  });
});
