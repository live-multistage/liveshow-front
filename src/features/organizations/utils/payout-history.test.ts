import { describe, it, expect } from 'vitest';
import type { PayoutStatus, PayoutView } from '@live-show/api-contracts';
import { hasPayoutInFlight, payoutStatusDisplay, visibleHistoryPayouts } from './payout-history';

function payout(status: PayoutStatus): PayoutView {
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

describe('payoutStatusDisplay', () => {
  it('shows a reserved payout as awaiting approval', () => {
    expect(payoutStatusDisplay('RESERVED')).toEqual({ labelKey: 'payoutStatusAwaitingApproval', tone: 'pend' });
  });

  it('shows an approved or dispatching payout as sending', () => {
    expect(payoutStatusDisplay('APPROVED')).toEqual({ labelKey: 'payoutStatusDispatching', tone: 'info' });
    expect(payoutStatusDisplay('DISPATCHING')).toEqual({ labelKey: 'payoutStatusDispatching', tone: 'info' });
  });

  it('maps the terminal and sent statuses', () => {
    expect(payoutStatusDisplay('SENT')).toEqual({ labelKey: 'payoutStatusSent', tone: 'info' });
    expect(payoutStatusDisplay('DONE')).toEqual({ labelKey: 'payoutStatusDone', tone: 'ok' });
    expect(payoutStatusDisplay('FAILED')).toEqual({ labelKey: 'payoutStatusFailed', tone: 'bad' });
    expect(payoutStatusDisplay('CANCELLED')).toEqual({ labelKey: 'payoutStatusCancelled', tone: 'none' });
  });

  it('has no display for the legacy Stripe status', () => {
    expect(payoutStatusDisplay('PENDING')).toBeNull();
  });
});

describe('visibleHistoryPayouts', () => {
  it('drops the legacy Stripe payouts, which belong to the Stripe flow', () => {
    const rows = visibleHistoryPayouts([payout('PENDING'), payout('DONE')]);

    expect(rows.map((row) => row.status)).toEqual(['DONE']);
  });
});

describe('hasPayoutInFlight', () => {
  it.each(['RESERVED', 'APPROVED', 'DISPATCHING', 'SENT'] as const)('is true while the payout is %s', (status) => {
    expect(hasPayoutInFlight([payout(status)])).toBe(true);
  });

  it.each(['DONE', 'FAILED', 'CANCELLED', 'PENDING'] as const)('is false once the payout is %s', (status) => {
    expect(hasPayoutInFlight([payout(status)])).toBe(false);
  });

  it('is false with no payouts', () => {
    expect(hasPayoutInFlight([])).toBe(false);
  });
});
