'use client';

import type { LedgerFundingBalance } from '@live-show/api-contracts';
import type { OrganizationLedgerResponse } from '../types/organization.types';
import { useOrganizationLedger } from './use-organization-ledger';

// One row per funding source, derived from the ledger. Absent on APIs that
// predate custody, so the caller falls back to the legacy `balances`.
export function selectFundingBalances(ledger: OrganizationLedgerResponse): LedgerFundingBalance[] {
  return ledger.fundingBalances ?? [];
}

export function useFundingBalances(orgId: string) {
  const ledger = useOrganizationLedger(orgId);
  return {
    ...ledger,
    data: ledger.data ? selectFundingBalances(ledger.data) : undefined,
  };
}
