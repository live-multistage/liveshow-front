import { IN_FLIGHT_PAYOUT_STATUSES, type PayoutStatus, type PayoutView } from '@live-show/api-contracts';

export type PayoutStatusTone = 'pend' | 'info' | 'ok' | 'bad' | 'none';

export interface PayoutStatusDisplay {
  labelKey: string;
  tone: PayoutStatusTone;
}

// Pix payouts only: RESERVED waits for the admin approval of a first payout to a new key,
// so it reads as "awaiting approval". The API has no firstPayout flag on PayoutView, so
// APPROVED and DISPATCHING both read as "sending" until the payout is SENT.
const DISPLAY_BY_STATUS: Record<Exclude<PayoutStatus, 'PENDING'>, PayoutStatusDisplay> = {
  RESERVED: { labelKey: 'payoutStatusAwaitingApproval', tone: 'pend' },
  APPROVED: { labelKey: 'payoutStatusDispatching', tone: 'info' },
  DISPATCHING: { labelKey: 'payoutStatusDispatching', tone: 'info' },
  SENT: { labelKey: 'payoutStatusSent', tone: 'info' },
  DONE: { labelKey: 'payoutStatusDone', tone: 'ok' },
  FAILED: { labelKey: 'payoutStatusFailed', tone: 'bad' },
  CANCELLED: { labelKey: 'payoutStatusCancelled', tone: 'none' },
};

// PENDING is the legacy Stripe status: it belongs to the Stripe flow, not to this list.
export function payoutStatusDisplay(status: PayoutStatus): PayoutStatusDisplay | null {
  if (status === 'PENDING') return null;
  return DISPLAY_BY_STATUS[status];
}

export function visibleHistoryPayouts(payouts: PayoutView[]): PayoutView[] {
  return payouts.filter((payout) => payoutStatusDisplay(payout.status) !== null);
}

export function hasPayoutInFlight(payouts: PayoutView[]): boolean {
  return payouts.some((payout) => IN_FLIGHT_PAYOUT_STATUSES.includes(payout.status));
}
