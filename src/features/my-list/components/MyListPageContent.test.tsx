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

const useAuth = vi.fn(() => ({ isLoggedIn: true, isLoading: false }));
vi.mock('@/features/account/hooks/use-auth', () => ({ useAuth: () => useAuth() }));

// Progresso tem suíte própria; aqui o default é "ninguém começou nada", e os
// testes que precisam de progresso sobrescrevem.
const usePlaybackProgressQuery = vi.fn(() => ({ data: [] }));
vi.mock('@/features/playback-progress', () => ({
  usePlaybackProgressQuery: () => usePlaybackProgressQuery(),
}));

const useAccessibleEventsQuery = vi.fn();
vi.mock('../queries/get-accessible-events', () => ({
  useAccessibleEventsQuery: () => useAccessibleEventsQuery(),
}));

// O mural tem suíte própria; aqui só importa quando ele aparece.
vi.mock('@/features/events', () => ({
  useLineup: () => [],
  LineupStage: ({ title, list, children }: { title: string; list: string; children: React.ReactNode }) => (
    <div data-testid="empty" data-list={list}>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

const useFollowListQuery = vi.fn();
vi.mock('@/features/follows', () => ({
  FollowingList: () => <div data-testid="following-list" />,
  useFollowListQuery: (type: string) => useFollowListQuery(type),
}));

import { render, screen, fireEvent } from '@testing-library/react';
import { MyListPageContent } from './MyListPageContent';
import type { AccessibleEvent } from '../types/my-list.types';

const EVENT: AccessibleEvent = {
  id: 'ev-1',
  title: 'Rock in Rio',
  status: 'LIVE',
  startsAt: '2026-01-01T20:00:00.000Z',
  endsAt: '2026-01-01T22:00:00.000Z',
  thumbnailUrl: null,
  bannerUrl: null,
  venue: null,
  city: null,
  capabilities: ['LIVE_VIEW'],
  canWatchLive: true,
  canWatchReplay: false,
};

function state(overrides: Record<string, unknown> = {}) {
  useAccessibleEventsQuery.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides,
  });
}

const UPCOMING: AccessibleEvent = {
  ...EVENT,
  id: 'ev-soon',
  title: 'Futuro Próximo',
  status: 'PUBLISHED',
  startsAt: '2099-01-01T20:00:00.000Z',
  endsAt: '2099-01-01T22:00:00.000Z',
  canWatchLive: true,
};
const LATER: AccessibleEvent = { ...UPCOMING, id: 'ev-later', title: 'Mais Tarde', startsAt: '2099-02-01T20:00:00.000Z' };
const REPLAY: AccessibleEvent = {
  ...EVENT,
  id: 'ev-replay',
  title: 'Já Gravado',
  status: 'FINISHED',
  canWatchLive: false,
  canWatchReplay: true,
};
const PAST: AccessibleEvent = { ...REPLAY, id: 'ev-past', title: 'Sem Gravação', canWatchReplay: false };

beforeEach(() => {
  useAccessibleEventsQuery.mockReset();
  useAuth.mockReturnValue({ isLoggedIn: true, isLoading: false });
  useFollowListQuery.mockReturnValue({ data: [] });
  usePlaybackProgressQuery.mockReturnValue({ data: [] });
});

const filter = (name: string) => screen.queryByRole('button', { name: new RegExp(`^(filters\\.)?${name}`) });

describe('MyListPageContent', () => {
  it('leads with what is live, straight to the player', () => {
    state({ data: [UPCOMING, EVENT] });
    render(<MyListPageContent />);

    expect(screen.getByRole('heading', { level: 2, name: 'Rock in Rio' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'watchLive' })).toHaveAttribute('href', '/watch/ev-1');
    expect(screen.getByRole('heading', { level: 3, name: 'Futuro Próximo' })).toBeInTheDocument();
  });

  it('does not repeat the lead below it, but still finds it by search', () => {
    state({ data: [UPCOMING, LATER] });
    render(<MyListPageContent />);

    expect(screen.getAllByText('Futuro Próximo')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 3, name: 'Mais Tarde' })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'próximo' } });
    expect(screen.getByRole('heading', { level: 3, name: 'Futuro Próximo' })).toBeInTheDocument();
    expect(screen.queryByText('Mais Tarde')).not.toBeInTheDocument();
  });

  it('says why a past event has nothing to watch', () => {
    state({ data: [REPLAY, PAST] });
    render(<MyListPageContent />);

    expect(screen.getByRole('link', { name: 'watchReplay' })).toBeInTheDocument();
    expect(screen.getByText('Sem Gravação')).toBeInTheDocument();
    expect(screen.getByText('noReplay')).toBeInTheDocument();
  });

  it('offers only the filters that hold something', () => {
    state({ data: [UPCOMING, LATER, PAST] });
    render(<MyListPageContent />);

    expect(filter('upcoming')).toBeInTheDocument();
    expect(filter('past')).toBeInTheDocument();
    expect(filter('live')).not.toBeInTheDocument();
    expect(filter('replays')).not.toBeInTheDocument();
    expect(filter('tab')).not.toBeInTheDocument();

    fireEvent.click(filter('past')!);
    expect(screen.queryByRole('heading', { level: 3, name: 'Mais Tarde' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Sem Gravação' })).toBeInTheDocument();
  });

  it('waits for the session before saying the list is empty', () => {
    useAuth.mockReturnValue({ isLoggedIn: false, isLoading: true });
    state();
    render(<MyListPageContent />);

    expect(screen.queryByTestId('empty')).not.toBeInTheDocument();
    expect(screen.queryByText('loadError')).not.toBeInTheDocument();
  });

  it('invites to the lineup when the list is genuinely empty', () => {
    state({ data: [] });
    render(<MyListPageContent />);

    expect(screen.getByTestId('empty')).toHaveAttribute('data-list', 'my_list');
    expect(screen.getByText('empty.title')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'seeLineup' })).toHaveAttribute('href', '/events');
    expect(screen.queryByTestId('following-list')).not.toBeInTheDocument();
  });

  it('still shows who the person follows when there is no event', () => {
    useFollowListQuery.mockReturnValue({ data: [{ id: 'f-1' }] });
    state({ data: [] });
    render(<MyListPageContent />);

    expect(screen.getByTestId('following-list')).toBeInTheDocument();
  });

  /**
   * Falha de carregamento NÃO pode virar o estado vazio: dizer "você não tem
   * nenhum evento" a quem tem, porque a rede caiu, é uma mentira — e o usuário
   * não teria como saber que era só tentar de novo.
   */
  it('reports a load failure as an error, never as an empty list', () => {
    const refetch = vi.fn();
    state({ isError: true, refetch });
    render(<MyListPageContent />);

    expect(screen.getByRole('alert')).toHaveTextContent('loadError');
    expect(screen.queryByTestId('empty')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'retry' }));
    expect(refetch).toHaveBeenCalled();
  });

  /** Vazio POR BUSCA não é vazio de conta. */
  it('says nothing matched, not that the list is empty, when a search finds nothing', () => {
    state({ data: [EVENT] });
    render(<MyListPageContent />);

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } });

    expect(screen.getByText('noResults')).toBeInTheDocument();
    expect(screen.queryByTestId('empty')).not.toBeInTheDocument();
  });

  it('swaps the events for who the person follows, and searching brings them back', () => {
    useFollowListQuery.mockReturnValue({ data: [{ id: 'f-1' }] });
    state({ data: [UPCOMING, LATER] });
    render(<MyListPageContent />);

    fireEvent.click(filter('tab')!);
    expect(screen.getByTestId('following-list')).toBeInTheDocument();
    expect(screen.queryByText('Mais Tarde')).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'tarde' } });
    expect(screen.queryByTestId('following-list')).not.toBeInTheDocument();
    expect(screen.getByText('Mais Tarde')).toBeInTheDocument();
  });
});
