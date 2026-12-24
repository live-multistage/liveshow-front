import { httpClient } from '@/lib/http/client';
import type {
  AdminPayoutQueue,
  AdminPayoutQueueItem,
  CustodyExposureView,
  PayoutView,
} from '@live-show/api-contracts';

// Admin side of custody payouts (Plataforma → Saques). Contract:
// asaas-custodia-CONTRATO-API.md, "Admin".
export const platformPayoutsService = {
  listQueue: async (queue: AdminPayoutQueue): Promise<AdminPayoutQueueItem[]> => {
    const { data } = await httpClient.get<AdminPayoutQueueItem[]>('/admin/payouts', {
      params: { queue },
    });
    return data;
  },

  approve: async (payoutId: string): Promise<PayoutView> => {
    const { data } = await httpClient.post<PayoutView>(`/admin/payouts/${payoutId}/approve`);
    return data;
  },

  reject: async (payoutId: string, reason: string): Promise<PayoutView> => {
    const { data } = await httpClient.post<PayoutView>(`/admin/payouts/${payoutId}/reject`, { reason });
    return data;
  },

  registerResolution: async (
    payoutId: string,
    body: { outcome: 'SENT' | 'NOT_SENT'; evidence: string; reason: string },
  ): Promise<AdminPayoutQueueItem> => {
    const { data } = await httpClient.post<AdminPayoutQueueItem>(
      `/admin/payouts/${payoutId}/resolution`,
      body,
    );
    return data;
  },

  confirmResolution: async (payoutId: string): Promise<PayoutView> => {
    const { data } = await httpClient.post<PayoutView>(
      `/admin/payouts/${payoutId}/resolution/confirm`,
    );
    return data;
  },

  // Second admin turns down a resolution: the withdrawal goes back to the resolve queue.
  discardResolution: async (payoutId: string): Promise<AdminPayoutQueueItem> => {
    const { data } = await httpClient.post<AdminPayoutQueueItem>(
      `/admin/payouts/${payoutId}/resolution/discard`,
    );
    return data;
  },

  getCustodyExposure: async (): Promise<CustodyExposureView> => {
    const { data } = await httpClient.get<CustodyExposureView>('/admin/custody/exposure');
    return data;
  },
};
