import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('next-intl', () => ({ useLocale: () => 'pt-BR', useTranslations: () => (key: string) => key }));
vi.mock('../hooks/use-payout-destination', () => ({ usePayoutDestination: vi.fn() }));
vi.mock('../hooks/use-organization-payouts', () => ({ useOrganizationPayouts: vi.fn() }));
vi.mock('../hooks/use-organization-ledger', () => ({ useOrganizationLedger: vi.fn(() => ({ refetch: vi.fn() })) }));
vi.mock('../hooks/use-withdraw-ledger-balance', () => ({ useWithdrawLedgerBalance: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { LedgerFundingBalance, PayoutDestinationView, PayoutView } from '@live-show/api-contracts';
import { AsaasFundingRow } from './AsaasFundingRow';
import { usePayoutDestination } from '../hooks/use-payout-destination';
import { useOrganizationPayouts } from '../hooks/use-organization-payouts';
import { useWithdrawLedgerBalance } from '../hooks/use-withdraw-ledger-balance';

const mockedDestination = vi.mocked(usePayoutDestination);
const mockedPayouts = vi.mocked(useOrganizationPayouts);
const mockedWithdraw = vi.mocked(useWithdrawLedgerBalance);

const VERIFIED: PayoutDestinationView = {
  pixKeyType: 'CNPJ',
  maskedKey: '12.***.***/0001-**',
  holderName: 'Rock Fest Produções Ltda',
  status: 'VERIFIED',
  cooldownUntil: null,
};

function asaasRow(overrides: Partial<LedgerFundingBalance> = {}): LedgerFundingBalance {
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

function payoutWith(status: PayoutView['status']): PayoutView {
  return {
    id: `p-${status}`,
    rail: 'ASAAS_PIX',
    funding: 'ASAAS',
    status,
    amount: 640,
    currency: 'BRL',
    destinationMasked: '12.***.***/0001-**',
    createdAt: '2026-12-12T14:30:00.000Z',
    updatedAt: '2026-12-12T14:30:00.000Z',
    failureReason: null,
    balanceRestored: false,
  };
}

function givenDestination(data: PayoutDestinationView | null | undefined) {
  mockedDestination.mockReturnValue({ data } as unknown as ReturnType<typeof usePayoutDestination>);
}

function givenPayouts(data: PayoutView[]) {
  mockedPayouts.mockReturnValue({ data } as unknown as ReturnType<typeof useOrganizationPayouts>);
}

beforeEach(() => {
  vi.clearAllMocks();
  givenDestination(VERIFIED);
  givenPayouts([]);
  mockedWithdraw.mockReturnValue({ mutate: vi.fn(), isPending: false } as unknown as ReturnType<
    typeof useWithdrawLedgerBalance
  >);
});

describe('AsaasFundingRow, Pix withdraw', () => {
  it('enables Sacar when there is available balance and a verified key', () => {
    render(<AsaasFundingRow orgId="org-1" row={asaasRow()} />);

    expect(screen.getByRole('button', { name: 'withdrawButton' })).toBeEnabled();
  });

  it('opens the withdraw dialog from Sacar', async () => {
    const user = userEvent.setup();
    render(<AsaasFundingRow orgId="org-1" row={asaasRow()} />);

    await user.click(screen.getByRole('button', { name: 'withdrawButton' }));

    expect(await screen.findByRole('dialog')).toHaveTextContent('withdrawConfirmTitle');
  });

  it('sends the Pix withdraw of the ASAAS source when confirmed', async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    mockedWithdraw.mockReturnValue({ mutate, isPending: false } as unknown as ReturnType<
      typeof useWithdrawLedgerBalance
    >);
    render(<AsaasFundingRow orgId="org-1" row={asaasRow()} />);

    await user.click(screen.getByRole('button', { name: 'withdrawButton' }));
    await user.click(await screen.findByRole('button', { name: 'withdrawConfirmAction' }));

    expect(mutate.mock.calls[0][0]).toEqual({ funding: 'ASAAS' });
  });

  it('disables Sacar with the in-progress reason while the history has a payout in flight', () => {
    givenPayouts([payoutWith('RESERVED')]);
    render(<AsaasFundingRow orgId="org-1" row={asaasRow()} />);

    expect(screen.getByRole('button', { name: 'ledgerFundingWithdrawInProgress' })).toBeDisabled();
    expect(screen.getByText('ledgerFundingReasonInProgress')).toBeInTheDocument();
  });

  it('labels Sacar as in progress when the balance says a payout is in flight', () => {
    render(<AsaasFundingRow orgId="org-1" row={asaasRow({ payoutInProgress: true })} />);

    expect(screen.getByRole('button', { name: 'ledgerFundingWithdrawInProgress' })).toBeDisabled();
  });

  it('keeps Sacar disabled while the key is still loading', () => {
    givenDestination(undefined);
    render(<AsaasFundingRow orgId="org-1" row={asaasRow()} />);

    expect(screen.getByRole('button', { name: 'withdrawButton' })).toBeDisabled();
  });

  it('explains why Sacar is disabled when the Pix key fails to load', () => {
    mockedDestination.mockReturnValue({ data: undefined, isError: true } as unknown as ReturnType<
      typeof usePayoutDestination
    >);
    render(<AsaasFundingRow orgId="org-1" row={asaasRow()} />);

    expect(screen.getByRole('button', { name: 'withdrawButton' })).toBeDisabled();
    expect(screen.getByText('payoutSectionLoadError')).toBeInTheDocument();
  });

  it('keeps Sacar and its real reason when a background refresh of the key fails', () => {
    mockedDestination.mockReturnValue({ data: VERIFIED, isError: true } as unknown as ReturnType<
      typeof usePayoutDestination
    >);
    render(<AsaasFundingRow orgId="org-1" row={asaasRow()} />);

    expect(screen.getByRole('button', { name: 'withdrawButton' })).toBeEnabled();
    expect(screen.queryByText('payoutSectionLoadError')).not.toBeInTheDocument();
  });

  it('disables Sacar with the minimum-amount reason below the minimum', () => {
    render(<AsaasFundingRow orgId="org-1" row={asaasRow({ balance: 12.4, available: 12.4 })} />);

    expect(screen.getByRole('button', { name: 'withdrawButton' })).toBeDisabled();
    expect(screen.getByText('ledgerFundingReasonMinimum')).toBeInTheDocument();
  });
});
