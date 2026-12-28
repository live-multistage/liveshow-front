import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({
  listByEvent: vi.fn(), listStages: vi.fn(), listFeeds: vi.fn(), listCameras: vi.fn(), getFeedIngest: vi.fn(), getStreamStats: vi.fn(),
}));
vi.mock('../services/streams.service', () => ({ streamsService: api }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string, v?: { n: number }) => (v ? `${key} ${v.n}` : key) }));

import { useEventSignalQuery } from './event-signal.queries';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);
const stats = (health: string, ingestBitrateMbps: number | null) => ({ health, ingestBitrateMbps });

describe('useEventSignalQuery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listByEvent.mockResolvedValue([{ id: 's1', status: 'LIVE' }, { id: 's2', status: 'READY' }, { id: 'over', status: 'ENDED' }]);
    api.listStages.mockImplementation(async (id: string) => [{ id: `${id}-stage`, streamId: id, name: id, position: 0 }]);
    api.listFeeds.mockImplementation(async (id: string) => [{ id: `${id}-feed`, position: 0 }]);
    api.listCameras.mockImplementation(async (id: string) => [
      { id: `${id}-a`, name: 'Palco', priority: 0, enabled: true, firstSignalAt: '2026-12-01T00:00:00Z' },
      { id: `${id}-b`, name: 'Plateia', priority: 1, enabled: true, firstSignalAt: null },
      { id: `${id}-off`, name: 'Reserva', priority: 2, enabled: false },
    ]);
    api.getFeedIngest.mockImplementation(async (id: string) => ({ cameras: [{ id: `${id}-b`, live: id.startsWith('s1') }] }));
    api.getStreamStats.mockImplementation(async (id: string) => (id === 's1' ? stats('OTIMA', 4) : stats('CRITICA', null)));
  });

  it('sums up every running transmission of the event, without the disabled cameras', async () => {
    const { result } = renderHook(() => useEventSignalQuery('ev', { live: true }), { wrapper });
    await waitFor(() => expect(result.current.signal).toBeDefined());
    expect(result.current.signal).toEqual({
      stream: 'ready',
      // s2 receives nothing, so its "CRITICA" is not a quality problem.
      health: 'OTIMA',
      cameras: [
        { id: 's1-stage-feed-a', label: 's1, Palco', live: false, ever: true },
        { id: 's1-stage-feed-b', label: 's1, Plateia', live: true, ever: true },
        { id: 's2-stage-feed-a', label: 's2, Palco', live: false, ever: true },
        { id: 's2-stage-feed-b', label: 's2, Plateia', live: false, ever: false },
      ],
    });
    expect(api.listStages).not.toHaveBeenCalledWith('over');
  });

  it('reports an error instead of cameras without signal when the check fails', async () => {
    api.getFeedIngest.mockRejectedValue(new Error('502'));
    const { result } = renderHook(() => useEventSignalQuery('ev', { live: true }), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.signal).toBeUndefined();
  });

  it('does not ask for the live signal before the event starts', async () => {
    api.listByEvent.mockResolvedValue([{ id: 's1', status: 'DRAFT' }]);
    const { result } = renderHook(() => useEventSignalQuery('ev', { live: false }), { wrapper });
    await waitFor(() => expect(result.current.signal?.stream).toBe('draft'));
    expect(api.getFeedIngest).not.toHaveBeenCalled();
  });
});
