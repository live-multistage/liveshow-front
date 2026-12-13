'use client';

import { useQuery, type Query } from '@tanstack/react-query';
import { IN_FLIGHT_PAYOUT_STATUSES, type PayoutView } from '@live-show/api-contracts';
import { payoutCustodyService } from '../services/payout-custody.service';

export const PAYOUTS_POLL_INTERVAL_MS = 5_000;

export const organizationPayoutsKey = (orgId: string) =>
  ['organizations', orgId, 'payouts'] as const;

// Keeps polling while any payout is still in flight; stops at a terminal status.
export function payoutsRefetchInterval(query: Query<PayoutView[] | undefined>): number | false {
  const payouts = query.state.data ?? [];
  return payouts.some((p) => IN_FLIGHT_PAYOUT_STATUSES.includes(p.status))
    ? PAYOUTS_POLL_INTERVAL_MS
    : false;
}

export function useOrganizationPayouts(orgId: string) {
  return useQuery({
    queryKey: organizationPayoutsKey(orgId),
    queryFn: () => payoutCustodyService.listPayouts(orgId),
    enabled: !!orgId,
    refetchInterval: payoutsRefetchInterval,
  });
}
