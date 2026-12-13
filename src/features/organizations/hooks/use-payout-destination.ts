'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  PayoutDestinationChallenge,
  PayoutDestinationView,
  PutPayoutDestinationRequest,
} from '@live-show/api-contracts';
import { payoutCustodyService } from '../services/payout-custody.service';
import { organizationLedgerKey } from './use-organization-ledger';
import { normalizeError, type AppError } from '@/lib/http/errors';

export const payoutDestinationKey = (orgId: string) =>
  ['organizations', orgId, 'payout-destination'] as const;

// null = no Pix key registered yet (404 from the API).
export function usePayoutDestination(orgId: string) {
  return useQuery({
    queryKey: payoutDestinationKey(orgId),
    queryFn: () => payoutCustodyService.getPayoutDestination(orgId),
    enabled: !!orgId,
  });
}

// Step 1 of the re-authentication: password in, code sent to the owner's e-mail.
export function usePayoutDestinationChallenge(orgId: string) {
  return useMutation<PayoutDestinationChallenge, AppError, string>({
    mutationFn: async (password) => {
      try {
        return await payoutCustodyService.challengePayoutDestination(orgId, password);
      } catch (err) {
        throw normalizeError(err);
      }
    },
  });
}

// Step 2: key + challenge + 6-digit code.
export function useSavePayoutDestination(orgId: string) {
  const qc = useQueryClient();
  return useMutation<PayoutDestinationView, AppError, PutPayoutDestinationRequest>({
    mutationFn: async (body) => {
      try {
        return await payoutCustodyService.savePayoutDestination(orgId, body);
      } catch (err) {
        throw normalizeError(err);
      }
    },
    onSuccess: (view) => {
      qc.setQueryData(payoutDestinationKey(orgId), view);
      qc.invalidateQueries({ queryKey: organizationLedgerKey(orgId) });
    },
  });
}
