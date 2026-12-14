'use client';

import { useQuery } from '@tanstack/react-query';
import type { AdminPayoutQueue } from '@live-show/api-contracts';
import { platformPayoutsService } from '../services/platform-payouts.service';

export const payoutQueueKey = (queue: AdminPayoutQueue) =>
  ['platform-admin', 'payouts', 'queue', queue] as const;

export function usePayoutQueueQuery(queue: AdminPayoutQueue) {
  return useQuery({
    queryKey: payoutQueueKey(queue),
    queryFn: () => platformPayoutsService.listQueue(queue),
    staleTime: 15_000,
  });
}
