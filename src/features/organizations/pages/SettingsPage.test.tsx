import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/dashboard/organizations/org-1/settings',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/features/account', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('../components/OrganizationHeader', () => ({ OrganizationHeader: () => null }));
vi.mock('../components/OrganizationForm', () => ({ OrganizationForm: () => <form aria-label="general" /> }));
vi.mock('../components/StripeConnectSection', () => ({ StripeConnectSection: () => null }));
vi.mock('../components/LedgerBalanceSection', () => ({ LedgerBalanceSection: () => null }));
vi.mock('../hooks/use-update-organization', () => ({
  useUpdateOrganization: () => ({ mutate: vi.fn(), isPending: false, error: null }),
}));
vi.mock('../hooks/use-organizations', () => ({
  useOrganization: () => ({
    data: { id: 'org-1', name: 'Org', slug: 'org', description: null, ownerId: 'owner-1', logoUrl: null, bannerUrl: null },
    isLoading: false,
    isError: false,
  }),
}));

import { SettingsPage } from './SettingsPage';

// Owner decision (QA 2026-12-05, option a): until the API has an org settings
// contract, only the sections that actually save are shown.
describe('SettingsPage', () => {
  it('keeps the general form and payouts', () => {
    render(<SettingsPage organizationId="org-1" />);

    expect(screen.getByText('sectionGeneral')).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'general' })).toBeInTheDocument();
    expect(screen.getByText('sectionPayouts')).toBeInTheDocument();
  });

  it('hides the logo/banner, contact and identity sections that saved nothing', () => {
    render(<SettingsPage organizationId="org-1" />);

    expect(screen.queryByText('sectionVisual')).not.toBeInTheDocument();
    expect(screen.queryByText('sectionContact')).not.toBeInTheDocument();
    expect(screen.queryByText('sectionIdentity')).not.toBeInTheDocument();
  });
});
