'use client';

import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient, type Query } from '@tanstack/react-query';
import { IN_FLIGHT_PAYOUT_STATUSES, type PayoutView } from '@live-show/api-contracts';
import { payoutCustodyService } from '../services/payout-custody.service';
import { organizationLedgerKey } from './use-organization-ledger';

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

const isInFlight = (payout: PayoutView) => IN_FLIGHT_PAYOUT_STATUSES.includes(payout.status);

// The balance only moves when a payout settles: refetch the ledger once a payout seen in flight is terminal.
export function useOrganizationPayouts(orgId: string) {
  const queryClient = useQueryClient();
  const inFlightIds = useRef<ReadonlySet<string>>(new Set());
  const query = useQuery({
    queryKey: organizationPayoutsKey(orgId),
    queryFn: () => payoutCustodyService.listPayouts(orgId),
    enabled: !!orgId,
    refetchInterval: payoutsRefetchInterval,
  });

  useEffect(() => {
    const payouts = query.data ?? [];
    const settled = payouts.some((p) => inFlightIds.current.has(p.id) && !isInFlight(p));
    inFlightIds.current = new Set(payouts.filter(isInFlight).map((p) => p.id));
    if (settled) void queryClient.invalidateQueries({ queryKey: organizationLedgerKey(orgId) });
  }, [query.data, orgId, queryClient]);

  return query;
}
