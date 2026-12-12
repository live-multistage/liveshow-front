import axios from 'axios';
import { httpClient } from '@/lib/http/client';
import type {
  OrganizationResponse,
  CreateOrganizationRequest,
  UpdateOrganizationRequest,
  StripeAccountStatus,
  OrganizationLedgerResponse,
  OrganizationPayoutResult,
  CreateOrganizerApplicationRequest,
  OrganizerApplicationResponse,
  MyOrganizationsPageParams,
  MyOrganizationsPageResponse,
  MyOrganizationsSummary,
} from '../types/organization.types';
import type { AsaasSubaccountResponse, CreateAsaasSubaccountRequest } from '@live-show/api-contracts';
import type { EventResponse } from '@/features/events/types/event.types';
import type { OrganizationAnalyticsResponse } from '../types/organization-analytics.types';
import type { SalesGranularity } from '@/features/analytics/types/sales.types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function uploadOrganizationImage(path: string, file: File): Promise<OrganizationResponse> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await httpClient.post<OrganizationResponse>(path, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export const organizationService = {
  getMyOrganizations: async (): Promise<OrganizationResponse[]> => {
    const { data } = await httpClient.get<OrganizationResponse[]>('/organizations/mine');
    return data;
  },

  listMyOrganizations: async ({ page = 1, pageSize = 20, filter, q }: MyOrganizationsPageParams = {}): Promise<MyOrganizationsPageResponse> => {
    const { data } = await httpClient.get<MyOrganizationsPageResponse>('/organizations/mine/paged', {
      params: { page, pageSize, filter, q },
    });
    return data;
  },

  getMyOrganizationsSummary: async (): Promise<MyOrganizationsSummary> => {
    const { data } = await httpClient.get<MyOrganizationsSummary>('/organizations/mine/summary');
    return data;
  },

  getById: async (id: string): Promise<OrganizationResponse> => {
    const { data } = await httpClient.get<OrganizationResponse>(`/organizations/${id}`);
    return data;
  },

  create: async (payload: CreateOrganizationRequest): Promise<OrganizationResponse> => {
    const { data } = await httpClient.post<OrganizationResponse>('/organizations', payload);
    return data;
  },

  createOrganizerApplication: async (
    payload: CreateOrganizerApplicationRequest,
  ): Promise<OrganizerApplicationResponse> => {
    const { data } = await httpClient.post<OrganizerApplicationResponse>(
      '/organizer-applications',
      payload,
    );
    return data;
  },

  update: async (id: string, payload: UpdateOrganizationRequest): Promise<OrganizationResponse> => {
    const { data } = await httpClient.patch<OrganizationResponse>(`/organizations/${id}`, payload);
    return data;
  },

  uploadLogo: (id: string, file: File): Promise<OrganizationResponse> =>
    uploadOrganizationImage(`/organizations/${id}/logo`, file),

  uploadBanner: (id: string, file: File): Promise<OrganizationResponse> =>
    uploadOrganizationImage(`/organizations/${id}/banner`, file),

  getBySlug: async (slug: string): Promise<OrganizationResponse> => {
    const { data } = await httpClient.get<OrganizationResponse>(`/organizations/public/${slug}`);
    return data;
  },

  checkSlug: async (slug: string, excludeId?: string): Promise<{ available: boolean }> => {
    const { data } = await httpClient.get<{ available: boolean }>(
      '/organizations/check-slug',
      { params: { slug, ...(excludeId ? { excludeId } : {}) } },
    );
    return data;
  },

  /** Public endpoint — no auth/membership required. Accepts UUID or slug. */
  getByIdOrSlug: async (idOrSlug: string): Promise<OrganizationResponse> => {
    if (UUID_RE.test(idOrSlug)) {
      const { data } = await httpClient.get<OrganizationResponse>(
        `/organizations/public/by-id/${idOrSlug}`,
      );
      return data;
    }
    const { data } = await httpClient.get<OrganizationResponse>(
      `/organizations/public/${idOrSlug}`,
    );
    return data;
  },

  /** Public endpoint — returns only PUBLISHED/LIVE/FINISHED events. */
  getEvents: async (
    orgId: string,
    filter: 'upcoming' | 'past' | 'all' = 'all',
  ): Promise<EventResponse[]> => {
    const { data } = await httpClient.get<EventResponse[]>(
      `/organizations/public/by-id/${orgId}/events`,
      { params: { filter } },
    );
    return data;
  },

  getStripeStatus: async (orgId: string): Promise<StripeAccountStatus> => {
    const { data } = await httpClient.get<StripeAccountStatus>(
      `/organizations/${orgId}/stripe`,
    );
    return data;
  },

  getLedger: async (orgId: string): Promise<OrganizationLedgerResponse> => {
    const { data } = await httpClient.get<OrganizationLedgerResponse>(
      `/organizations/${orgId}/ledger`,
    );
    return data;
  },

  withdrawLedgerBalance: async (orgId: string): Promise<OrganizationPayoutResult> => {
    const { data } = await httpClient.post<OrganizationPayoutResult>(
      `/organizations/${orgId}/ledger/withdraw`,
    );
    return data;
  },

  initiateStripeConnect: async (orgId: string): Promise<{ url: string }> => {
    const { data } = await httpClient.post<{ url: string }>(
      `/organizations/${orgId}/stripe/connect`,
    );
    return data;
  },

  // 404 → no subaccount yet.
  getAsaasSubaccount: async (orgId: string): Promise<AsaasSubaccountResponse | null> => {
    try {
      const { data } = await httpClient.get<AsaasSubaccountResponse>(
        `/organizations/${orgId}/asaas/subaccount`,
      );
      return data;
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) return null;
      throw err;
    }
  },

  createAsaasSubaccount: async (
    orgId: string,
    body: CreateAsaasSubaccountRequest,
  ): Promise<AsaasSubaccountResponse> => {
    const { data } = await httpClient.post<AsaasSubaccountResponse>(
      `/organizations/${orgId}/asaas/subaccount`,
      body,
    );
    return data;
  },

  getAnalytics: async (orgId: string, granularity: SalesGranularity): Promise<OrganizationAnalyticsResponse> => {
    const { data } = await httpClient.get<OrganizationAnalyticsResponse>(
      `/organizations/${orgId}/analytics`,
      { params: { granularity } },
    );
    return data;
  },
};
