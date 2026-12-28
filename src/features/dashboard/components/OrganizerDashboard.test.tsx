import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '@live-show/i18n-messages/pt.json';

const state = vi.hoisted(() => ({
  events: undefined as unknown[] | undefined,
  eventsError: false,
  tickets: [{ id: 't1' }] as unknown[],
  signal: undefined as unknown,
  signalError: false,
  role: 'OWNER',
  viewers: { currentViewers: 0, hasCount: true },
}));
const refetch = vi.hoisted(() => vi.fn());

vi.mock('next/image', () => ({ default: () => null }));
vi.mock('@/features/events', () => ({
  useMyEventsQuery: () => ({ data: state.events, isLoading: false, isError: state.eventsError, refetch }),
  useListTicketProductsQuery: () => ({ data: state.tickets, isLoading: false, isError: false, refetch }),
}));
vi.mock('@/features/streams', () => ({
  useEventSignalQuery: () => ({ signal: state.signal, isLoading: false, isError: state.signalError, refetch }),
}));
vi.mock('@/features/streaming/hooks/use-viewer-count', () => ({ useViewerCount: () => state.viewers }));
vi.mock('@/features/organizations/queries/get-my-organizations', () => ({
  useMyOrganizationsQuery: () => ({ data: [{ id: 'org', role: state.role }] }),
}));
vi.mock('@/features/ad-partner/queries/use-ad-partnership', () => ({
  useAdPartnershipQuery: () => ({
    data: {
      status: 'NOT_ELIGIBLE', liveViews: 0, payingBuyers: 2, windowDays: 90, eligible: false, connectReady: true,
      thresholds: { minLiveViews: 1000, minPayingBuyers: 50 }, earnings: [], revenueShareRate: 0.5, reviewNote: null,
    },
    isLoading: false,
  }),
  useApplyForPartnershipMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/analytics/hooks/use-event-sales', () => ({
  useGetEventSalesQuery: () => ({
    data: { events: [{ eventId: 'rock', currency: 'BRL', totalOrders: 2, totalRevenue: 99.8 }] },
  }),
}));
const slot = (date: string, revenue: number) => ({ date, orders: revenue > 0 ? 1 : 0, revenue });
vi.mock('@/features/analytics/hooks/use-my-sales', () => ({
  useGetMySalesQuery: (granularity: string) => ({
    isLoading: false,
    data: [{
      currency: 'BRL', byEvent: [],
      summary: {
        // Seven months: the oldest is outside the 6-month window and must not count.
        data: granularity === 'day'
          ? [slot('2026-12-27', 0), slot('2026-12-28', 49.9)]
          : [slot('2026-06', 1000), slot('2026-07', 0), slot('2026-08', 100), slot('2026-09', 0), slot('2026-10', 239.8), slot('2026-11', 0), slot('2026-12', 299.8)],
      },
    }],
  }),
}));

import { OrganizerDashboard } from './OrganizerDashboard';

const DAY = 86_400_000;
const event = (id: string, title: string, status: string, startDay: number) => ({
  id, title, status, organizationId: 'org', category: 'MUSIC', format: 'LIVE', isFree: false, camerasCount: 2,
  description: 'Uma noite inteira de rock.', bannerUrl: '/b.jpg', thumbnailUrl: null, venue: 'Circo Voador', city: 'Rio de Janeiro',
  startsAt: new Date(Date.now() + startDay * DAY).toISOString(),
  endsAt: new Date(Date.now() + (startDay + 0.2) * DAY).toISOString(),
});
const camera = (id: string, over = {}) => ({ id, label: `Câmera ${id}`, ever: false, live: false, ...over });
const show = () =>
  render(<NextIntlClientProvider locale="pt" messages={messages}><OrganizerDashboard /></NextIntlClientProvider>);
const featured = () => within(screen.getByRole('region', { name: 'Evento em destaque' }));

describe('OrganizerDashboard', () => {
  beforeEach(() => {
    refetch.mockClear();
    Object.assign(state, {
      events: [event('rock', 'Noite de Rock', 'PUBLISHED', 1), event('acoustic', 'Show Acústico', 'DRAFT', -9), event('old', 'Aurora', 'FINISHED', -3)],
      eventsError: false, tickets: [{ id: 't1' }], signalError: false, role: 'OWNER',
      signal: { stream: 'ready', health: null, cameras: [camera('1'), camera('2', { ever: true })] },
    });
  });

  it('puts the next event on top with the next step as the main action', () => {
    show();
    expect(featured().getByRole('heading', { name: 'Noite de Rock' })).toBeInTheDocument();
    expect(featured().getByText(/^Amanhã/)).toBeInTheDocument();
    expect(featured().getByText('2 vendas')).toBeInTheDocument();
    expect(featured().getByText('1 de 2 testadas')).toBeInTheDocument();
    expect(featured().getByRole('link', { name: 'Conectar câmeras' })).toHaveAttribute('href', '/dashboard/streams?eventId=rock');
  });

  it('lists the other events by situation without repeating the featured one', () => {
    show();
    expect(screen.getAllByText('Noite de Rock')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Próximos/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Show Acústico' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Encerrados 1' }));
    expect(screen.getByRole('link', { name: 'Aurora' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Show Acústico' })).not.toBeInTheDocument();
  });

  it('says which camera of a live event lost the signal', () => {
    state.events = [event('rock', 'Noite de Rock', 'LIVE', 0)];
    state.signal = { stream: 'ready', health: 'OTIMA', cameras: [camera('1', { live: true }), camera('2')] };
    show();
    expect(featured().getByRole('heading', { name: 'Uma câmera está sem sinal' })).toBeInTheDocument();
    expect(featured().getAllByText('Sem sinal')).toHaveLength(1);
    expect(featured().getByText('Ótima')).toBeInTheDocument();
  });

  it('shows the audience only while live, and never a zero that was not counted', () => {
    state.viewers = { currentViewers: 1234, hasCount: true };
    const upcoming = show();
    expect(screen.queryByText(/assistindo agora/)).not.toBeInTheDocument();
    upcoming.unmount();
    state.events = [event('rock', 'Noite de Rock', 'LIVE', 0)];
    const live = show();
    expect(featured().getByText('1.234 pessoas assistindo agora')).toBeInTheDocument();
    live.unmount();
    state.viewers = { currentViewers: 0, hasCount: false };
    show();
    expect(screen.queryByText(/assistindo agora/)).not.toBeInTheDocument();
  });

  it('never reads a failed check as a camera without signal', () => {
    state.events = [event('rock', 'Noite de Rock', 'LIVE', 0)];
    state.signalError = true;
    show();
    expect(featured().queryByText('Sem sinal')).not.toBeInTheDocument();
    fireEvent.click(featured().getByRole('button', { name: 'Tentar de novo' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('gives a member who cannot manage the event no action that would be refused', () => {
    state.role = 'MEMBER';
    show();
    expect(featured().getAllByRole('link').map((l) => l.textContent)).toEqual(['Abrir evento']);
  });

  it('asks for the first event, or for the next one when all are over', () => {
    state.events = [];
    const { unmount } = show();
    expect(screen.getByRole('heading', { name: 'Crie seu primeiro evento' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Vendas' })).not.toBeInTheDocument();
    unmount();
    state.events = [event('old', 'Aurora', 'FINISHED', -3)];
    show();
    expect(screen.getByRole('heading', { name: 'Crie o próximo evento' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Seus eventos' })).toBeInTheDocument();
  });

  it('does not confuse a loading failure with having no events', () => {
    Object.assign(state, { events: undefined, eventsError: true });
    show();
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar seus eventos.');
    expect(screen.queryByText('Crie seu primeiro evento')).not.toBeInTheDocument();
  });

  it('adds up exactly the period on screen', () => {
    show();
    const total = () => screen.getByText('Receita').nextSibling?.textContent?.replace(/\s/g, ' ');
    expect(total()).toBe('R$ 49,90');
    fireEvent.click(screen.getByRole('button', { name: '6 meses' }));
    expect(total()).toBe('R$ 639,60');
  });

  it('says how far the organization is from the ad partnership', () => {
    show();
    expect(screen.getByText(/mais 48 compradores e 1\.000 visualizações ao vivo/)).toBeInTheDocument();
  });
});
