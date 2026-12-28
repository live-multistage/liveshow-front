import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ArtistListItem } from '@live-show/api-contracts';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
  useLocale: () => 'pt',
}));
const useArtists = vi.fn();
vi.mock('../hooks/use-artists', () => ({ useArtists: () => useArtists() }));

import { ArtistsListPage } from './ArtistsListPage';

const artist = (name: string, over: Partial<ArtistListItem> = {}) =>
  ({ id: name, slug: name.toLowerCase(), name, imageUrl: null, ...over }) as ArtistListItem;

const LIVE = artist('Ana', {
  nextEvent: { title: 'Verão', slug: 'verao', startsAt: '2099-01-10T23:00:00.000Z', isLive: true, imageUrl: null },
});
const IDLE = artist('Beto', { genres: ['Jazz'] });

const render4 = () => {
  useArtists.mockReturnValue({ data: { items: [LIVE, IDLE, artist('Caio'), artist('Duda')] } });
  render(<ArtistsListPage />);
};

describe('ArtistsListPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('tells what each artist has next', () => {
    useArtists.mockReturnValue({ data: { items: [LIVE, IDLE] } });
    render(<ArtistsListPage />);

    expect(screen.getByRole('link', { name: /Ana/ })).toHaveAttribute('href', '/artists/ana');
    expect(screen.getByText('liveIn:{"event":"Verão"}')).toBeInTheDocument();
    expect(screen.getByText('noEvents')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('searches by genre once there are enough artists', () => {
    render4();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'jazz' } });

    expect(screen.getByText('Beto')).toBeInTheDocument();
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
  });

  it('says when nothing matches', () => {
    render4();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } });
    expect(screen.getByText('noneFound')).toBeInTheDocument();
  });
});
