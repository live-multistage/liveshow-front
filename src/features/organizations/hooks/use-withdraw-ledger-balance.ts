'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { PayoutView } from '@live-show/api-contracts';
import { organizationService } from '../services/organization.service';
import { payoutCustodyService } from '../services/payout-custody.service';
import { organizationLedgerKey } from './use-organization-ledger';
import { organizationPayoutsKey } from './use-organization-payouts';
import { normalizeError, type AppError } from '@/lib/http/errors';
import type { OrganizationPayoutResult } from '../types/organization.types';

// Copy keys the caller maps with useTranslations('organizations') — kept
// here so the component and its tests share one source of truth for how a
// PayoutOrganizationLedgerUseCase error translates to user-facing copy.
export type WithdrawErrorReason = 'notReady' | 'insufficientBalance' | 'unexpected';

export function classifyWithdrawError(error: AppError): WithdrawErrorReason {
  if (error.status === 400 && error.message.includes('Stripe account')) return 'notReady';
  if (error.status === 400) return 'insufficientBalance';
  return 'unexpected';
}

// No variables: the Stripe flow (synchronous, pays every Stripe currency).
// `funding: 'ASAAS'`: the Pix flow, answered 202 with the payout to follow in the history.
export type WithdrawLedgerVariables = { funding: 'ASAAS' } | undefined;
export type WithdrawLedgerResult = OrganizationPayoutResult | PayoutView;

export function isAsyncPayoutResult(result: WithdrawLedgerResult): result is PayoutView {
  return 'rail' in result;
}

export function useWithdrawLedgerBalance(orgId: string) {
  const qc = useQueryClient();

  return useMutation<WithdrawLedgerResult, AppError, WithdrawLedgerVariables>({
    mutationFn: async (variables) => {
      try {
        if (variables?.funding === 'ASAAS') {
          return await payoutCustodyService.withdrawAsaasBalance(orgId);
        }
        return await organizationService.withdrawLedgerBalance(orgId);
      } catch (err) {
        throw normalizeError(err);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: organizationLedgerKey(orgId) });
      qc.invalidateQueries({ queryKey: organizationPayoutsKey(orgId) });
    },
  });
}
