import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

vi.mock('@/features/events/queries/get-event', () => ({ useGetEventQuery: vi.fn() }));
vi.mock('@/features/organizations/queries/get-my-organizations', () => ({
  useMyOrganizationsQuery: vi.fn(() => ({ data: [{ id: 'org-1', role: 'OWNER' }], isLoading: false })),
}));
vi.mock('../hooks/use-event-sales', () => ({
  useGetEventSalesQuery: vi.fn(() => ({
    data: { events: [{ eventId: 'evt-1', eventTitle: 'Festival', totalOrders: 10, totalRevenue: 469.1 }] },
    isLoading: false,
  })),
}));
vi.mock('../hooks/use-event-metrics', () => ({ useGetEventMetricsQuery: vi.fn() }));
vi.mock('../hooks/use-viewer-analytics', () => ({
  useViewerAnalyticsQuery: vi.fn(() => ({ data: undefined, isLoading: false })),
}));
vi.mock('../hooks/use-camera-breakdown', () => ({
  useCameraBreakdownQuery: vi.fn(() => ({ data: undefined, isLoading: false })),
}));
vi.mock('../hooks/use-notification-breakdown', () => ({
  useNotificationBreakdownQuery: vi.fn(() => ({ data: undefined, isLoading: false })),
}));
vi.mock('../hooks/use-sales-origin', () => ({
  useSalesOriginQuery: vi.fn(() => ({ data: undefined, isLoading: false })),
}));

import { fireEvent, render, screen, within } from '@testing-library/react';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { useGetEventQuery } from '@/features/events/queries/get-event';
import { useGetEventMetricsQuery } from '../hooks/use-event-metrics';

const FUNNEL = {
  impressionCount: 900, viewCount: 371, uniqueViewCount: 200, cartAddCount: 40, checkoutCount: 20,
  purchaseCount: 7, viewToCartRate: null, cartToPurchaseRate: null, avgWatchSeconds: 1800,
  completionRate: null, cameraSwitchCount: 3,
};

function mockEvent(status: string) {
  vi.mocked(useGetEventQuery).mockReturnValue({
    data: { id: 'evt-1', organizationId: 'org-1', status },
    isLoading: false,
  } as unknown as ReturnType<typeof useGetEventQuery>);
}

// The API only fills currentWindow when a from/to range is sent; funnel.* is
// always all-time (GetEventMetrics.usecase.ts).
function mockMetrics() {
  vi.mocked(useGetEventMetricsQuery).mockImplementation(((_id: string, range?: unknown) => ({
    data: {
      eventId: 'evt-1',
      funnel: FUNNEL,
      savedCount: 4,
      chart: [],
      peakViewers: 0,
      peakAt: null,
      currentWindow: range ? { viewCount: 12, purchaseCount: 2, avgWatchSeconds: 600 } : null,
      previousWindow: range ? { viewCount: 0, purchaseCount: 0, avgWatchSeconds: null } : null,
    },
    isLoading: false,
  })) as unknown as typeof useGetEventMetricsQuery);
}

const kpi = (label: string) => screen.getByText(label).parentElement as HTMLElement;

describe('AnalyticsDashboard KPIs and header', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMetrics();
  });

  it('shows the "live now" badge only for a LIVE event', () => {
    mockEvent('FINISHED');
    const { unmount } = render(<AnalyticsDashboard eventId="evt-1" />);
    expect(screen.queryByText(/AO VIVO AGORA/, { selector: 'span' })).not.toBeInTheDocument();
    unmount();

    mockEvent('LIVE');
    render(<AnalyticsDashboard eventId="evt-1" />);
    expect(screen.getByText(/AO VIVO AGORA/, { selector: 'span' })).toBeInTheDocument();
  });

  it('never shows a made-up ticket sales delta', () => {
    mockEvent('FINISHED');
    render(<AnalyticsDashboard eventId="evt-1" />);
    fireEvent.click(screen.getByRole('button', { name: 'EVENTO COMPLETO' }));

    expect(screen.queryByText('+18%')).not.toBeInTheDocument();
  });

  it('hides the export button while there is no export', () => {
    mockEvent('FINISHED');
    render(<AnalyticsDashboard eventId="evt-1" />);

    expect(screen.queryByRole('button', { name: /EXPORTAR/ })).not.toBeInTheDocument();
  });

  it('shows the selected window in the KPIs and the all-time totals for the whole event', () => {
    mockEvent('FINISHED');
    render(<AnalyticsDashboard eventId="evt-1" />);

    // default range: last 24h → currentWindow
    expect(screen.getByText('Período: últimas 24h')).toBeInTheDocument();
    expect(within(kpi('VISUALIZAÇÕES')).getByText('12')).toBeInTheDocument();
    expect(within(kpi('INGRESSOS VENDIDOS')).getByText('2')).toBeInTheDocument();
    expect(within(kpi('TEMPO MÉDIO ASSISTIDO')).getByText('10min')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '7 DIAS' }));
    expect(screen.getByText('Período: últimos 7 dias')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'EVENTO COMPLETO' }));
    expect(screen.getByText('Período: evento completo')).toBeInTheDocument();
    expect(within(kpi('VISUALIZAÇÕES')).getByText('371')).toBeInTheDocument();
    expect(within(kpi('INGRESSOS VENDIDOS')).getByText('10')).toBeInTheDocument();
    expect(within(kpi('TEMPO MÉDIO ASSISTIDO')).getByText('30min')).toBeInTheDocument();
  });
});
