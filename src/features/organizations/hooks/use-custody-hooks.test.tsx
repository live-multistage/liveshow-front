import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/payout-custody.service', () => ({
  payoutCustodyService: {
    withdrawAsaasBalance: vi.fn(),
    listPayouts: vi.fn(),
  },
}));
vi.mock('../services/organization.service', () => ({
  organizationService: { withdrawLedgerBalance: vi.fn() },
}));

import type { Query } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { LedgerFundingBalance, PayoutView } from '@live-show/api-contracts';
import { selectFundingBalances } from './use-funding-balances';
import { payoutsRefetchInterval, PAYOUTS_POLL_INTERVAL_MS } from './use-organization-payouts';
import { useWithdrawLedgerBalance, isAsyncPayoutResult } from './use-withdraw-ledger-balance';
import { payoutCustodyService } from '../services/payout-custody.service';
import { organizationService } from '../services/organization.service';
import type { OrganizationLedgerResponse } from '../types/organization.types';

function payout(status: PayoutView['status']): PayoutView {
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

function queryWith(data: PayoutView[] | undefined) {
  return { state: { data } } as unknown as Query<PayoutView[] | undefined>;
}

function makeWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  function wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, wrapper };
}

describe('selectFundingBalances', () => {
  it('returns the per-source rows when the ledger carries them', () => {
    const row: LedgerFundingBalance = {
      currency: 'BRL',
      funding: 'ASAAS',
      balance: 1284.5,
      available: 872.2,
      pending: 412.3,
      nextReleaseAt: '2026-12-14T00:00:00.000Z',
      reserved: 0,
      inDebt: false,
      payoutInProgress: false,
    };
    const ledger = { balances: [], entries: [], fundingBalances: [row] } as OrganizationLedgerResponse;
    expect(selectFundingBalances(ledger)).toEqual([row]);
  });

  it('returns no rows for a ledger from before custody', () => {
    expect(selectFundingBalances({ balances: [], entries: [] })).toEqual([]);
  });
});

describe('payoutsRefetchInterval', () => {
  it.each(['RESERVED', 'APPROVED', 'DISPATCHING', 'SENT'] as const)('polls while a payout is %s', (status) => {
    expect(payoutsRefetchInterval(queryWith([payout(status)]))).toBe(PAYOUTS_POLL_INTERVAL_MS);
  });

  it.each(['DONE', 'FAILED', 'CANCELLED', 'PENDING'] as const)('stops at the terminal or legacy status %s', (status) => {
    expect(payoutsRefetchInterval(queryWith([payout(status)]))).toBe(false);
  });

  it('polls while any payout of the list is still in flight', () => {
    expect(payoutsRefetchInterval(queryWith([payout('DONE'), payout('SENT')]))).toBe(PAYOUTS_POLL_INTERVAL_MS);
  });

  it('does not poll before the first answer', () => {
    expect(payoutsRefetchInterval(queryWith(undefined))).toBe(false);
  });
});

describe('useWithdrawLedgerBalance', () => {
  beforeEach(() => vi.clearAllMocks());

  it('keeps the synchronous Stripe withdraw when no funding is given', async () => {
    const result = { payouts: [{ transferId: 't', amount: 10, currency: 'USD' }], failed: [], negativeBalances: [] };
    vi.mocked(organizationService.withdrawLedgerBalance).mockResolvedValueOnce(result);
    const { wrapper } = makeWrapper();
    const { result: hook } = renderHook(() => useWithdrawLedgerBalance('org-1'), { wrapper });

    let data: unknown;
    await act(async () => {
      data = await hook.current.mutateAsync(undefined);
    });

    expect(organizationService.withdrawLedgerBalance).toHaveBeenCalledWith('org-1');
    expect(payoutCustodyService.withdrawAsaasBalance).not.toHaveBeenCalled();
    expect(data).toEqual(result);
  });

  it('sends funding ASAAS to the Pix withdraw and returns the asynchronous payout', async () => {
    vi.mocked(payoutCustodyService.withdrawAsaasBalance).mockResolvedValueOnce(payout('RESERVED'));
    const { wrapper } = makeWrapper();
    const { result: hook } = renderHook(() => useWithdrawLedgerBalance('org-1'), { wrapper });

    let data: Awaited<ReturnType<typeof hook.current.mutateAsync>> | undefined;
    await act(async () => {
      data = await hook.current.mutateAsync({ funding: 'ASAAS' });
    });

    expect(payoutCustodyService.withdrawAsaasBalance).toHaveBeenCalledWith('org-1');
    expect(organizationService.withdrawLedgerBalance).not.toHaveBeenCalled();
    expect(data && isAsyncPayoutResult(data)).toBe(true);
  });

  it('normalizes a failed Pix withdraw into an AppError with the contract code', async () => {
    const apiError = Object.assign(new Error('Sem chave'), {
      isAxiosError: true,
      response: { status: 409, data: { code: 'NO_PAYOUT_DESTINATION', message: 'Sem chave' } },
    });
    vi.mocked(payoutCustodyService.withdrawAsaasBalance).mockRejectedValueOnce(apiError);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { wrapper } = makeWrapper();
    const { result: hook } = renderHook(() => useWithdrawLedgerBalance('org-1'), { wrapper });

    await act(async () => {
      await expect(hook.current.mutateAsync({ funding: 'ASAAS' })).rejects.toMatchObject({
        status: 409,
        code: 'NO_PAYOUT_DESTINATION',
      });
    });
    await waitFor(() => expect(hook.current.isError).toBe(true));
  });
});
