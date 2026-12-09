import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('../components/OrganizationHeader', () => ({ OrganizationHeader: () => null }));
vi.mock('../components/OrganizationPublicEventCard', () => ({
  OrganizationPublicEventCard: ({ event, list }: { event: { title: string }; list?: string }) => (
    <div data-testid="event-card" data-list={list ?? ''}>{event.title}</div>
  ),
}));
vi.mock('../hooks/use-organizations', () => ({
  useOrganization: () => ({
    data: { id: 'org-1', name: 'Rock Fest', slug: 'rock-fest', description: null, logoUrl: null, bannerUrl: null },
    isLoading: false,
    isError: false,
  }),
  useOrganizationEvents: vi.fn(),
}));

import { PublicPreviewPage } from './PublicPreviewPage';
import { useOrganizationEvents } from '../hooks/use-organizations';

function mockUpcoming(data: unknown[]) {
  vi.mocked(useOrganizationEvents).mockReturnValue({ data, isLoading: false } as unknown as ReturnType<
    typeof useOrganizationEvents
  >);
}

describe('PublicPreviewPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists the real upcoming events, like the public page', () => {
    mockUpcoming([{ id: 'e1', title: 'Show de Dezembro', startsAt: '2026-12-22T20:00:00Z', status: 'PUBLISHED' }]);

    render(<PublicPreviewPage organizationId="org-1" />);

    expect(vi.mocked(useOrganizationEvents)).toHaveBeenCalledWith('org-1', 'upcoming');
    expect(screen.getByText('Show de Dezembro')).toBeInTheDocument();
    // A preview is not a listing: no impression/click attribution.
    expect(screen.getByTestId('event-card')).toHaveAttribute('data-list', '');
    expect(screen.queryByText('Nenhum evento programado.')).not.toBeInTheDocument();
  });

  it('shows the empty state only when there are no upcoming events', () => {
    mockUpcoming([]);

    render(<PublicPreviewPage organizationId="org-1" />);

    expect(screen.getByText('Nenhum evento programado.')).toBeInTheDocument();
  });
});
