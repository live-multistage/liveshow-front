import { describe, it, expect, vi, beforeEach } from 'vitest';

// Plain functions, not vi.fn(): vitest reports a vi.fn's rejected promise as a
// failure even after React Query handled it.
const h = vi.hoisted(() => {
  const state = { respond: (): Promise<unknown> => Promise.resolve(), calls: {} as Record<string, unknown[][]> };
  const record = (name: string) => (...args: unknown[]) => { (state.calls[name] ??= []).push(args); return state.respond(); };
  return { state, record };
});
const calls = h.state.calls;
const setRespond = (fn: () => Promise<unknown>) => { h.state.respond = fn; };
vi.mock('../services/streams.service', () => ({
  streamsService: {
    quickCreate: h.record('quickCreate'),
    undoCreate: h.record('undoCreate'),
    renameStage: h.record('renameStage'),
    renameFeed: h.record('renameFeed'),
    updateCamera: h.record('updateCamera'),
    updateStream: h.record('updateStream'),
    listByEvent: () => new Promise(() => {}),
  },
}));
vi.spyOn(console, 'error').mockImplementation(() => {});

import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { STREAM_KEYS } from '../queries/streams.queries';
import {
  useQuickCreateStreamMutation, useRenameCameraMutation, useRenameStageMutation, useUndoStreamCreationMutation,
} from './guided.mutations';

const base = { createdAt: '', updatedAt: '' };
const camera = { ...base, id: 'c-1', feedId: 'f-1', name: null, slug: 'c1', priority: 1, enabled: true, firstSignalAt: null };
const tree = {
  stream: { ...base, id: 's-1', eventId: 'ev-1', programId: null, title: null, status: 'DRAFT', position: 0 },
  stages: [{ ...base, id: 'st-1', streamId: 's-1', name: null, slug: 'st', position: 0,
    feeds: [{ ...base, id: 'f-1', stageId: 'st-1', name: null, slug: 'f', position: 0, cameras: [camera] }] }],
};

function setup<T>(hook: () => T) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  const { result } = renderHook(hook, { wrapper });
  return { qc, result };
}

describe('guided creation mutations', () => {
  beforeEach(() => { for (const k of Object.keys(calls)) delete calls[k]; });

  it('quick-create seeds the stream, stages, feeds and cameras caches from the returned tree', async () => {
    setRespond(() => Promise.resolve(tree));
    const { qc, result } = setup(() => useQuickCreateStreamMutation('ev-1'));
    act(() => result.current.mutate({ stages: 1, camerasPerStage: 1 }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(calls.quickCreate).toEqual([['ev-1', { stages: 1, camerasPerStage: 1 }]]);
    expect(qc.getQueryData<{ id: string }[]>(STREAM_KEYS.byEvent('ev-1'))?.map((s) => s.id)).toEqual(['s-1']);
    expect(qc.getQueryData<{ id: string }[]>(STREAM_KEYS.stages('s-1'))?.map((s) => s.id)).toEqual(['st-1']);
    expect(qc.getQueryData<{ id: string }[]>(STREAM_KEYS.feeds('st-1'))?.map((f) => f.id)).toEqual(['f-1']);
    expect(qc.getQueryData(STREAM_KEYS.cameras('f-1'))).toEqual([camera]);
  });

  it('undo drops the stream from the list', async () => {
    setRespond(() => Promise.resolve());
    const { qc, result } = setup(() => useUndoStreamCreationMutation('ev-1'));
    qc.setQueryData(STREAM_KEYS.byEvent('ev-1'), [{ id: 's-1' }, { id: 's-2' }]);
    act(() => result.current.mutate('s-1'));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(calls.undoCreate).toEqual([['s-1']]);
    expect(qc.getQueryData<{ id: string }[]>(STREAM_KEYS.byEvent('ev-1'))?.map((s) => s.id)).toEqual(['s-2']);
  });

  it('undo surfaces the server refusal code', async () => {
    setRespond(() => Promise.reject({ isAxiosError: true, message: 'x', response: { status: 409, data: { code: 'UNDO_NOT_ALLOWED' } }, config: {} }));
    const { result } = setup(() => useUndoStreamCreationMutation('ev-1'));
    act(() => result.current.mutate('s-1'));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as { code?: string }).code).toBe('UNDO_NOT_ALLOWED');
  });

  it('renaming with a blank name sends null (back to the default label)', async () => {
    setRespond(() => Promise.resolve({ ...camera, name: null }));
    const { result } = setup(() => useRenameCameraMutation('f-1'));
    act(() => result.current.mutate({ cameraId: 'c-1', name: '   ' }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(calls.updateCamera).toEqual([['c-1', { name: null }]]);
  });

  it('renaming trims and updates the cached stage', async () => {
    setRespond(() => Promise.resolve({ ...tree.stages[0], name: 'Tenda' }));
    const { qc, result } = setup(() => useRenameStageMutation('s-1'));
    qc.setQueryData(STREAM_KEYS.stages('s-1'), [{ ...tree.stages[0] }]);
    act(() => result.current.mutate({ stageId: 'st-1', name: '  Tenda ' }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(calls.renameStage).toEqual([['st-1', 'Tenda']]);
    expect(qc.getQueryData<{ name: string }[]>(STREAM_KEYS.stages('s-1'))?.[0].name).toBe('Tenda');
  });
});
