import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'pt-BR',
}));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const useWishlistQuery = vi.fn();
vi.mock('../queries/get-wishlist', () => ({
  useWishlistQuery: () => useWishlistQuery(),
}));

const useAuth = vi.fn(() => ({ isLoading: false }));
vi.mock('@/features/account/hooks/use-auth', () => ({ useAuth: () => useAuth() }));

vi.mock('@/features/events/queries/use-lineup', () => ({ useLineup: () => [] }));
vi.mock('@/features/events/components/public/LineupStage', () => ({
  LineupStage: ({ children }: { children: React.ReactNode }) => <div data-testid="empty">{children}</div>,
}));

vi.mock('./WishlistButton', () => ({
  WishlistButton: ({ eventId }: { eventId: string }) => (
    <button type="button">wishlist-{eventId}</button>
  ),
}));

import { render, screen, fireEvent } from '@testing-library/react';
import { WishlistPageContent } from './WishlistPageContent';
import type { WishlistItem } from '../types/wishlist.types';

const LIVE_ITEM: WishlistItem = {
  id: 'ev-live',
  title: 'Rock in Rio',
  status: 'LIVE',
  startsAt: '2026-01-01T20:00:00.000Z',
  endsAt: '2026-01-01T22:00:00.000Z',
  thumbnailUrl: null,
  bannerUrl: null,
  venue: null,
  city: null,
  savedAt: '2026-01-01T10:00:00.000Z',
};

const FINISHED_ITEM: WishlistItem = {
  ...LIVE_ITEM,
  id: 'ev-finished',
  title: 'Show Encerrado',
  status: 'FINISHED',
  startsAt: '2020-01-01T20:00:00.000Z',
  endsAt: '2020-01-01T22:00:00.000Z',
};

const UPCOMING_ITEM: WishlistItem = {
  ...LIVE_ITEM,
  id: 'ev-upcoming',
  title: 'Show Futuro',
  status: 'SCHEDULED',
  startsAt: '2099-01-01T20:00:00.000Z',
  endsAt: '2099-01-01T22:00:00.000Z',
};

function wishlistState(overrides: Record<string, unknown> = {}) {
  useWishlistQuery.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides,
  });
}

beforeEach(() => {
  useWishlistQuery.mockReset();
  useAuth.mockReturnValue({ isLoading: false });
});

describe('WishlistPageContent', () => {
  it('puts what is on air first and what is over last, each with its own heart', () => {
    wishlistState({ data: [FINISHED_ITEM, UPCOMING_ITEM, LIVE_ITEM] });
    render(<WishlistPageContent />);

    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Rock in Rio',
      'Show Futuro',
      'Show Encerrado',
    ]);
    expect(screen.getByRole('link', { name: /Rock in Rio/ })).toHaveAttribute('href', '/events/ev-live');
    expect(screen.getByText('wishlist-ev-live')).toBeInTheDocument();
    expect(screen.getByText('over')).toBeInTheDocument();
  });

  it.each([
    ['no ticket on sale yet', {}, 'ticketsSoon'],
    ['a free event', { isFree: true }, 'free'],
    ['one price', { priceFromCents: 5000, priceToCents: 5000 }, /50,00/],
    ['a price range', { priceFromCents: 5000, priceToCents: 9000 }, 'priceFrom'],
  ])('tells the price of %s', (_label, price, text) => {
    wishlistState({ data: [{ ...UPCOMING_ITEM, ...price }] });
    render(<WishlistPageContent />);

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('explains the heart and leads to the lineup when nothing is saved', () => {
    wishlistState({ data: [] });
    render(<WishlistPageContent />);

    expect(screen.getByText('empty.title')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'seeLineup' })).toHaveAttribute('href', '/events');
  });

  it('waits for the session before saying nothing is saved', () => {
    useAuth.mockReturnValue({ isLoading: true });
    wishlistState();
    render(<WishlistPageContent />);

    expect(screen.queryByTestId('empty')).not.toBeInTheDocument();
    expect(screen.queryByText('loadError')).not.toBeInTheDocument();
  });

  /**
   * Falha de carregamento NÃO pode virar o estado vazio: dizer "você não
   * salvou nada" a quem teve a rede falhar é uma mentira.
   */
  it('reports a load failure as an error, never as an empty list', () => {
    const refetch = vi.fn();
    wishlistState({ isError: true, refetch });
    render(<WishlistPageContent />);

    expect(screen.getByRole('alert')).toHaveTextContent('loadError');
    expect(screen.queryByTestId('empty')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'retry' }));
    expect(refetch).toHaveBeenCalled();
  });
});
