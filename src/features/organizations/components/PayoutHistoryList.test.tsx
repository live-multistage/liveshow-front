import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('next-intl', () => ({
  useLocale: () => 'pt-BR',
  useTranslations: () => (key: string, values?: Record<string, string | number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));
vi.mock('../services/payout-custody.service', () => ({
  payoutCustodyService: { listPayouts: vi.fn() },
}));

import { act, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PayoutStatus, PayoutView } from '@live-show/api-contracts';
import { PayoutHistoryList } from './PayoutHistoryList';
import { payoutCustodyService } from '../services/payout-custody.service';
import { PAYOUTS_POLL_INTERVAL_MS } from '../hooks/use-organization-payouts';

const listPayouts = vi.mocked(payoutCustodyService.listPayouts);

function payout(status: PayoutStatus, overrides: Partial<PayoutView> = {}): PayoutView {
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
    ...overrides,
  };
}

function renderList() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PayoutHistoryList orgId="org-1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('PayoutHistoryList', () => {
  it('shows the empty state when there are no withdrawals', async () => {
    listPayouts.mockResolvedValue([]);
    renderList();

    expect(await screen.findByText('payoutHistoryEmpty')).toBeInTheDocument();
  });

  it('shows one row per withdrawal with the masked destination and the amount', async () => {
    listPayouts.mockResolvedValue([payout('DONE')]);
    renderList();

    expect(await screen.findByText('payoutStatusDone')).toBeInTheDocument();
    expect(screen.getByText('payoutHistoryDestination 12.***.***/0001-**')).toBeInTheDocument();
    expect(screen.getByText(/R\$\s640,00/)).toBeInTheDocument();
  });

  it.each([
    ['RESERVED', 'payoutStatusAwaitingApproval'],
    ['APPROVED', 'payoutStatusDispatching'],
    ['DISPATCHING', 'payoutStatusDispatching'],
    ['SENT', 'payoutStatusSent'],
    ['DONE', 'payoutStatusDone'],
    ['FAILED', 'payoutStatusFailed'],
    ['CANCELLED', 'payoutStatusCancelled'],
  ] as const)('shows the status text for %s', async (status, label) => {
    listPayouts.mockResolvedValue([payout(status)]);
    renderList();

    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it('notes that the amount went back to the balance when a failed withdraw was restored', async () => {
    listPayouts.mockResolvedValue([
      payout('FAILED', { balanceRestored: true, failureReason: 'Conta Asaas recusou a transferência' }),
    ]);
    renderList();

    expect(await screen.findByText('payoutStatusFailed')).toBeInTheDocument();
    expect(screen.getByText('payoutHistoryReturned')).toBeInTheDocument();
    expect(screen.getByText('Conta Asaas recusou a transferência')).toBeInTheDocument();
  });

  it('hides legacy Stripe payouts from the list', async () => {
    listPayouts.mockResolvedValue([payout('PENDING', { rail: 'STRIPE', destinationMasked: null })]);
    renderList();

    expect(await screen.findByText('payoutHistoryEmpty')).toBeInTheDocument();
    expect(screen.queryByText(/^payoutStatus/)).not.toBeInTheDocument();
  });

  it('keeps refetching while a payout is in flight and stops at a terminal status', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    listPayouts
      .mockResolvedValueOnce([payout('RESERVED')])
      .mockResolvedValue([payout('DONE')]);
    renderList();

    expect(await screen.findByText('payoutStatusAwaitingApproval')).toBeInTheDocument();
    expect(listPayouts).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAYOUTS_POLL_INTERVAL_MS);
    });

    expect(await screen.findByText('payoutStatusDone')).toBeInTheDocument();
    expect(listPayouts).toHaveBeenCalledTimes(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(PAYOUTS_POLL_INTERVAL_MS * 2);
    });

    expect(listPayouts).toHaveBeenCalledTimes(2);
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(1);
  });
});
