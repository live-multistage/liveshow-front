import axios from 'axios';
import { httpClient } from '@/lib/http/client';
import type {
  OrganizationTaxDocumentView,
  PayoutDestinationChallenge,
  PayoutDestinationView,
  PayoutView,
  PutPayoutDestinationRequest,
  SaveTaxDocumentRequest,
} from '@live-show/api-contracts';

// Custody endpoints of an organization: Pix destination, tax document,
// payouts and the Pix withdraw. Contract: asaas-custodia-CONTRATO-API.md.
export const payoutCustodyService = {
  // 404 → no Pix key yet.
  getPayoutDestination: async (orgId: string): Promise<PayoutDestinationView | null> => {
    try {
      const { data } = await httpClient.get<PayoutDestinationView>(
        `/organizations/${orgId}/payout-destination`,
      );
      return data;
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) return null;
      throw err;
    }
  },

  challengePayoutDestination: async (
    orgId: string,
    password: string,
  ): Promise<PayoutDestinationChallenge> => {
    const { data } = await httpClient.post<PayoutDestinationChallenge>(
      `/organizations/${orgId}/payout-destination/challenge`,
      { password },
    );
    return data;
  },

  savePayoutDestination: async (
    orgId: string,
    body: PutPayoutDestinationRequest,
  ): Promise<PayoutDestinationView> => {
    const { data } = await httpClient.put<PayoutDestinationView>(
      `/organizations/${orgId}/payout-destination`,
      body,
    );
    return data;
  },

  getTaxDocument: async (orgId: string): Promise<OrganizationTaxDocumentView> => {
    const { data } = await httpClient.get<OrganizationTaxDocumentView>(
      `/organizations/${orgId}/tax-document`,
    );
    return data;
  },

  saveTaxDocument: async (
    orgId: string,
    body: SaveTaxDocumentRequest,
  ): Promise<OrganizationTaxDocumentView> => {
    const { data } = await httpClient.put<OrganizationTaxDocumentView>(
      `/organizations/${orgId}/tax-document`,
      body,
    );
    return data;
  },

  listPayouts: async (orgId: string, limit = 20): Promise<PayoutView[]> => {
    const { data } = await httpClient.get<PayoutView[]>(`/organizations/${orgId}/payouts`, {
      params: { limit },
    });
    return data;
  },

  // Asynchronous: the API answers 202 with the payout in RESERVED (admin approval) or APPROVED.
  withdrawAsaasBalance: async (orgId: string): Promise<PayoutView> => {
    const { data } = await httpClient.post<PayoutView>(`/organizations/${orgId}/ledger/withdraw`, {
      funding: 'ASAAS',
    });
    return data;
  },
};
