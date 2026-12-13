import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key, useLocale: () => 'pt' }));
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { LedgerFundingBalance, PayoutDestinationView } from '@live-show/api-contracts';
import { LedgerBalanceSection } from './LedgerBalanceSection';
import { useOrganizationLedger } from '../hooks/use-organization-ledger';
import { useStripeStatus } from '../hooks/use-stripe-status';
import { usePayoutDestination } from '../hooks/use-payout-destination';
import { useWithdrawLedgerBalance } from '../hooks/use-withdraw-ledger-balance';
import type { OrganizationLedgerResponse, StripeAccountStatus } from '../types/organization.types';

vi.mock('../hooks/use-organization-ledger', () => ({ useOrganizationLedger: vi.fn() }));
vi.mock('../hooks/use-stripe-status', () => ({ useStripeStatus: vi.fn() }));
vi.mock('../hooks/use-payout-destination', () => ({ usePayoutDestination: vi.fn() }));
vi.mock('../hooks/use-organization-payouts', () => ({ useOrganizationPayouts: vi.fn(() => ({ data: [] })) }));
vi.mock('../hooks/use-withdraw-ledger-balance', async () => {
  const actual = await vi.importActual<typeof import('../hooks/use-withdraw-ledger-balance')>(
    '../hooks/use-withdraw-ledger-balance',
  );
  return { ...actual, useWithdrawLedgerBalance: vi.fn() };
});
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mockedLedger = vi.mocked(useOrganizationLedger);
const mockedStripeStatus = vi.mocked(useStripeStatus);
const mockedDestination = vi.mocked(usePayoutDestination);
const mockedWithdraw = vi.mocked(useWithdrawLedgerBalance);

const FUTURE_ISO = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

function fundingRow(overrides: Partial<LedgerFundingBalance>): LedgerFundingBalance {
  return {
    currency: 'BRL',
    funding: 'ASAAS',
    balance: 1284.5,
    available: 1284.5,
    pending: 0,
    nextReleaseAt: null,
    reserved: 0,
    inDebt: false,
    payoutInProgress: false,
    ...overrides,
  };
}

const asaasRow = fundingRow({});
const zeroStripeRow = fundingRow({ funding: 'STRIPE', balance: 0, available: 0, pending: 0 });
const stripeRowWithValue = fundingRow({ funding: 'STRIPE', balance: 230, available: 230, pending: 0 });

const verifiedKey: PayoutDestinationView = {
  pixKeyType: 'CNPJ',
  maskedKey: '12.***.***/0001-**',
  holderName: 'Rock Fest Produções Ltda',
  status: 'VERIFIED',
  cooldownUntil: null,
};

function stripeStatus(connected: boolean): StripeAccountStatus {
  return {
    hasAccount: connected,
    onboardingComplete: connected,
    feeRateOverride: null,
    effectiveFeeRate: 0.1,
    requirements: { currentlyDue: [], pastDue: [], disabledReason: null },
  };
}

function ledgerWith(partial: Partial<OrganizationLedgerResponse>): void {
  mockedLedger.mockReturnValue({
    data: { balances: [], entries: [], ...partial },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useOrganizationLedger>);
}

function withdrawButtons(): HTMLElement[] {
  return screen.queryAllByRole('button', { name: 'withdrawButton' });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedStripeStatus.mockReturnValue({ data: stripeStatus(true) } as unknown as ReturnType<typeof useStripeStatus>);
  mockedDestination.mockReturnValue({ data: verifiedKey } as unknown as ReturnType<typeof usePayoutDestination>);
  mockedWithdraw.mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useWithdrawLedgerBalance>);
});

describe('LedgerBalanceSection, balance by funding source', () => {
  it('renders one row per funding source', () => {
    ledgerWith({ fundingBalances: [asaasRow, stripeRowWithValue] });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingAsaasName')).toBeInTheDocument();
    expect(screen.getByText('ledgerFundingStripeName')).toBeInTheDocument();
    expect(screen.queryByText('ledgerBalanceLabel')).not.toBeInTheDocument();
  });

  it('hides the Stripe row when it has no value and Stripe is not connected', () => {
    mockedStripeStatus.mockReturnValue({ data: stripeStatus(false) } as unknown as ReturnType<typeof useStripeStatus>);
    ledgerWith({ fundingBalances: [asaasRow, zeroStripeRow] });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingAsaasName')).toBeInTheDocument();
    expect(screen.queryByText('ledgerFundingStripeName')).not.toBeInTheDocument();
  });

  it('shows the Stripe row at zero when Stripe is connected', () => {
    ledgerWith({ fundingBalances: [asaasRow, zeroStripeRow] });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingStripeName')).toBeInTheDocument();
  });

  it('shows the Stripe row when it has value even if Stripe is not connected', () => {
    mockedStripeStatus.mockReturnValue({ data: stripeStatus(false) } as unknown as ReturnType<typeof useStripeStatus>);
    ledgerWith({ fundingBalances: [asaasRow, stripeRowWithValue] });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingStripeName')).toBeInTheDocument();
  });

  it('shows the Stripe row at zero when Stripe is connected but the ledger has no Stripe row', () => {
    ledgerWith({ fundingBalances: [asaasRow] });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingStripeName')).toBeInTheDocument();
  });

  it('keeps the Pix withdraw disabled with the no-key reason when there is no destination', () => {
    mockedDestination.mockReturnValue({ data: null } as unknown as ReturnType<typeof usePayoutDestination>);
    ledgerWith({ fundingBalances: [asaasRow] });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByRole('button', { name: 'withdrawButton' })).toBeDisabled();
    expect(screen.getByText('ledgerFundingReasonNoKey')).toBeInTheDocument();
  });

  it('shows the in-progress label and reason while a payout is in flight', () => {
    ledgerWith({ fundingBalances: [fundingRow({ payoutInProgress: true })] });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByRole('button', { name: 'ledgerFundingWithdrawInProgress' })).toBeDisabled();
    expect(screen.getByText('ledgerFundingReasonInProgress')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'withdrawButton' })).not.toBeInTheDocument();
  });

  it('flags a negative balance and blocks the Pix withdraw', () => {
    ledgerWith({
      fundingBalances: [fundingRow({ balance: -86.4, available: 0, inDebt: true })],
    });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingDebtPill')).toBeInTheDocument();
    expect(screen.getByText('ledgerFundingDebtNotice')).toBeInTheDocument();
    expect(screen.getByText('ledgerFundingReasonDebt')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'withdrawButton' })).toBeDisabled();
  });

  it('shows the amount still being released and the amount held', () => {
    ledgerWith({
      fundingBalances: [
        fundingRow({ pending: 412.3, nextReleaseAt: FUTURE_ISO, reserved: 96.8 }),
      ],
    });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingPending')).toBeInTheDocument();
    expect(screen.getByText('ledgerFundingReserved')).toBeInTheDocument();
  });

  it('explains a cooldown with the date the key becomes usable', () => {
    mockedDestination.mockReturnValue({
      data: { ...verifiedKey, status: 'COOLDOWN', cooldownUntil: FUTURE_ISO },
    } as unknown as ReturnType<typeof usePayoutDestination>);
    ledgerWith({ fundingBalances: [asaasRow] });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingReasonCooldown')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'withdrawButton' })).toBeDisabled();
  });

  it('explains the minimum withdrawal when the available amount is below it', () => {
    ledgerWith({ fundingBalances: [fundingRow({ balance: 12.4, available: 12.4 })] });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingReasonMinimum')).toBeInTheDocument();
  });

  it('shows a loading skeleton while the ledger loads', () => {
    mockedLedger.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useOrganizationLedger>);

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByRole('status', { name: 'ledgerFundingLoading' })).toHaveAttribute('aria-busy', 'true');
  });

  it('shows the error state and retries the ledger on demand', async () => {
    const user = userEvent.setup();
    const refetch = vi.fn();
    mockedLedger.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch,
    } as unknown as ReturnType<typeof useOrganizationLedger>);

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingError')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'ledgerFundingRetry' }));

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state when there are no funding rows and no entries', () => {
    ledgerWith({ fundingBalances: [] });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getByText('ledgerFundingEmpty')).toBeInTheDocument();
  });

  it('keeps the Stripe withdraw flow: confirm calls the synchronous withdraw', async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    mockedWithdraw.mockReturnValue({ mutate, isPending: false } as unknown as ReturnType<
      typeof useWithdrawLedgerBalance
    >);
    ledgerWith({ fundingBalances: [stripeRowWithValue] });

    render(<LedgerBalanceSection orgId="org-1" />);

    await user.click(withdrawButtons()[0]);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByText('withdrawConfirmAction'));

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate.mock.calls[0][0]).toBeUndefined();
  });

  it('keeps the legacy per-currency rows when fundingBalances is absent', () => {
    ledgerWith({
      balances: [
        { currency: 'BRL', balance: 1500, available: 1500, pending: 0 },
        { currency: 'USD', balance: 250, available: 250, pending: 0 },
      ],
    });

    render(<LedgerBalanceSection orgId="org-1" />);

    expect(screen.getAllByText('ledgerBalanceLabel')).toHaveLength(2);
    expect(screen.queryByText('ledgerFundingAsaasName')).not.toBeInTheDocument();
  });
});
