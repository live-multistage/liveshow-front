import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/payout-custody.service', () => ({
  payoutCustodyService: { listPayouts: vi.fn() },
}));

import type { ReactNode } from 'react';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PayoutView } from '@live-show/api-contracts';
import { payoutCustodyService } from '../services/payout-custody.service';
import { useOrganizationPayouts, organizationPayoutsKey } from './use-organization-payouts';
import { organizationLedgerKey } from './use-organization-ledger';

const ORG_ID = 'org-1';

function payout(status: PayoutView['status']): PayoutView {
  return {
    id: 'p-1',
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

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  function wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, invalidate, wrapper };
}

describe('useOrganizationPayouts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('invalidates the ledger when a payout that was in flight reaches a terminal status', async () => {
    vi.mocked(payoutCustodyService.listPayouts).mockResolvedValue([payout('APPROVED')]);
    const { client, invalidate, wrapper } = setup();
    const { result } = renderHook(() => useOrganizationPayouts(ORG_ID), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([payout('APPROVED')]));
    expect(invalidate).not.toHaveBeenCalled();

    act(() => {
      client.setQueryData(organizationPayoutsKey(ORG_ID), [payout('DONE')]);
    });

    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: organizationLedgerKey(ORG_ID) }));
  });

  it('does not invalidate the ledger while the payout is still in flight', async () => {
    vi.mocked(payoutCustodyService.listPayouts).mockResolvedValue([payout('APPROVED')]);
    const { client, invalidate, wrapper } = setup();
    const { result } = renderHook(() => useOrganizationPayouts(ORG_ID), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([payout('APPROVED')]));

    act(() => {
      client.setQueryData(organizationPayoutsKey(ORG_ID), [payout('SENT')]);
    });
    await waitFor(() => expect(result.current.data).toEqual([payout('SENT')]));

    expect(invalidate).not.toHaveBeenCalled();
  });

  it('does not invalidate when the list loads already terminal', async () => {
    vi.mocked(payoutCustodyService.listPayouts).mockResolvedValue([payout('DONE')]);
    const { invalidate, wrapper } = setup();
    const { result } = renderHook(() => useOrganizationPayouts(ORG_ID), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([payout('DONE')]));

    expect(invalidate).not.toHaveBeenCalled();
  });
});
