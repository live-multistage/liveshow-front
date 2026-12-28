import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { AdminPayoutQueueItem, CustodyExposureView } from '@live-show/api-contracts';
import { PlatformPayoutsPage } from './PlatformPayoutsPage';
import { usePayoutQueueQuery } from '../queries/get-payout-queue';
import { useCustodyExposureQuery } from '../queries/get-custody-exposure';
import {
  useApproveCustodyPayout,
  useRejectCustodyPayout,
  useRegisterPayoutResolution,
  useConfirmPayoutResolution,
} from '../mutations/custody-payout.mutations';

vi.mock('next-intl', () => ({ useLocale: () => 'pt-BR', useTranslations: () => (key: string) => key }));
vi.mock('@/features/account', () => ({ useAuth: () => ({ user: { id: 'admin-1' } }) }));
vi.mock('@/features/dashboard/components/OrgBalancesCard', () => ({
  OrgBalancesCard: () => <div>orgBalancesCard</div>,
}));
vi.mock('../queries/get-payout-queue', () => ({ usePayoutQueueQuery: vi.fn() }));
vi.mock('../queries/get-custody-exposure', () => ({ useCustodyExposureQuery: vi.fn() }));
vi.mock('../mutations/custody-payout.mutations', () => ({
  useApproveCustodyPayout: vi.fn(),
  useRejectCustodyPayout: vi.fn(),
  useRegisterPayoutResolution: vi.fn(),
  useConfirmPayoutResolution: vi.fn(),
}));

const approvalItem: AdminPayoutQueueItem = {
  payout: {
    id: 'p1',
    rail: 'ASAAS_PIX',
    funding: 'ASAAS',
    status: 'RESERVED',
    amount: 640,
    currency: 'BRL',
    destinationMasked: '12.***.***/0001-**',
    createdAt: new Date(2026, 11, 12, 14, 30).toISOString(),
    updatedAt: new Date(2026, 11, 12, 14, 30).toISOString(),
    failureReason: null,
    balanceRestored: false,
  },
  organizationId: 'o1',
  organizationName: 'Rock Fest Produções',
  taxDocumentMasked: '12.345.678/0001-95',
  holderNameFromAsaas: 'ROCK FEST PRODUCOES LTDA',
  lastAsaasStatus: null,
  ageMinutes: 30,
  pendingResolution: null,
};

const exposure: CustodyExposureView = {
  liability: 48230.15,
  asaasBalance: 52110.4,
  pixPayoutsPaused: false,
  organizationsInDebt: 0,
  dailyCap: 5000,
  byDocument: [],
};

describe('PlatformPayoutsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(usePayoutQueueQuery).mockImplementation(
      (queue) =>
        ({
          data: queue === 'approval' ? [approvalItem] : [],
          isLoading: false,
          isError: false,
        }) as never,
    );
    vi.mocked(useCustodyExposureQuery).mockReturnValue({ data: exposure, isLoading: false, isError: false } as never);
    vi.mocked(useApproveCustodyPayout).mockReturnValue({ mutate: vi.fn(), isPending: false } as never);
    vi.mocked(useRejectCustodyPayout).mockReturnValue({ mutate: vi.fn(), isPending: false } as never);
    vi.mocked(useRegisterPayoutResolution).mockReturnValue({ mutate: vi.fn(), isPending: false } as never);
    vi.mocked(useConfirmPayoutResolution).mockReturnValue({ mutate: vi.fn(), isPending: false } as never);
  });

  it('keeps the payouts header', () => {
    render(<PlatformPayoutsPage />);

    expect(screen.getByRole('heading', { name: 'Payouts & saldos' })).toBeInTheDocument();
  });

  it('opens on the approval tab with the queue count', () => {
    render(<PlatformPayoutsPage />);

    const approvalTab = screen.getByRole('tab', { name: /tabs\.approval/ });
    expect(approvalTab).toHaveAttribute('aria-selected', 'true');
    expect(approvalTab).toHaveTextContent('1');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Rock Fest Produções');
  });

  it('switches between the approval, resolution, exposure and balances panels', () => {
    render(<PlatformPayoutsPage />);

    fireEvent.click(screen.getByRole('tab', { name: /tabs\.resolve/ }));
    expect(screen.getByText('resolveEmpty')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /tabs\.resolve/ })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: /tabs\.exposure/ }));
    expect(screen.getByText('kpiLiability')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /tabs\.balances/ }));
    expect(screen.getByText('orgBalancesCard')).toBeInTheDocument();
    expect(screen.queryByText('kpiLiability')).not.toBeInTheDocument();
  });

  it('exposes the four sections as tabs of one labelled tablist', () => {
    render(<PlatformPayoutsPage />);

    const tablist = screen.getByRole('tablist', { name: 'tabsLabel' });
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent?.replace(/\d+$/, ''))).toEqual([
      'tabs.approval',
      'tabs.resolve',
      'tabs.exposure',
      'tabs.balances',
    ]);
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', tabs[0].id);
  });
});
