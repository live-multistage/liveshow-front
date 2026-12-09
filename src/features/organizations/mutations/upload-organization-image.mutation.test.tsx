import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/organization.service', () => ({
  organizationService: { uploadLogo: vi.fn(), uploadBanner: vi.fn() },
}));

import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useUploadOrganizationImageMutation } from './upload-organization-image.mutation';
import { organizationKey } from '../hooks/use-organizations';
import { organizationService } from '../services/organization.service';
import type { OrganizationResponse } from '../types/organization.types';

const uploadBanner = vi.mocked(organizationService.uploadBanner);

const ORG_ID = 'org-1';

function org(bannerUrl: string | undefined): OrganizationResponse {
  return {
    id: ORG_ID,
    name: 'Rockfest',
    slug: 'rockfest',
    ownerId: 'owner-1',
    status: 'ACTIVE',
    website: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    bannerUrl,
  };
}

describe('useUploadOrganizationImageMutation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('puts the organization returned by the upload into the cache, so the settings preview shows the new image at once', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(organizationKey(ORG_ID), org('https://cdn.example.com/old.png'));
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const newBanner = 'https://cdn.example.com/new.webp';
    uploadBanner.mockResolvedValueOnce(org(newBanner));
    const { result } = renderHook(() => useUploadOrganizationImageMutation(ORG_ID), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ kind: 'banner', file: new File(['x'], 'b.webp', { type: 'image/webp' }) });
    });

    await waitFor(() =>
      expect(client.getQueryData<OrganizationResponse>(organizationKey(ORG_ID))?.bannerUrl).toBe(newBanner),
    );
  });

  it('does not mark the single-organization query stale, so a cached pre-upload copy cannot refetch over the new image', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(organizationKey(ORG_ID), org('https://cdn.example.com/old.png'));
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    uploadBanner.mockResolvedValueOnce(org('https://cdn.example.com/new.webp'));
    const { result } = renderHook(() => useUploadOrganizationImageMutation(ORG_ID), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ kind: 'banner', file: new File(['x'], 'b.webp', { type: 'image/webp' }) });
    });

    expect(client.getQueryState(organizationKey(ORG_ID))?.isInvalidated).toBe(false);
  });
});
