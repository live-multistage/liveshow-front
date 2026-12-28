import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LiveNoAccess } from './LiveNoAccess';

const mockState = vi.hoisted(() => ({
  tickets: undefined as Array<{ price: number; currency: string }> | undefined,
}));

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/navigation', () => ({ usePathname: () => '/live/evt-1' }));
vi.mock('@/shared/components/Navbar', () => ({ Navbar: () => null }));
vi.mock('@/features/events', () => ({
  useGetEventQuery: () => ({ data: undefined }),
  useListTicketProductsQuery: () => ({ data: mockState.tickets }),
  formatPrice: () => 'R$ 100',
  formatPriceRange: () => 'R$ 100',
  formatDate: () => '',
  formatDuration: () => '',
}));
vi.mock('../hooks/use-viewer-count', () => ({ useViewerCount: () => ({ currentViewers: 0 }) }));

const mockTrack = vi.hoisted(() => vi.fn());
vi.mock('@/lib/analytics/tracking', () => ({ useAnalytics: () => ({ track: mockTrack }) }));

describe('LiveNoAccess', () => {
  it('tracks player_opened with hasAccess:false, mode:live once on mount', () => {
    render(<LiveNoAccess eventId="evt-1" eventTitle="Show" isLoggedIn={false} />);
    expect(mockTrack).toHaveBeenCalledWith('player_opened', { eventId: 'evt-1', mode: 'live', hasAccess: false });
    expect(mockTrack).toHaveBeenCalledTimes(1);
  });

  it('keeps the buy and login actions as links to the same hrefs', () => {
    render(<LiveNoAccess eventId="evt-1" eventTitle="Show" isLoggedIn={false} />);

    expect(screen.getByRole('link', { name: 'buyTicket' })).toHaveAttribute('href', '/events/evt-1');
    expect(screen.getByRole('link', { name: 'login' })).toHaveAttribute(
      'href',
      `/login?redirect=${encodeURIComponent('/live/evt-1')}`,
    );
  });

  it('keeps the view-tickets action as a link when a price is shown', () => {
    mockState.tickets = [{ price: 100, currency: 'BRL' }];
    render(<LiveNoAccess eventId="evt-1" eventTitle="Show" isLoggedIn />);

    expect(screen.getByRole('link', { name: 'viewTickets' })).toHaveAttribute('href', '/events/evt-1');
    mockState.tickets = undefined;
  });
});
