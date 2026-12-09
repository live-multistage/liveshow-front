import { describe, it, expect, vi, beforeEach } from 'vitest';

const post = vi.fn();
const put = vi.fn();
const del = vi.fn();
vi.mock('@/lib/http/client', () => ({
  httpClient: {
    post: (...a: unknown[]) => post(...a),
    put: (...a: unknown[]) => put(...a),
    delete: (...a: unknown[]) => del(...a),
  },
}));

import { streamsService } from './streams.service';

describe('streamsService guided creation contract', () => {
  beforeEach(() => {
    post.mockReset().mockResolvedValue({ data: { id: 's-1' } });
    put.mockReset().mockResolvedValue({ data: {} });
    del.mockReset().mockResolvedValue({ data: undefined });
  });

  it('creates the whole tree in one call', async () => {
    const res = await streamsService.quickCreate('ev-1', { stages: 2, camerasPerStage: 3 });
    expect(post).toHaveBeenCalledWith('/events/ev-1/streams/quick', { stages: 2, camerasPerStage: 3 });
    expect(res).toEqual({ id: 's-1' });
  });

  it('undoes a creation with the guarded delete', async () => {
    await streamsService.undoCreate('s-1');
    expect(del).toHaveBeenCalledWith('/streams/s-1', { params: { undo: true } });
  });

  it('renames stages and feeds, and sends null to go back to the default', async () => {
    await streamsService.renameStage('st-1', 'Tenda');
    await streamsService.renameFeed('f-1', null);
    expect(put).toHaveBeenNthCalledWith(1, '/stages/st-1', { name: 'Tenda' });
    expect(put).toHaveBeenNthCalledWith(2, '/feeds/f-1', { name: null });
  });
});
