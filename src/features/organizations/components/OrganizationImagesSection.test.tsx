import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('../services/organization.service', () => ({
  organizationService: { uploadLogo: vi.fn(), uploadBanner: vi.fn() },
}));

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OrganizationImagesSection } from './OrganizationImagesSection';
import { organizationService } from '../services/organization.service';
import type { OrganizationResponse } from '../types/organization.types';

const uploadLogo = vi.mocked(organizationService.uploadLogo);
const uploadBanner = vi.mocked(organizationService.uploadBanner);

const organization: OrganizationResponse = {
  id: 'org-1',
  name: 'Rockfest',
  slug: 'rockfest',
  ownerId: 'owner-1',
  status: 'ACTIVE',
  website: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  logoUrl: 'https://cdn.example.com/logo.png',
  bannerUrl: undefined,
};

function renderSection(canManage: boolean) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <OrganizationImagesSection organization={organization} canManage={canManage} />
    </QueryClientProvider>,
  );
}

function pickFile(label: string, file: File) {
  fireEvent.change(screen.getByLabelText(label), { target: { files: [file] } });
}

describe('OrganizationImagesSection', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the current logo and an empty banner placeholder', () => {
    renderSection(false);

    expect(screen.getByRole('img', { name: 'logoLabel' })).toHaveAttribute(
      'src',
      'https://cdn.example.com/logo.png',
    );
    expect(screen.queryByRole('img', { name: 'bannerLabel' })).not.toBeInTheDocument();
    expect(screen.getByText('imageEmpty')).toBeInTheDocument();
  });

  it('sends the chosen logo to the service and resolves with the updated organization', async () => {
    uploadLogo.mockResolvedValueOnce({ ...organization, logoUrl: 'https://cdn.example.com/new.png' });
    renderSection(true);
    const file = new File(['img'], 'new.png', { type: 'image/png' });

    pickFile('changeLogo', file);

    await waitFor(() => expect(uploadLogo).toHaveBeenCalledWith('org-1', file));
    expect(uploadBanner).not.toHaveBeenCalled();
  });

  it('sends the chosen banner through the banner upload', async () => {
    uploadBanner.mockResolvedValueOnce({ ...organization, bannerUrl: 'https://cdn.example.com/b.webp' });
    renderSection(true);
    const file = new File(['img'], 'b.webp', { type: 'image/webp' });

    pickFile('changeBanner', file);

    await waitFor(() => expect(uploadBanner).toHaveBeenCalledWith('org-1', file));
    expect(uploadLogo).not.toHaveBeenCalled();
  });

  it('rejects a non-image file on the client without calling the service', () => {
    renderSection(true);

    pickFile('changeLogo', new File(['pdf'], 'doc.pdf', { type: 'application/pdf' }));

    expect(screen.getByRole('alert')).toHaveTextContent('imageTypeInvalid');
    expect(uploadLogo).not.toHaveBeenCalled();
  });

  it('rejects an image above the size limit on the client', () => {
    renderSection(true);
    const tooBig = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.png', { type: 'image/png' });

    pickFile('changeBanner', tooBig);

    expect(screen.getByRole('alert')).toHaveTextContent('imageTooBig');
    expect(uploadBanner).not.toHaveBeenCalled();
  });

  it('shows a generic message when the server rejects the upload, never the raw API message', async () => {
    uploadLogo.mockRejectedValueOnce(new Error('ENOSPC: disk full /srv/uploads'));
    renderSection(true);

    pickFile('changeLogo', new File(['img'], 'a.png', { type: 'image/png' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('imageUploadFailed');
    expect(screen.queryByText(/ENOSPC/)).not.toBeInTheDocument();
  });

  it('hides the upload controls from members who cannot manage the organization', () => {
    renderSection(false);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('changeLogo')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('changeBanner')).not.toBeInTheDocument();
  });
});
