import { describe, it, expect, vi, beforeEach } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/http/client', () => ({ httpClient: { get, post } }));

import { organizationService } from './organization.service';
import type { AsaasSubaccountResponse, CreateAsaasSubaccountRequest } from '@live-show/api-contracts';

describe('organizationService my organizations', () => {
  beforeEach(() => vi.clearAllMocks());

  it('listMyOrganizations sends page, pageSize, filter and q to the paged endpoint', async () => {
    const body = { items: [], page: 2, pageSize: 20, total: 0 };
    get.mockResolvedValueOnce({ data: body });
    await expect(organizationService.listMyOrganizations({ page: 2, filter: 'invited', q: 'acme' })).resolves.toEqual(body);
    expect(get).toHaveBeenCalledWith('/organizations/mine/paged', {
      params: { page: 2, pageSize: 20, filter: 'invited', q: 'acme' },
    });
  });

  it('listMyOrganizations defaults to page 1 with no filter or search', async () => {
    get.mockResolvedValueOnce({ data: { items: [], page: 1, pageSize: 20, total: 0 } });
    await organizationService.listMyOrganizations();
    expect(get).toHaveBeenCalledWith('/organizations/mine/paged', {
      params: { page: 1, pageSize: 20, filter: undefined, q: undefined },
    });
  });

  it('getMyOrganizationsSummary reads the summary endpoint', async () => {
    const summary = {
      counts: { all: 3, owned: 2, invited: 1, archived: 0 },
      totals: { activeEventsCount: 4, memberCount: 9, salesThisMonth: [] },
    };
    get.mockResolvedValueOnce({ data: summary });
    await expect(organizationService.getMyOrganizationsSummary()).resolves.toEqual(summary);
    expect(get).toHaveBeenCalledWith('/organizations/mine/summary');
  });
});

describe('organizationService image upload', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uploadLogo posts the file as multipart field "file" to the logo route', async () => {
    const org = { id: 'org-1', logoUrl: 'https://cdn.example.com/logo.png' };
    post.mockResolvedValueOnce({ data: org });
    const file = new File(['x'], 'logo.png', { type: 'image/png' });

    await expect(organizationService.uploadLogo('org-1', file)).resolves.toEqual(org);

    expect(post).toHaveBeenCalledTimes(1);
    const [url, body, config] = post.mock.calls[0] as [string, FormData, { headers: Record<string, string> }];
    expect(url).toBe('/organizations/org-1/logo');
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('file')).toBe(file);
    // The client default is application/json; without this override the multer
    // route sees no multipart body and answers "File is required".
    expect(config.headers['Content-Type']).toBe('multipart/form-data');
  });

  it('uploadBanner posts to the banner route', async () => {
    post.mockResolvedValueOnce({ data: { id: 'org-1' } });
    const file = new File(['x'], 'banner.webp', { type: 'image/webp' });

    await organizationService.uploadBanner('org-1', file);

    expect(post.mock.calls[0][0]).toBe('/organizations/org-1/banner');
  });
});

describe('organizationService Asaas subaccount', () => {
  beforeEach(() => vi.clearAllMocks());

  const response: AsaasSubaccountResponse = {
    status: 'ACTIVE',
    walletIdMasked: '••••9f3a',
    createdAt: '2026-09-19T00:00:00.000Z',
  };

  it('getAsaasSubaccount returns the data on success', async () => {
    get.mockResolvedValueOnce({ data: response });
    await expect(organizationService.getAsaasSubaccount('org-1')).resolves.toBe(response);
    expect(get).toHaveBeenCalledWith('/organizations/org-1/asaas/subaccount');
  });

  it('getAsaasSubaccount resolves null on a 404 (no subaccount yet)', async () => {
    get.mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } });
    await expect(organizationService.getAsaasSubaccount('org-1')).resolves.toBeNull();
  });

  it('getAsaasSubaccount rethrows any other error', async () => {
    const err = { isAxiosError: true, response: { status: 500 } };
    get.mockRejectedValueOnce(err);
    await expect(organizationService.getAsaasSubaccount('org-1')).rejects.toBe(err);
  });

  it('createAsaasSubaccount posts the body to the org subaccount endpoint', async () => {
    const body: CreateAsaasSubaccountRequest = {
      name: 'Produtora X',
      email: 'fin@x.io',
      cpfCnpj: '12345678000195',
      companyType: 'LIMITED',
      mobilePhone: '11999999999',
      address: 'Rua A',
      addressNumber: '10',
      province: 'Centro',
      postalCode: '01000000',
      incomeValue: 50000,
    };
    post.mockResolvedValueOnce({ data: { ...response, status: 'PENDING_APPROVAL' } });
    await organizationService.createAsaasSubaccount('org-1', body);
    expect(post).toHaveBeenCalledWith('/organizations/org-1/asaas/subaccount', body);
  });
});
