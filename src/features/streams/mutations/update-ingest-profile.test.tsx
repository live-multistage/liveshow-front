import { describe, it, expect, vi, beforeEach } from 'vitest';

// Plain function, not vi.fn(): vitest records a vi.fn's rejected promise and
// reports it as a failure even after React Query has handled it.
let respond: () => Promise<unknown> = () => Promise.resolve();
const calls: unknown[][] = [];
vi.mock('../services/streams.service', () => ({
  streamsService: {
    updateCamera: (...args: unknown[]) => { calls.push(args); return respond(); },
  },
}));

import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { STREAM_KEYS } from '../queries/streams.queries';
import { useUpdateIngestProfileMutation } from './camera.mutations';
import type { CameraResponse } from '../types/stream.types';

const cam = { id: 'cam-1', feedId: 'feed-1', name: 'A', slug: 'a', priority: 1, enabled: true, ingestProfile: 'AUTO', createdAt: '', updatedAt: '' } as CameraResponse;

function setup() {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  qc.setQueryData(STREAM_KEYS.cameras('feed-1'), [cam]);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  const { result } = renderHook(() => useUpdateIngestProfileMutation('cam-1', 'feed-1'), { wrapper });
  const profile = () => qc.getQueryData<CameraResponse[]>(STREAM_KEYS.cameras('feed-1'))?.[0].ingestProfile;
  return { result, profile };
}

describe('useUpdateIngestProfileMutation', () => {
  beforeEach(() => { calls.length = 0; });

  it('PUTs the camera and keeps the saved profile in the cameras cache', async () => {
    respond = () => Promise.resolve({ ...cam, ingestProfile: 'LADDER' });
    const { result, profile } = setup();
    act(() => result.current.mutate('LADDER'));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(calls).toEqual([['cam-1', { ingestProfile: 'LADDER' }]]);
    expect(profile()).toBe('LADDER');
  });

  it('rolls the profile back when the API refuses', async () => {
    respond = () => Promise.reject(new Error('nope'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result, profile } = setup();
    act(() => result.current.mutate('SINGLE'));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(profile()).toBe('AUTO');
  });
});
