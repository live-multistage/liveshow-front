import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ExternalArtistSearchModal } from './ExternalArtistSearchModal';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const mocks = vi.hoisted(() => ({ creating: false }));

vi.mock('../hooks/use-artists', () => ({
  useExternalArtistSearch: () => ({
    isFetching: false,
    data: {
      localMatches: [],
      candidates: [{ source: 'spotify', externalId: 'sp-1', name: 'Banda X', genres: [] }],
    },
  }),
}));

vi.mock('../mutations/artist.mutations', () => ({
  useCreateArtistFromExternalMutation: () => ({
    mutateAsync: vi.fn(),
    isPending: mocks.creating,
  }),
  useInviteArtistMutation: () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

describe('ExternalArtistSearchModal — create feedback', () => {
  beforeEach(() => {
    mocks.creating = false;
  });

  it('marks the create-and-invite button busy and disabled while the artist is being created', async () => {
    const user = userEvent.setup();
    mocks.creating = true;
    render(
      <ExternalArtistSearchModal
        eventId="evt-1"
        initialQuery="banda"
        open
        onClose={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Adicionar' }));

    const create = screen.getByRole('button', { name: /Criando/ });
    expect(create).toHaveAttribute('aria-busy', 'true');
    expect(create).toBeDisabled();
  });
});
