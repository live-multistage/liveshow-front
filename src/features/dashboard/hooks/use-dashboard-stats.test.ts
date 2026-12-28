import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const day = 86_400_000;
const ev = (id: string, status: string, startOffset: number, endOffset: number) => ({
  id,
  status,
  startsAt: new Date(Date.now() + startOffset * day).toISOString(),
  endsAt: new Date(Date.now() + endOffset * day).toISOString(),
});
const events = [
  ev('live', 'LIVE', -0.1, 0.1),
  ev('future', 'PUBLISHED', 2, 3),
  ev('under-way', 'PUBLISHED', -1, 1),
  ev('past', 'PUBLISHED', -5, -4),
  ev('draft', 'DRAFT', -5, -4),
  ev('finished', 'FINISHED', -9, -8),
  ev('cancelled', 'CANCELLED', 4, 5),
];
vi.mock('@/features/events/queries/get-my-events', () => ({
  useMyEventsQuery: () => ({
    data: events, isLoading: false, isError: false, dataUpdatedAt: 0, isFetching: false, refetch: vi.fn(),
  }),
}));

import { useDashboardStats } from './use-dashboard-stats';

describe('useDashboardStats', () => {
  it('puts every event in exactly one count, so the cards add up to the total', () => {
    const { result } = renderHook(() => useDashboardStats());
    const { totalEvents, liveNow, upcoming, drafts, finished } = result.current;
    expect({ liveNow, upcoming, drafts, finished }).toEqual({ liveNow: 1, upcoming: 2, drafts: 1, finished: 3 });
    expect(liveNow + upcoming + drafts + finished).toBe(totalEvents);
  });
});
