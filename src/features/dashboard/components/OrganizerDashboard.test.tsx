import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock('@/shared/hooks/use-navigate', () => ({ useNavigate: () => ({ push: vi.fn() }) }));
vi.mock('@/features/events', () => ({ EventDashboardCard: () => null }));
vi.mock('@/features/organizations/queries/get-my-organizations', () => ({
  useMyOrganizationsQuery: () => ({ data: [] }),
}));
vi.mock('../hooks/use-dashboard-stats', () => ({
  useDashboardStats: () => ({
    totalEvents: 0, liveNow: 0, upcoming: 0, drafts: 0, finished: 0,
    events: [], recentEvents: [], isLoading: false, dataUpdatedAt: 0, isFetching: false, refetch: vi.fn(),
  }),
}));
vi.mock('./DashboardCharts', () => ({ DashboardCharts: () => null }));
vi.mock('./UpdatedIndicator', () => ({ UpdatedIndicator: () => null }));
vi.mock('./MonetizationCard', () => ({ MonetizationCard: () => null }));

const slot = (date: string, revenue: number) => ({ date, orders: revenue > 0 ? 1 : 0, revenue });
vi.mock('@/features/analytics/hooks/use-my-sales', () => ({
  useGetMySalesQuery: () => ({
    isLoading: false,
    data: [
      {
        currency: 'BRL',
        byEvent: [],
        // 7 slots: the oldest one is outside the 6-month window and must not count.
        summary: {
          totalOrders: 4, totalRevenue: 1639.6,
          data: [
            slot('2026-06', 1000), slot('2026-07', 0), slot('2026-08', 100), slot('2026-09', 0),
            slot('2026-10', 239.8), slot('2026-11', 0), slot('2026-12', 299.8),
          ],
        },
      },
      { currency: 'USD', byEvent: [], summary: { totalOrders: 1, totalRevenue: 50, data: [slot('2026-12', 50)] } },
    ],
  }),
}));

import { OrganizerDashboard } from './OrganizerDashboard';

describe('OrganizerDashboard revenue card', () => {
  it('mostra o total da moeda principal nos últimos 6 meses, igual ao gráfico', () => {
    render(<OrganizerDashboard />);
    expect(screen.getByText(/R\$\s639,60/)).toBeInTheDocument();
    expect(screen.getByText('organizer.revenueHint')).toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });
});
