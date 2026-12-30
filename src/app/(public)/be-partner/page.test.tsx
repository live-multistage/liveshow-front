import { describe, it, expect, vi } from 'vitest';

const MESSAGES: Record<string, string> = {
  'meta.title': 'Para organizadores',
  'meta.description': 'Shows, jogos, conferências, cultos, peças, aulas.',
};

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => MESSAGES[key] ?? key,
}));

vi.mock('@/features/marketing/components/partner/PartnerPage', () => ({ PartnerPage: () => null }));

vi.mock('@/features/seo/queries/get-seo.server', () => ({
  getSeoForPage: vi.fn().mockResolvedValue(null),
}));

import { generateMetadata } from './page';

describe('/be-partner metadata', () => {
  it('sets matching openGraph and twitter metadata', async () => {
    const meta = await generateMetadata();

    expect(meta.title).toBe(MESSAGES['meta.title']);
    expect(meta.openGraph?.title).toBe(meta.title);
    expect(meta.openGraph?.url).toBe('/be-partner');
    expect(meta.twitter && 'card' in meta.twitter && meta.twitter.card).toBe('summary_large_image');
  });
});
