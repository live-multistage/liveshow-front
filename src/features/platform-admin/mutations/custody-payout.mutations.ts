'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AdminPayoutQueueItem, PayoutView } from '@live-show/api-contracts';
import { platformPayoutsService } from '../services/platform-payouts.service';
import { normalizeError, type AppError } from '@/lib/http/errors';

// Every action changes a queue (and the exposure totals), so all of them
// refresh the payout queues and the exposure view.
function useInvalidatingMutation<TData, TVariables>(
  run: (variables: TVariables) => Promise<TData>,
  { awaitRefresh = false }: { awaitRefresh?: boolean } = {},
) {
  const qc = useQueryClient();
  return useMutation<TData, AppError, TVariables>({
    mutationFn: async (variables) => {
      try {
        return await run(variables);
      } catch (err) {
        throw normalizeError(err);
      }
    },
    // Only the approval caller reads the refreshed queue before its next step. Other callers
    // get the refetch fire-and-forget: their callbacks run after onSettled, and the refetch
    // can unmount the component that registered them (drawer closes, success toast lost).
    onSettled: () => {
      const refresh = Promise.all([
        qc.invalidateQueries({ queryKey: ['platform-admin', 'payouts'] }),
        qc.invalidateQueries({ queryKey: ['platform-admin', 'custody'] }),
      ]);
      return awaitRefresh ? refresh : undefined;
    },
  });
}

export function useApproveCustodyPayout() {
  return useInvalidatingMutation<PayoutView, string>(
    (payoutId) => platformPayoutsService.approve(payoutId),
    { awaitRefresh: true },
  );
}

export function useRejectCustodyPayout() {
  return useInvalidatingMutation<PayoutView, { payoutId: string; reason: string }>(
    ({ payoutId, reason }) => platformPayoutsService.reject(payoutId, reason),
  );
}

export interface RegisterResolutionVariables {
  payoutId: string;
  outcome: 'SENT' | 'NOT_SENT';
  evidence: string;
  reason: string;
}

export function useRegisterPayoutResolution() {
  return useInvalidatingMutation<AdminPayoutQueueItem, RegisterResolutionVariables>(
    ({ payoutId, ...body }) => platformPayoutsService.registerResolution(payoutId, body),
  );
}

export function useConfirmPayoutResolution() {
  return useInvalidatingMutation<PayoutView, string>((payoutId) =>
    platformPayoutsService.confirmResolution(payoutId),
  );
}

export function useDiscardPayoutResolution() {
  return useInvalidatingMutation<AdminPayoutQueueItem, string>((payoutId) =>
    platformPayoutsService.discardResolution(payoutId),
  );
}
