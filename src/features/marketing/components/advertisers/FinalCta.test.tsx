import { describe, it, expect, vi } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { render, screen } from '@testing-library/react';
import { FinalCta } from './FinalCta';
import { ADS_SIGNUP_URL } from '../../constants';

describe('advertisers FinalCta', () => {
  it('keeps the signup href and tracking attributes on the CTA link', () => {
    render(<FinalCta />);
    const link = screen.getByRole('link', { name: /cta/ });
    expect(link).toHaveAttribute('href', ADS_SIGNUP_URL);
    expect(link).toHaveAttribute('data-track', 'advertiser_cta_clicked');
    expect(link).toHaveAttribute('data-track-props', '{"placement":"final_cta_signup"}');
  });
});
