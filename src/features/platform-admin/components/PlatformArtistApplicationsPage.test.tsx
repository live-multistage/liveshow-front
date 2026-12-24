import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlatformArtistApplicationsPage } from './PlatformArtistApplicationsPage';
import { useArtistApplicationsQuery } from '../queries/get-artist-applications';
import { useApproveArtistApplicationMutation } from '../mutations/approve-artist-application.mutation';
import { useRejectArtistApplicationMutation } from '../mutations/reject-artist-application.mutation';
import type { ArtistApplicationAdmin } from '../types/platform-admin.types';

vi.mock('../queries/get-artist-applications', () => ({ useArtistApplicationsQuery: vi.fn() }));
vi.mock('../mutations/approve-artist-application.mutation', () => ({ useApproveArtistApplicationMutation: vi.fn() }));
vi.mock('../mutations/reject-artist-application.mutation', () => ({ useRejectArtistApplicationMutation: vi.fn() }));

const mockedQuery = vi.mocked(useArtistApplicationsQuery);
const mockedApprove = vi.mocked(useApproveArtistApplicationMutation);
const mockedReject = vi.mocked(useRejectArtistApplicationMutation);

const application = {
  id: 'art-app-1',
  userId: 'user-art',
  artistName: 'Banda Fantasma',
  socialLink: 'https://instagram.com/fantasma',
  genres: ['ROCK'],
  about: 'Banda autoral.',
  spamScore: 10,
  reviewFlags: [],
  status: 'PENDING',
  rejectionReason: null,
} as unknown as ArtistApplicationAdmin;

function stubMutation<T>(isPending = false): T {
  return { mutate: vi.fn(), isPending, error: null } as unknown as T;
}

describe('PlatformArtistApplicationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedQuery.mockReturnValue({ data: [application], isLoading: false } as unknown as ReturnType<typeof useArtistApplicationsQuery>);
  });

  it('keeps Aprovar busy and disabled while the approval is sending', () => {
    mockedApprove.mockReturnValue(stubMutation<ReturnType<typeof useApproveArtistApplicationMutation>>(true));
    mockedReject.mockReturnValue(stubMutation<ReturnType<typeof useRejectArtistApplicationMutation>>());

    render(<PlatformArtistApplicationsPage />);

    const approve = screen.getByRole('button', { name: '…' });
    expect(approve).toHaveAttribute('aria-busy', 'true');
    expect(approve).toBeDisabled();
  });

  it('keeps Confirmar recusa busy and disabled while the rejection is sending', async () => {
    mockedApprove.mockReturnValue(stubMutation<ReturnType<typeof useApproveArtistApplicationMutation>>());
    mockedReject.mockReturnValue(stubMutation<ReturnType<typeof useRejectArtistApplicationMutation>>());
    const user = userEvent.setup();

    render(<PlatformArtistApplicationsPage />);
    await user.click(screen.getByRole('button', { name: 'Recusar' }));
    // Set the pending state after the reason box opens: busy disables Recusar.
    mockedReject.mockReturnValue(stubMutation<ReturnType<typeof useRejectArtistApplicationMutation>>(true));
    await user.type(screen.getByLabelText('Motivo da recusa'), 'Spam');

    const confirm = screen.getByRole('button', { name: '…' });
    expect(confirm).toHaveAttribute('aria-busy', 'true');
    expect(confirm).toBeDisabled();
  });
});
