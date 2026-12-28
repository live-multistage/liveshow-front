import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'pt',
}));
vi.mock('../hooks/use-artists', () => ({ useArtist: vi.fn(), useArtistEvents: vi.fn() }));
vi.mock('@/features/follows', () => ({ FollowButton: () => null }));
const trackMock = vi.fn();
vi.mock('@/lib/analytics/tracking', () => ({ useAnalytics: () => ({ track: trackMock }) }));
vi.mock('@/features/wishlist/components/WishlistButton', () => ({ WishlistButton: () => null }));

import { render, screen } from '@testing-library/react';
import type { ArtistResponse } from '@live-show/api-contracts';
import type { EventResponse } from '@/features/events/types/event.types';
import { ArtistPublicPage } from './ArtistPublicPage';
import { useArtist, useArtistEvents } from '../hooks/use-artists';

const asMock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

function withArtist(overrides: Partial<ArtistResponse> = {}, events: Partial<EventResponse>[] = []) {
  const artist: ArtistResponse = { id: 'a1', slug: 'anitta', name: 'Anitta', status: 'ACTIVE', ...overrides };
  asMock(useArtist).mockReturnValue({ data: artist, isLoading: false, isError: false });
  asMock(useArtistEvents).mockReturnValue({ data: { items: events }, isLoading: false });
}

describe('ArtistPublicPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the trending badge when the API marks the artist TRENDING', () => {
    withArtist({ badges: ['TRENDING'] });
    render(<ArtistPublicPage slugOrId="anitta" />);
    expect(screen.getByText('badges.trending')).toBeInTheDocument();
  });

  it.each([
    ['an empty badge list', { badges: [] }],
    ['an API that does not send badges yet', {}],
  ])('shows no badge for %s', (_label, overrides) => {
    withArtist(overrides);
    render(<ArtistPublicPage slugOrId="anitta" />);
    expect(screen.queryByText('badges.trending')).not.toBeInTheDocument();
  });

  it('tracks one artist view', () => {
    withArtist();
    render(<ArtistPublicPage slugOrId="anitta" />);
    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith('artist_viewed', { artistId: 'a1' });
  });

  it('does not track while the artist is still loading', () => {
    asMock(useArtist).mockReturnValue({ data: undefined, isLoading: true, isError: false });
    asMock(useArtistEvents).mockReturnValue({ data: undefined, isLoading: true });
    render(<ArtistPublicPage slugOrId="anitta" />);
    expect(trackMock).not.toHaveBeenCalled();
  });
});

const EVENT = {
  id: 'e1',
  slug: 'noite-de-verao',
  title: 'Noite de verão',
  category: 'MUSIC',
  status: 'PUBLISHED',
  startsAt: '2099-01-10T23:00:00.000Z',
  endsAt: '2099-01-11T02:00:00.000Z',
} as EventResponse;

describe('ArtistPublicPage events', () => {
  it('sells the next event, and keeps the past ones apart', () => {
    withArtist({}, [
      EVENT,
      { ...EVENT, id: 'e2', title: 'Outra data', startsAt: '2099-03-10T23:00:00.000Z' },
      { ...EVENT, id: 'e3', title: 'Já foi', status: 'FINISHED', startsAt: '2020-01-10T23:00:00.000Z' },
    ]);
    render(<ArtistPublicPage slugOrId="anitta" />);

    expect(screen.getByRole('heading', { name: 'Noite de verão' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'viewEvent' })).toHaveAttribute('href', '/events/noite-de-verao');
    expect(screen.getByRole('heading', { name: 'alsoIn' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'pastEvents' })).toBeInTheDocument();
  });

  it('sends to the player when the artist is live', () => {
    withArtist({}, [{ ...EVENT, status: 'LIVE' }]);
    render(<ArtistPublicPage slugOrId="anitta" />);
    expect(screen.getByRole('link', { name: 'watch' })).toHaveAttribute('href', '/watch/e1');
  });

  it('says there is nothing scheduled instead of leaving a hole', () => {
    withArtist();
    render(<ArtistPublicPage slugOrId="anitta" />);
    expect(screen.getByText('noEvents')).toBeInTheDocument();
  });
});
