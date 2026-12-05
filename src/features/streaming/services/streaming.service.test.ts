import { describe, it, expect, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/http/client', () => ({ httpClient: { get } }));
vi.mock('@/lib/analytics/session-id', () => ({ getSessionId: () => 'b6f1c0de-1111-4222-8333-944455556666' }));

import { streamingService } from './streaming.service';

describe('streamingService.getReplayChapters', () => {
  it('reads the public chapters endpoint and unwraps the list', async () => {
    const chapters = [{ id: 'c1', stageId: null, startsAtMs: 1, endsAtMs: 2, title: 'Intro', description: null, artists: [] }];
    get.mockResolvedValueOnce({ data: { chapters } });

    await expect(streamingService.getReplayChapters('evt-1')).resolves.toEqual(chapters);
    expect(get).toHaveBeenCalledWith('/events/evt-1/replay-chapters');
  });
});

describe('streamingService.getLivePlayback', () => {
  it('sends the tab session as visitId so an admitted anonymous viewer keeps its LL-HLS slot', async () => {
    get.mockResolvedValueOnce({ data: { cameras: [] } });

    await streamingService.getLivePlayback('evt-1');
    expect(get).toHaveBeenCalledWith('/shows/evt-1/live-playback', {
      params: { visitId: 'b6f1c0de-1111-4222-8333-944455556666' },
    });
  });
});
