'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OrganizationTaxDocumentView, SaveTaxDocumentRequest } from '@live-show/api-contracts';
import { payoutCustodyService } from '../services/payout-custody.service';
import { normalizeError, type AppError } from '@/lib/http/errors';

export const organizationTaxDocumentKey = (orgId: string) =>
  ['organizations', orgId, 'tax-document'] as const;

export function useOrganizationTaxDocument(orgId: string) {
  return useQuery({
    queryKey: organizationTaxDocumentKey(orgId),
    queryFn: () => payoutCustodyService.getTaxDocument(orgId),
    enabled: !!orgId,
  });
}

// Saving locks the document: a second save returns TAX_DOCUMENT_LOCKED.
export function useSaveTaxDocument(orgId: string) {
  const qc = useQueryClient();
  return useMutation<OrganizationTaxDocumentView, AppError, SaveTaxDocumentRequest>({
    mutationFn: async (body) => {
      try {
        return await payoutCustodyService.saveTaxDocument(orgId, body);
      } catch (err) {
        throw normalizeError(err);
      }
    },
    onSuccess: (view) => {
      qc.setQueryData(organizationTaxDocumentKey(orgId), view);
    },
  });
}
