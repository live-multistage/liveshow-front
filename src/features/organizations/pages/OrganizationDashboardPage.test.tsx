import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock('@/features/collaborations', () => ({ CollaborationInvitesCard: () => null }));
vi.mock('../components/OrganizationHeader', () => ({ OrganizationHeader: () => null }));
vi.mock('../hooks/use-organization-members', () => ({
  useOrganizationMembers: () => ({ data: [] }),
}));
vi.mock('../hooks/use-organizations', () => ({
  useOrganization: () => ({
    data: { id: 'org-1', name: 'Rock Fest', description: null, createdAt: '2025-01-01T00:00:00Z' },
    isLoading: false,
    isError: false,
  }),
  useOrganizationEvents: vi.fn(),
}));
vi.mock('../hooks/use-organization-analytics', () => ({ useOrganizationAnalytics: vi.fn() }));

import { OrganizationDashboardPage } from './OrganizationDashboardPage';
import { useOrganizationEvents } from '../hooks/use-organizations';
import { useOrganizationAnalytics } from '../hooks/use-organization-analytics';

const event = (id: string, startsAt: string, status = 'PUBLISHED') => ({
  id, title: `Evento ${id}`, startsAt, status, venue: null, city: null,
});

function mockEvents(byFilter: Record<string, unknown[]>) {
  vi.mocked(useOrganizationEvents).mockImplementation(((_id: string, filter = 'all') => ({
    data: byFilter[filter] ?? [],
    isLoading: false,
  })) as unknown as typeof useOrganizationEvents);
}

function mockAnalytics(salesByCurrency: unknown[]) {
  vi.mocked(useOrganizationAnalytics).mockReturnValue({
    data: { salesByCurrency },
    isLoading: false,
  } as unknown as ReturnType<typeof useOrganizationAnalytics>);
}

const kpi = (label: string) => screen.getByText(label).parentElement as HTMLElement;

describe('OrganizationDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAnalytics([]);
    mockEvents({});
  });

  it('shows tickets and revenue from the organization analytics', () => {
    mockAnalytics([
      { currency: 'BRL', summary: { totalOrders: 10, totalRevenue: 469.1, data: [] }, byEvent: [] },
    ]);

    render(<OrganizationDashboardPage organizationId="org-1" />);

    expect(kpi('kpiTickets')).toHaveTextContent('10');
    expect(kpi('kpiRevenue')).toHaveTextContent('469,10');
    expect(kpi('kpiRevenue')).toHaveTextContent('BRL');
  });

  it('lists upcoming events from the upcoming filter, soonest first', () => {
    mockEvents({
      all: [event('past', '2026-08-27T20:00:00Z')],
      upcoming: [
        event('later', '2027-03-01T20:00:00Z'),
        event('live', '2026-12-01T20:00:00Z', 'LIVE'),
        event('soon', '2026-12-22T20:00:00Z'),
      ],
    });

    render(<OrganizationDashboardPage organizationId="org-1" />);

    const titles = screen.getAllByText(/^Evento /).map((el) => el.textContent);
    expect(titles).toEqual(['Evento live', 'Evento soon', 'Evento later']);
    expect(vi.mocked(useOrganizationEvents)).toHaveBeenCalledWith('org-1', 'upcoming');
  });
});
