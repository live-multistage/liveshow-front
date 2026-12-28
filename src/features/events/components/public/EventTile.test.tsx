import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventTile } from './EventTile';
import type { Camera, Show } from '../../types/show';
import { eventHref } from '../../utils/slug';
import { watchPath } from '@/features/streaming/utils/watch-route';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
  useLocale: () => 'pt',
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
vi.mock('@/features/wishlist/components/WishlistButton', () => ({ WishlistButton: () => null }));
const track = vi.fn();
vi.mock('@/lib/analytics/tracking', () => ({ useAnalytics: () => ({ track }) }));

const cameras = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `c${i}` }) as Camera);

function makeShow(overrides: Partial<Show> = {}): Show {
  return {
    id: 'evt-1',
    title: 'Festival Sol Nascente',
    artist: '',
    category: 'Música',
    venue: 'Parque Ibirapuera',
    city: 'São Paulo',
    country: 'Brasil',
    date: '2027-01-23',
    time: '20:00',
    duration: '2h',
    image: 'https://example.com/img.jpg',
    price: 39.9,
    currency: 'BRL',
    isLive: false,
    hasReplay: false,
    cameras: cameras(1),
    description: '',
    tags: [],
    ...overrides,
  };
}

describe('EventTile', () => {
  beforeEach(() => track.mockClear());

  it('is a single link to the event, with date, place and price in plain text', () => {
    const show = makeShow();
    render(<EventTile show={show} />);

    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: show.title })).toHaveAttribute('href', eventHref(show));
    expect(screen.getByText('sáb., 23 jan, 20:00')).toBeInTheDocument();
    expect(screen.getByText('Parque Ibirapuera, São Paulo')).toBeInTheDocument();
    expect(screen.getByText(/^R\$\s39,90$/)).toBeInTheDocument();
  });

  it('says "from" only when prices vary', () => {
    render(<EventTile show={makeShow({ priceRange: { min: 39.9, max: 79.9 } })} />);
    expect(screen.getByText(/^priceFrom R\$\s39,90$/)).toBeInTheDocument();
  });

  it('never calls an event without tickets free', () => {
    const { rerender } = render(<EventTile show={makeShow({ price: undefined })} />);
    expect(screen.getByText('ticketsSoon')).toBeInTheDocument();
    expect(screen.queryByText('Grátis')).not.toBeInTheDocument();
    rerender(<EventTile show={makeShow({ price: undefined, hasReplay: true })} />);
    expect(screen.queryByText('ticketsSoon')).not.toBeInTheDocument();
    rerender(<EventTile show={makeShow({ price: 0 })} />);
    expect(screen.getByText('Grátis')).toBeInTheDocument();
  });

  it('counts cameras only when there is more than one to pick from', () => {
    const { rerender } = render(<EventTile show={makeShow()} />);
    expect(screen.queryByText(/^cameras/)).not.toBeInTheDocument();
    rerender(<EventTile show={makeShow({ cameras: cameras(3) })} />);
    expect(screen.getByText('cameras 3')).toBeInTheDocument();
  });

  it('dates a replay with its year', () => {
    render(<EventTile show={makeShow({ hasReplay: true, date: '2026-03-07' })} />);
    expect(screen.getByText('replay')).toBeInTheDocument();
    expect(screen.getByText('sáb., 7 mar. 2026, 20:00')).toBeInTheDocument();
  });

  it('shows how much is left to watch instead of the cameras', () => {
    render(
      <EventTile
        show={makeShow({ cameras: cameras(3) })}
        progress={{ positionSeconds: 600, durationSeconds: 3600 }}
      />,
    );
    expect(screen.getByRole('progressbar', { name: 'remaining 50' })).toHaveAttribute('aria-valuenow', '17');
    expect(screen.queryByText(/^cameras/)).not.toBeInTheDocument();
  });

  it('reports the click with its listing and position', async () => {
    render(<EventTile show={makeShow()} list="home:recommended" position={2} />);
    await userEvent.click(screen.getByRole('link'));
    expect(track).toHaveBeenCalledWith('event_clicked', {
      eventId: 'evt-1', list: 'home:recommended', position: 2,
    });
  });

  describe('live', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      // 22:30 in São Paulo, already the 24th in UTC.
      vi.setSystemTime(new Date('2027-01-24T01:30:00Z'));
    });
    afterEach(() => vi.useRealTimers());

    it('offers to watch right away and says when it started', () => {
      render(<EventTile show={makeShow({ isLive: true })} />);
      expect(screen.getByText('live')).toBeInTheDocument();
      expect(screen.getByText('startedAt 20:00')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'watch: Festival Sol Nascente' })).toHaveAttribute(
        'href',
        watchPath('evt-1'),
      );
      expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
    });

    it('gives the date when it has been on since another day', () => {
      render(<EventTile show={makeShow({ isLive: true, date: '2027-01-22' })} />);
      expect(screen.getByText('sex., 22 jan, 20:00')).toBeInTheDocument();
    });
  });
});
