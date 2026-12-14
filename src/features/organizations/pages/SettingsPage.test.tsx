import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const { imagesSection, members } = vi.hoisted(() => ({
  imagesSection: vi.fn(),
  members: { current: [] as Array<{ userId: string; role: string }> },
}));

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/dashboard/organizations/org-1/settings',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/features/account', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('../components/OrganizationHeader', () => ({ OrganizationHeader: () => null }));
vi.mock('../components/OrganizationForm', () => ({ OrganizationForm: () => <form aria-label="general" /> }));
vi.mock('../components/AsaasAccountSection', () => ({
  AsaasAccountSection: ({ orgId }: { orgId: string }) => <div aria-label={`asaas-${orgId}`} />,
}));
vi.mock('../components/StripeConnectSection', () => ({
  StripeConnectSection: () => <div aria-label="stripe" />,
}));
vi.mock('../components/LedgerBalanceSection', () => ({ LedgerBalanceSection: () => <div aria-label="saldo" /> }));
vi.mock('../components/OrganizationTaxDocumentCard', () => ({
  OrganizationTaxDocumentCard: () => <div aria-label="documento" />,
}));
vi.mock('../components/PixPayoutDestinationCard', () => ({
  PixPayoutDestinationCard: () => <div aria-label="chave" />,
}));
vi.mock('../components/PayoutHistoryList', () => ({ PayoutHistoryList: () => <div aria-label="saques" /> }));
vi.mock('../components/OrganizationImagesSection', () => ({
  OrganizationImagesSection: (props: { canManage: boolean }) => {
    imagesSection(props);
    return <div aria-label="images" />;
  },
}));
vi.mock('../hooks/use-organization-members', () => ({
  useOrganizationMembers: () => ({ data: members.current }),
}));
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

// Owner decision (QA 2026-12-05, option a): only sections that actually save are
// shown. The visual identity section saves now (logo/banner upload), so it is back;
// contact and identity still have no save contract and stay hidden.
describe('SettingsPage', () => {
  it('keeps the general form and payouts', () => {
    members.current = [{ userId: 'owner-1', role: 'OWNER' }];
    render(<SettingsPage organizationId="org-1" />);

    expect(screen.getByText('sectionGeneral')).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'general' })).toBeInTheDocument();
    expect(screen.getByText('sectionPayouts')).toBeInTheDocument();
  });

  it('puts the Asaas account onboarding in the payouts section', () => {
    members.current = [{ userId: 'owner-1', role: 'OWNER' }];
    render(<SettingsPage organizationId="org-1" />);

    expect(screen.getByLabelText('asaas-org-1')).toBeInTheDocument();
  });

  it('shows the visual identity section with the image uploader', () => {
    members.current = [{ userId: 'owner-1', role: 'OWNER' }];
    render(<SettingsPage organizationId="org-1" />);

    expect(screen.getByText('sectionVisual')).toBeInTheDocument();
    expect(screen.getByLabelText('images')).toBeInTheDocument();
  });

  it('lets an owner or admin manage images', () => {
    members.current = [{ userId: 'owner-1', role: 'ADMIN' }];
    render(<SettingsPage organizationId="org-1" />);

    expect(imagesSection).toHaveBeenLastCalledWith(expect.objectContaining({ canManage: true }));
  });

  it('shows the images read-only to a member who is not OWNER or ADMIN', () => {
    members.current = [{ userId: 'owner-1', role: 'VIEWER' }];
    render(<SettingsPage organizationId="org-1" />);

    expect(screen.getByLabelText('images')).toBeInTheDocument();
    expect(imagesSection).toHaveBeenLastCalledWith(expect.objectContaining({ canManage: false }));
  });

  it('still hides the contact and identity sections that saved nothing', () => {
    members.current = [{ userId: 'owner-1', role: 'OWNER' }];
    render(<SettingsPage organizationId="org-1" />);

    expect(screen.queryByText('sectionContact')).not.toBeInTheDocument();
    expect(screen.queryByText('sectionIdentity')).not.toBeInTheDocument();
  });

  it('renders the receipts as sibling cards in order: balance, document, Pix key, withdrawals, Stripe, advanced option', () => {
    members.current = [{ userId: 'owner-1', role: 'OWNER' }];
    render(<SettingsPage organizationId="org-1" />);

    const order = ['saldo', 'documento', 'chave', 'saques', 'stripe', 'asaas-org-1'];
    const receipts = screen.getByTestId('receipts');
    expect(receipts.children).toHaveLength(order.length);
    order.forEach((label, index) => {
      expect(receipts.children[index]).toContainElement(screen.getByLabelText(label));
    });
  });

  it('titles the balance and Stripe cards so they are not loose blocks', () => {
    members.current = [{ userId: 'owner-1', role: 'OWNER' }];
    render(<SettingsPage organizationId="org-1" />);

    expect(screen.getByText('balanceCardTitle')).toBeInTheDocument();
    expect(screen.getByText('stripeCardTitle')).toBeInTheDocument();
  });

  it('collapses the advanced Asaas option by default and keeps the Asaas account inside it', () => {
    members.current = [{ userId: 'owner-1', role: 'OWNER' }];
    render(<SettingsPage organizationId="org-1" />);

    const details = screen.getByText('payoutAdvancedOption').closest('details');
    expect(details).not.toHaveAttribute('open');
    expect(details).toContainElement(screen.getByLabelText('asaas-org-1'));
    expect(screen.getByText('payoutAdvancedOptionDescription')).toBeInTheDocument();
  });
});
