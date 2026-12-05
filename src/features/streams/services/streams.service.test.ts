import { describe, it, expect, vi, beforeEach } from 'vitest';

const get = vi.fn();
const put = vi.fn();
vi.mock('@/lib/http/client', () => ({
  httpClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) },
}));

import { streamsService } from './streams.service';

describe('streamsService camera ingest contract', () => {
  beforeEach(() => {
    get.mockReset().mockResolvedValue({ data: {} });
    put.mockReset().mockResolvedValue({ data: {} });
  });

  it('updates a camera with PUT, carrying the ingest profile', async () => {
    await streamsService.updateCamera('cam-1', { ingestProfile: 'SINGLE' });
    expect(put).toHaveBeenCalledWith('/cameras/cam-1', { ingestProfile: 'SINGLE' });
  });

  it('fetches the OBS multitrack config for the chosen encoder', async () => {
    await streamsService.getObsMultitrackConfig('cam-1', 'nvenc');
    expect(get).toHaveBeenCalledWith('/cameras/cam-1/ingest/obs-multitrack', { params: { encoder: 'nvenc' } });
  });
});
