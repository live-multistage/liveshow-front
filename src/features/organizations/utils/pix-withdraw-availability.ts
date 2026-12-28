import type { LedgerFundingBalance, PayoutDestinationView } from '@live-show/api-contracts';

export const PIX_WITHDRAW_MINIMUM_BRL = 20;
// Per tax document, per day: a larger balance is paid over more than one day.
export const PIX_DAILY_CAP_BRL = 5000;

export type PixWithdrawBlock =
  | { kind: 'debt' }
  | { kind: 'inProgress' }
  | { kind: 'noKey' }
  | { kind: 'cooldown'; until: string }
  | { kind: 'belowMinimum' };

// The most specific reason wins. `destination` is null when no Pix key is
// registered and undefined while it is still loading. `payoutInFlight` comes
// from the payout history: the balance flag alone can lag behind a new request.
export function resolvePixWithdrawBlock(
  row: LedgerFundingBalance,
  destination: PayoutDestinationView | null | undefined,
  payoutInFlight = false,
): PixWithdrawBlock | null {
  if (row.inDebt) return { kind: 'debt' };
  if (row.payoutInProgress || payoutInFlight) return { kind: 'inProgress' };
  if (destination === null) return { kind: 'noKey' };
  if (destination?.status === 'COOLDOWN' && destination.cooldownUntil) {
    return { kind: 'cooldown', until: destination.cooldownUntil };
  }
  if (row.available < PIX_WITHDRAW_MINIMUM_BRL) return { kind: 'belowMinimum' };
  return null;
}
