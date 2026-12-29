/**
 * Signed-URL (?pt) token-refresh behavior for the live STANDARD path.
 * The playback query refreshes `camera.manifestPath`'s `?pt` token every 5s;
 * the player must NOT rebuild on that refresh (only on a real source change)
 * and every hls.js request must carry the freshest token. hls.js is mocked —
 * these assertions lock the token wiring, not real network behavior.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { RefObject } from 'react';
import {
  extractPt,
  stripPt,
  replacePtParam,
  resolveMediaUrl,
  maxLatencyDurationCount,
  replayXhrSetup,
  useHlsPlayer,
} from './use-hls-player';
import type { LiveCamera } from '../types/live.types';
import { config } from '@/config';

// ── hls.js mock ──────────────────────────────────────────────────────────────
const h = vi.hoisted(() => {
  const instances: MockHls[] = [];
  class MockHls {
    static isSupported = () => true;
    static Events = { MANIFEST_PARSED: 'm', AUDIO_TRACKS_UPDATED: 'a', ERROR: 'e', BUFFER_CREATED: 'bc', FRAG_BUFFERED: 'fb', LEVEL_LOADED: 'll', LEVEL_UPDATED: 'lu' };
    static ErrorDetails = { BUFFER_STALLED_ERROR: 'b' };
    static ErrorTypes = { NETWORK_ERROR: 'network', MEDIA_ERROR: 'media' };
    config: Record<string, unknown>;
    levels: { height: number }[] = [];
    audioTracks: { id: number; name: string }[] = [];
    audioTrack = -1;
    autoLevelEnabled = true;
    loadLevel = -1;
    nextLevel = -1;
    liveSyncPosition: number | undefined = undefined;
    loadSource = vi.fn();
    startLoad = vi.fn();
    stopLoad = vi.fn();
    off = vi.fn();
    targetLatency: number | null = null;
    hasEnoughToStart = false;
    emit(event: string, data?: unknown) {
      for (const [name, handler] of this.on.mock.calls) if (name === event) handler(event, data);
    }
    attachMedia = vi.fn();
    destroy = vi.fn();
    on = vi.fn();
    constructor(config: Record<string, unknown>) {
      this.config = config;
      instances.push(this);
    }
  }
  return { MockHls, instances };
});
vi.mock('hls.js', () => ({ default: h.MockHls }));
type WatchdogOptions = { onHeldChange?: (held: boolean) => void; onEdgeRequested?: () => void };
const watchdog = vi.hoisted(() => ({ options: [] as WatchdogOptions[], reach: null as number | null }));
vi.mock('./hls-start-watchdog', async (importActual) => ({
  ...(await importActual<typeof import('./hls-start-watchdog')>()),
  watchStuckStart: (_hls: unknown, _video: unknown, options: WatchdogOptions) => {
    watchdog.options.push(options);
    return () => {};
  },
  reachableLivePosition: () => watchdog.reach ?? Infinity,
}));

// ── pure helpers ─────────────────────────────────────────────────────────────
describe('pt helpers', () => {
  it('extractPt reads the token, null when absent', () => {
    expect(extractPt('/o/master.m3u8?pt=abc')).toBe('abc');
    expect(extractPt('/o/master.m3u8')).toBeNull();
    expect(extractPt('/o/master.m3u8?foo=1')).toBeNull();
  });

  it('extractPt falls back to legacy `token` on a relative (non-CDN) URL', () => {
    expect(extractPt('/o/master.m3u8?token=legacy')).toBe('legacy');
    expect(extractPt('/o/master.m3u8?pt=abc&token=legacy')).toBe('abc'); // pt wins
  });

  it('extractPt never falls back to `token` on a CDN-signed URL', () => {
    expect(
      extractPt(
        'https://cdn.example/api/packages/1/live/master.m3u8?token=BUNNY&expires=1&token_path=%2Fapi%2Fpackages%2F1%2Flive%2F',
      ),
    ).toBeNull();
  });

  it('stripPt drops only pt (stable build key)', () => {
    expect(stripPt('/o/master.m3u8?pt=abc')).toBe('/o/master.m3u8');
    expect(stripPt('/o/master.m3u8?a=1&pt=abc')).toBe('/o/master.m3u8?a=1');
    expect(stripPt('/o/master.m3u8')).toBe('/o/master.m3u8');
  });

  it('stripPt drops legacy `token` too on a relative URL (same volatility as pt)', () => {
    expect(stripPt('/o/master.m3u8?token=legacy')).toBe('/o/master.m3u8');
  });

  it('stripPt drops the Bunny signature too (stable build key across bucket rolls)', () => {
    // The signed token rotates every ~150s bucket; keeping it in the build key
    // rebuilt the whole hls instance every rotation and stalled the live
    // resync (the freeze). Stripped to the path; the fresh token reaches
    // children via xhrSetup reading the current src, not this key.
    const url = 'https://cdn.example/api/o/master.m3u8?pt=abc&token=BUNNY&expires=1&token_path=/o/';
    expect(stripPt(url)).toBe('https://cdn.example/api/o/master.m3u8');
  });

  it('replacePtParam swaps the token, falls through gracefully', () => {
    expect(replacePtParam('/s?pt=old', 'new')).toBe('/s?pt=new');
    expect(replacePtParam('/s?a=1&pt=old', 'new')).toBe('/s?a=1&pt=new');
    expect(replacePtParam('/s', 'new')).toBe('/s'); // no pt → unchanged
    expect(replacePtParam('/s?pt=old', null)).toBe('/s?pt=old'); // no token → unchanged
    // JWT dots survive the round-trip (not percent-encoded).
    expect(replacePtParam('/s?pt=x', 'aaa.bbb.ccc')).toBe('/s?pt=aaa.bbb.ccc');
  });

  it('replacePtParam swaps legacy `token` on a relative (non-CDN) URL', () => {
    expect(replacePtParam('/s?token=old', 'new')).toBe('/s?token=new');
  });

  it('replacePtParam never touches token/expires/token_path on a CDN URL', () => {
    const url = 'https://cdn.example/api/o/master.m3u8?token=BUNNY&expires=1&token_path=/o/';
    expect(replacePtParam(url, 'fresh-jwt')).toBe(url);
  });
});

describe('shared playback contracts', () => {
  it('the moved helpers are the shared ones', () => {
    expect(extractPt('/a.m3u8?pt=A')).toBe('A');
    expect(stripPt('/a.m3u8?pt=A')).toBe('/a.m3u8');
    expect(replacePtParam('/a.m3u8?pt=A', 'B')).toBe('/a.m3u8?pt=B');
  });
});

describe('replayXhrSetup', () => {
  it('a pt-carrying source is refreshed, not bearer-authenticated', () => {
    const setup = replayXhrSetup({
      manifestUrl: '/packages/p/replay/master.m3u8?pt=OLD',
      latestPt: 'NEW',
      bearer: 'JWT',
    });
    const xhr = { open: vi.fn(), setRequestHeader: vi.fn() } as unknown as XMLHttpRequest;
    setup(xhr, '/api/recordings/e/p/720p/segment_00001.ts?pt=OLD');
    expect(xhr.open).toHaveBeenCalledWith(
      'GET',
      '/api/recordings/e/p/720p/segment_00001.ts?pt=NEW',
      true,
    );
    expect(xhr.setRequestHeader).not.toHaveBeenCalled();
  });

  it('a legacy source with no pt still gets the bearer header', () => {
    const setup = replayXhrSetup({
      manifestUrl: '/packages/p/replay/master.m3u8',
      latestPt: null,
      bearer: 'JWT',
    });
    const xhr = { open: vi.fn(), setRequestHeader: vi.fn() } as unknown as XMLHttpRequest;
    setup(xhr, '/api/recordings/e/p/720p/segment_00001.ts');
    expect(xhr.setRequestHeader).toHaveBeenCalledWith('Authorization', 'Bearer JWT');
    expect(xhr.open).not.toHaveBeenCalled();
  });

  it('a pt-carrying manifest whose child URL has no pt/token to rewrite falls back to the bearer', () => {
    const setup = replayXhrSetup({
      manifestUrl: '/packages/p/replay/master.m3u8?pt=OLD',
      latestPt: 'NEW',
      bearer: 'JWT',
    });
    const xhr = { open: vi.fn(), setRequestHeader: vi.fn() } as unknown as XMLHttpRequest;
    // No pt/token query param for replacePtParam to rewrite — it returns the URL unchanged.
    setup(xhr, '/api/recordings/e/p/720p/segment_00001.ts');
    expect(xhr.open).not.toHaveBeenCalled();
    expect(xhr.setRequestHeader).toHaveBeenCalledWith('Authorization', 'Bearer JWT');
  });
});

// ── media URL resolution ─────────────────────────────────────────────────────
describe('resolveMediaUrl', () => {
  it('prefixes a relative path with config.apiUrl', () => {
    expect(resolveMediaUrl('/origin/pkg-1/master.m3u8')).toBe(
      `${config.apiUrl}/origin/pkg-1/master.m3u8`,
    );
  });

  it('uses an absolute (CDN) URL as-is', () => {
    const url = 'https://cdn.example/api/origin/pkg-1/master.m3u8?pt=abc';
    expect(resolveMediaUrl(url)).toBe(url);
    expect(resolveMediaUrl('http://cdn.example/x')).toBe('http://cdn.example/x');
  });
});

// ── build / token-refresh wiring ─────────────────────────────────────────────
const cam = (over: Partial<LiveCamera> = {}): LiveCamera => ({
  cameraId: 'cam-a',
  name: 'Câmera A',
  slug: 'camera-a',
  priority: 1,
  live: true,
  manifestPath: '/origin/pkg-1/master.m3u8?pt=t1',
  llPath: null,
  ...over,
});

function renderPlayer(camera: LiveCamera, dvrActive = false) {
  const videoRef = {
    current: document.createElement('video'),
  } as RefObject<HTMLVideoElement | null>;
  return renderHook(
    ({ camera, dvrActive }: { camera: LiveCamera; dvrActive?: boolean }) =>
      useHlsPlayer({
        videoRef,
        camera,
        mode: 'live',
        isFocused: false,
        dvrActive,
      }),
    { initialProps: { camera, dvrActive } },
  );
}

// ── DVR: hls.js's forced catch-up to the live edge ───────────────────────────
describe('useHlsPlayer — DVR latency relaxation', () => {
  beforeEach(() => {
    h.instances.length = 0;
  });

  it('keeps the tuned catch-up window while playing at the live edge', () => {
    expect(maxLatencyDurationCount(false, false)).toBe(8);
    expect(maxLatencyDurationCount(true, false)).toBe(5);
    renderPlayer(cam());
    expect(h.instances[0].config.liveMaxLatencyDurationCount).toBe(8);
  });

  it('lifts it once the viewer scrubs back, so hls.js stops yanking them forward', () => {
    expect(maxLatencyDurationCount(false, true)).toBe(Infinity);
    const { rerender } = renderPlayer(cam());
    rerender({ camera: cam(), dvrActive: true });
    expect(h.instances).toHaveLength(1); // relaxed in place, no rebuild
    expect(h.instances[0].config.liveMaxLatencyDurationCount).toBe(Infinity);
  });

  it('restores it on return to live', () => {
    const { rerender } = renderPlayer(cam(), true);
    expect(h.instances[0].config.liveMaxLatencyDurationCount).toBe(Infinity);
    rerender({ camera: cam(), dvrActive: false });
    expect(h.instances[0].config.liveMaxLatencyDurationCount).toBe(8);
  });
});

describe('useHlsPlayer — signed-URL token refresh (live standard)', () => {
  beforeEach(() => {
    h.instances.length = 0;
  });

  it('does NOT rebuild the hls instance on a token-only manifestPath change', () => {
    const { rerender } = renderPlayer(cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t1' }));
    expect(h.instances).toHaveLength(1);
    // same packageId + path, fresh token (the 5s poll)
    rerender({ camera: cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t2' }) });
    expect(h.instances).toHaveLength(1);
    expect(h.instances[0].destroy).not.toHaveBeenCalled();
  });

  it('DOES rebuild on a real packageId/path change (job rotation)', () => {
    const { rerender } = renderPlayer(cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t1' }));
    expect(h.instances).toHaveLength(1);
    rerender({ camera: cam({ manifestPath: '/origin/pkg-2/master.m3u8?pt=t2' }) });
    expect(h.instances).toHaveLength(2);
    expect(h.instances[0].destroy).toHaveBeenCalled();
  });

  it('xhrSetup rewrites an outgoing request URL pt to the current token', () => {
    renderPlayer(cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=CURRENT' }));
    const xhrSetup = h.instances[0].config.xhrSetup as (
      xhr: XMLHttpRequest,
      url: string,
    ) => void;
    expect(xhrSetup).toBeTypeOf('function');
    const xhr = { open: vi.fn() } as unknown as XMLHttpRequest;
    // a segment URL whose baked-in token is stale
    xhrSetup(xhr, 'https://cdn.example/origin/pkg-1/seg_0.ts?pt=STALE');
    expect(xhr.open).toHaveBeenCalledWith(
      'GET',
      'https://cdn.example/origin/pkg-1/seg_0.ts?pt=CURRENT',
      true,
    );
  });

  it('xhrSetup uses the freshest token after a refresh (without rebuilding)', () => {
    const { rerender } = renderPlayer(cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t1' }));
    rerender({ camera: cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t2' }) });
    expect(h.instances).toHaveLength(1); // no rebuild
    const xhrSetup = h.instances[0].config.xhrSetup as (
      xhr: XMLHttpRequest,
      url: string,
    ) => void;
    const xhr = { open: vi.fn() } as unknown as XMLHttpRequest;
    xhrSetup(xhr, 'https://x/seg?pt=old');
    expect(xhr.open).toHaveBeenCalledWith('GET', 'https://x/seg?pt=t2', true);
  });

  it('LL path: xhrSetup rewrites an outgoing request token to the current llPath token', () => {
    renderPlayer(cam({ llPath: '/ll/sk-1/index.m3u8?token=CURRENT' }));
    // hasLl true → LL tuning, and its own (llPathRef-backed) token rewrite
    expect(h.instances[0].config.lowLatencyMode).toBe(true);
    const xhrSetup = h.instances[0].config.xhrSetup as (
      xhr: XMLHttpRequest,
      url: string,
    ) => void;
    expect(xhrSetup).toBeTypeOf('function');
    const xhr = { open: vi.fn() } as unknown as XMLHttpRequest;
    xhrSetup(xhr, 'https://cdn.example/ll/sk-1/seg_0.ts?token=STALE');
    expect(xhr.open).toHaveBeenCalledWith(
      'GET',
      'https://cdn.example/ll/sk-1/seg_0.ts?token=CURRENT',
      true,
    );
  });

  it('LL path: xhrSetup uses the freshest llPath token after a poll refresh, without rebuilding', () => {
    const { rerender } = renderPlayer(cam({ llPath: '/ll/sk-1/index.m3u8?token=t1' }));
    rerender({ camera: cam({ llPath: '/ll/sk-1/index.m3u8?token=t2' }) });
    expect(h.instances).toHaveLength(1); // token-only llPath change must NOT rebuild
    expect(h.instances[0].destroy).not.toHaveBeenCalled();
    const xhrSetup = h.instances[0].config.xhrSetup as (
      xhr: XMLHttpRequest,
      url: string,
    ) => void;
    const xhr = { open: vi.fn() } as unknown as XMLHttpRequest;
    xhrSetup(xhr, '/ll/sk-1/seg_0.ts?token=old');
    expect(xhr.open).toHaveBeenCalledWith('GET', '/ll/sk-1/seg_0.ts?token=t2', true);
  });

  it('xhrSetup propagates a CDN manifest URL\'s Bunny params onto a child UNDER token_path', () => {
    renderPlayer(
      cam({
        manifestPath:
          'https://cdn.example/api/packages/pkg-1/live/master.m3u8?pt=CURRENT&token=BUNNY&expires=99&token_path=%2Fapi%2Fpackages%2Fpkg-1%2F',
      }),
    );
    const xhrSetup = h.instances[0].config.xhrSetup as (
      xhr: XMLHttpRequest,
      url: string,
    ) => void;
    // A DVR child under /api/packages/pkg-1/ falls inside token_path, so it
    // inherits the master's Bunny signature (plus the refreshed pt).
    const xhr = { open: vi.fn() } as unknown as XMLHttpRequest;
    xhrSetup(xhr, 'https://cdn.example/api/packages/pkg-1/dvr/seg_0.ts?pt=STALE');
    expect(xhr.open).toHaveBeenCalledWith(
      'GET',
      'https://cdn.example/api/packages/pkg-1/dvr/seg_0.ts?pt=CURRENT&token=BUNNY&expires=99&token_path=%2Fapi%2Fpackages%2Fpkg-1%2F',
      true,
    );
  });

  it('xhrSetup does NOT sign a child OUTSIDE token_path (the /api/origin 403)', () => {
    renderPlayer(
      cam({
        manifestPath:
          'https://cdn.example/api/packages/pkg-1/live/master.m3u8?pt=CURRENT&token=BUNNY&expires=99&token_path=%2Fapi%2Fpackages%2Fpkg-1%2F',
      }),
    );
    const xhrSetup = h.instances[0].config.xhrSetup as (
      xhr: XMLHttpRequest,
      url: string,
    ) => void;
    // The master's rendition children live under /api/origin/* — outside
    // token_path. Copying the directory-scoped Bunny token onto them makes the
    // edge 403 (request path not under token_path), so they must go unsigned;
    // only the stale pt is refreshed.
    const xhr = { open: vi.fn() } as unknown as XMLHttpRequest;
    xhrSetup(xhr, 'https://cdn.example/api/origin/pkg-1/480p/index.m3u8?pt=STALE');
    expect(xhr.open).toHaveBeenCalledWith(
      'GET',
      'https://cdn.example/api/origin/pkg-1/480p/index.m3u8?pt=CURRENT',
      true,
    );
  });

  it('xhrSetup does not add CDN params on a non-CDN (relative) manifest', () => {
    renderPlayer(cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=CURRENT' }));
    const xhrSetup = h.instances[0].config.xhrSetup as (
      xhr: XMLHttpRequest,
      url: string,
    ) => void;
    const xhr = { open: vi.fn() } as unknown as XMLHttpRequest;
    xhrSetup(xhr, 'https://cdn.example/seg_0.ts?pt=STALE');
    expect(xhr.open).toHaveBeenCalledWith(
      'GET',
      'https://cdn.example/seg_0.ts?pt=CURRENT',
      true,
    );
  });
});

// ── native HLS (iOS Safari) live token refresh ──────────────────────────────
// No hls.js instance exists on this path (Hls.isSupported() is false), so
// there is no xhrSetup to rewrite `pt`. The hook instead re-points video.src
// on a ~240s interval, well under the 300s token TTL.
function renderNativePlayer(camera: LiveCamera, mode: 'live' | 'replay' = 'live') {
  const video = document.createElement('video');
  video.canPlayType = vi.fn(() => 'maybe') as HTMLVideoElement['canPlayType'];
  const videoRef = { current: video } as RefObject<HTMLVideoElement | null>;
  const view = renderHook(
    ({ camera }: { camera: LiveCamera }) =>
      useHlsPlayer({ videoRef, camera, mode, isFocused: false }),
    { initialProps: { camera } },
  );
  return { ...view, video };
}

describe('useHlsPlayer — native HLS (iOS Safari) live token refresh', () => {
  beforeEach(() => {
    h.instances.length = 0;
    h.MockHls.isSupported = vi.fn(() => false);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    h.MockHls.isSupported = () => true;
  });

  it('re-points video.src to the fresh token after ~240s when it changed', () => {
    const { rerender, video } = renderNativePlayer(
      cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t1' }),
    );
    expect(video.src).toContain('pt=t1');
    rerender({ camera: cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t2' }) });
    vi.advanceTimersByTime(240_000);
    expect(video.src).toContain('pt=t2');
  });

  it('does NOT reassign src when the token is unchanged', () => {
    const { video } = renderNativePlayer(cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t1' }));
    const before = video.src;
    vi.advanceTimersByTime(240_000);
    expect(video.src).toBe(before);
  });

  it('clears the refresh interval on unmount', () => {
    const clearSpy = vi.spyOn(global, 'clearInterval');
    const { unmount } = renderNativePlayer(cam());
    unmount();
    expect(clearSpy).toHaveBeenCalled();
  });

  it('does NOT set up a refresh interval for replay (closed VOD timeline)', () => {
    const setIntervalSpy = vi.spyOn(global, 'setInterval');
    renderNativePlayer(cam(), 'replay');
    expect(setIntervalSpy).not.toHaveBeenCalled();
  });
});

// ── recovery ─────────────────────────────────────────────────────────────────
const AUTH_ERROR = { fatal: true, type: 'network', details: 'levelLoadError', response: { code: 401 } };

describe('useHlsPlayer — recovery from an expired token', () => {
  beforeEach(() => {
    h.instances.length = 0;
  });

  const expire = (index = 0) => act(() => h.instances[index].emit('e', AUTH_ERROR));
  const withPt = (pt: string) => cam({ manifestPath: `/origin/pkg-1/master.m3u8?pt=${pt}` });

  it('stays in "no signal" until a different token arrives', () => {
    const { result, rerender } = renderPlayer(withPt('t1'));
    expire();
    expect(result.current.error).toBe(true);
    rerender({ camera: withPt('t1') });
    expect(result.current.error).toBe(true);
    expect(h.instances).toHaveLength(1);
  });

  it('clears the error and rebuilds hls when a different token arrives', () => {
    const { result, rerender } = renderPlayer(withPt('t1'));
    expire();
    rerender({ camera: withPt('t2') });
    expect(result.current.error).toBe(false);
    expect(h.instances).toHaveLength(2);
    expect(h.instances[0].destroy).toHaveBeenCalled();
    expect(h.instances[1].loadSource).toHaveBeenCalledWith(expect.stringContaining('pt=t2'));
  });

  it('a token rotation with no auth error still does not rebuild', () => {
    const { rerender } = renderPlayer(withPt('t1'));
    rerender({ camera: withPt('t2') });
    expect(h.instances).toHaveLength(1);
  });

  it('stops rebuilding when every fresh token is refused too (entitlement gone)', () => {
    const { result, rerender } = renderPlayer(withPt('t0'));
    for (let i = 1; i <= 6; i++) {
      expire(h.instances.length - 1);
      rerender({ camera: withPt(`t${i}`) });
    }
    expect(h.instances).toHaveLength(4); // first build + 3 recoveries
    expect(result.current.error).toBe(true);
  });

  it('real media renews the recovery budget', () => {
    const { rerender } = renderPlayer(withPt('t0'));
    for (let i = 1; i <= 6; i++) {
      expire(h.instances.length - 1);
      rerender({ camera: withPt(`t${i}`) });
      act(() => h.instances[h.instances.length - 1].emit('fb'));
    }
    expect(h.instances).toHaveLength(7);
  });
});

const NETWORK_ERROR = { fatal: true, type: 'network', details: 'manifestLoadError', response: { code: 404 } };

describe('useHlsPlayer — network retry', () => {
  beforeEach(() => {
    h.instances.length = 0;
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const fail = () => act(() => h.instances[0].emit('e', NETWORK_ERROR));

  it('reloads the manifest, with the freshest token, when it never loaded', () => {
    const { rerender } = renderPlayer(cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t1' }));
    fail();
    rerender({ camera: cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t2' }) });
    vi.advanceTimersByTime(1000);
    expect(h.instances[0].loadSource).toHaveBeenCalledTimes(2);
    expect(h.instances[0].loadSource).toHaveBeenLastCalledWith(expect.stringContaining('pt=t2'));
    expect(h.instances[0].startLoad).not.toHaveBeenCalled();
  });

  it('clears "connecting" once media is buffered again', () => {
    const { result } = renderPlayer(cam());
    h.instances[0].levels = [{ height: 720 }];
    fail();
    expect(result.current.connecting).toBe(true);
    act(() => h.instances[0].emit('fb'));
    expect(result.current.connecting).toBe(false);
  });

  it('real media renews the retry budget, so the 11th drop of a session is not final', () => {
    const { result } = renderPlayer(cam());
    h.instances[0].levels = [{ height: 720 }];
    for (let i = 0; i < 15; i++) {
      fail();
      act(() => h.instances[0].emit('fb'));
    }
    fail();
    expect(result.current.error).toBe(false);
    expect(result.current.connecting).toBe(true);
  });

  it('just resumes loading when the manifest is already known', () => {
    renderPlayer(cam());
    h.instances[0].levels = [{ height: 720 }];
    fail();
    vi.advanceTimersByTime(1000);
    expect(h.instances[0].startLoad).toHaveBeenCalledTimes(1);
    expect(h.instances[0].loadSource).toHaveBeenCalledTimes(1);
  });
});

const liveLevel = (durations: number[]) => ({
  details: { live: true, targetduration: 2, fragments: durations.map((duration) => ({ duration })) },
});

describe('useHlsPlayer — constant long GOP under a nominal TARGETDURATION', () => {
  beforeEach(() => {
    h.instances.length = 0;
  });

  it('moves the live sync point back and widens the catch-up to match', () => {
    renderPlayer(cam());
    const hls = h.instances[0];
    hls.liveSyncPosition = 300;
    act(() => hls.emit('ll', liveLevel(Array(20).fill(11))));
    expect(hls.targetLatency).toBe(16.5);
    expect(hls.config.liveMaxLatencyDurationCount).toBe(14); // (16.5 + 11) / 2
    expect(hls.startLoad).toHaveBeenCalledWith(300); // before the first frame: start there
  });

  it('leaves a 2 s GOP untouched', () => {
    renderPlayer(cam());
    const hls = h.instances[0];
    act(() => hls.emit('ll', liveLevel(Array(20).fill(2))));
    expect(hls.targetLatency).toBeNull();
    expect(hls.config.liveMaxLatencyDurationCount).toBe(8);
  });

  it('returning from DVR restores the widened catch-up, not the default one', () => {
    const { rerender } = renderPlayer(cam());
    const hls = h.instances[0];
    act(() => hls.emit('ll', liveLevel(Array(20).fill(11))));
    rerender({ camera: cam(), dvrActive: true });
    expect(hls.config.liveMaxLatencyDurationCount).toBe(Infinity);
    rerender({ camera: cam(), dvrActive: false });
    expect(hls.config.liveMaxLatencyDurationCount).toBe(14);
  });

  it('does not restart loading once playback has started', () => {
    renderPlayer(cam());
    const hls = h.instances[0];
    hls.hasEnoughToStart = true;
    act(() => hls.emit('ll', liveLevel(Array(20).fill(11))));
    expect(hls.startLoad).not.toHaveBeenCalled();
  });
});

describe('useHlsPlayer — panel held behind live by the start watchdog', () => {
  beforeEach(() => {
    h.instances.length = 0;
    watchdog.options.length = 0;
    watchdog.reach = null;
  });

  const hold = (held: boolean) => act(() => watchdog.options.at(-1)!.onHeldChange!(held));

  it('turns the catch-up off while held and back on when the hold lifts', () => {
    renderPlayer(cam());
    hold(true);
    expect(h.instances[0].config.liveMaxLatencyDurationCount).toBe(Infinity);
    hold(false);
    expect(h.instances[0].config.liveMaxLatencyDurationCount).toBe(8);
  });

  it('a held panel sent to the edge gets a fresh hls instance, not held any more', () => {
    renderPlayer(cam());
    hold(true);
    act(() => watchdog.options.at(-1)!.onEdgeRequested!());
    expect(h.instances).toHaveLength(2);
    expect(h.instances[0].destroy).toHaveBeenCalled();
    expect(h.instances[1].config.liveMaxLatencyDurationCount).toBe(8);
  });

  it('leaving DVR does not turn the catch-up back on while still held', () => {
    const { rerender } = renderPlayer(cam());
    hold(true);
    rerender({ camera: cam(), dvrActive: true });
    rerender({ camera: cam(), dvrActive: false });
    expect(h.instances[0].config.liveMaxLatencyDurationCount).toBe(Infinity);
  });

  it('the focus snap stops where the panel can still play', () => {
    const videoRef = { current: document.createElement('video') } as RefObject<HTMLVideoElement | null>;
    const { rerender } = renderHook(
      ({ isFocused }: { isFocused: boolean }) => useHlsPlayer({ videoRef, camera: cam(), mode: 'live', isFocused }),
      { initialProps: { isFocused: false } },
    );
    h.instances[0].liveSyncPosition = 400;
    watchdog.reach = 249;
    videoRef.current!.currentTime = 240;
    rerender({ isFocused: true });
    expect(videoRef.current!.currentTime).toBe(249);
  });
});

describe('useHlsPlayer — origin down for longer than the fast retries', () => {
  beforeEach(() => {
    h.instances.length = 0;
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const NETWORK_DOWN = { fatal: true, type: 'network', details: 'levelLoadError', response: { code: 404 } };
  const exhaust = (hls: InstanceType<typeof h.MockHls>) => {
    for (let i = 0; i < 11; i++) {
      act(() => hls.emit('e', NETWORK_DOWN));
      act(() => vi.advanceTimersByTime(5000));
    }
  };

  function render(onFatalError = vi.fn()) {
    const videoRef = { current: document.createElement('video') } as RefObject<HTMLVideoElement | null>;
    const view = renderHook(() =>
      useHlsPlayer({ videoRef, camera: cam(), mode: 'live', isFocused: true, onFatalError }),
    );
    h.instances[0].levels = [{ height: 720 }];
    return { ...view, onFatalError };
  }

  it('shows no signal but keeps reloading the source at a slow pace', () => {
    const { result } = render();
    const hls = h.instances[0];
    exhaust(hls);
    expect(result.current.error).toBe(true);
    const loads = hls.loadSource.mock.calls.length;
    act(() => vi.advanceTimersByTime(15_000));
    expect(hls.loadSource.mock.calls.length).toBe(loads + 1);
    act(() => hls.emit('e', NETWORK_DOWN));
    act(() => vi.advanceTimersByTime(15_000));
    expect(hls.loadSource.mock.calls.length).toBe(loads + 2);
  });

  it('reports the loss once, not on every slow retry', () => {
    const { onFatalError } = render();
    const hls = h.instances[0];
    exhaust(hls);
    for (let i = 0; i < 4; i++) {
      act(() => vi.advanceTimersByTime(15_000));
      act(() => hls.emit('e', NETWORK_DOWN));
    }
    expect(onFatalError).toHaveBeenCalledTimes(1);
  });

  it('clears no signal once media is buffered again', () => {
    const { result } = render();
    const hls = h.instances[0];
    exhaust(hls);
    act(() => vi.advanceTimersByTime(15_000));
    act(() => hls.emit('fb'));
    expect(result.current.error).toBe(false);
  });

  it('a refused token is not slow-retried', () => {
    const { result } = render();
    const hls = h.instances[0];
    act(() => hls.emit('e', AUTH_ERROR));
    const loads = hls.loadSource.mock.calls.length;
    act(() => vi.advanceTimersByTime(120_000));
    expect(hls.loadSource.mock.calls.length).toBe(loads);
    expect(result.current.error).toBe(true);
  });
});

describe('useHlsPlayer — token recovery while the viewer is in DVR', () => {
  beforeEach(() => {
    h.instances.length = 0;
  });

  it('the rebuilt instance starts where the viewer was and keeps the DVR catch-up', () => {
    const videoRef = { current: document.createElement('video') } as RefObject<HTMLVideoElement | null>;
    const { rerender } = renderHook(
      ({ camera, dvrActive }: { camera: LiveCamera; dvrActive: boolean }) =>
        useHlsPlayer({ videoRef, camera, mode: 'live', isFocused: true, dvrActive }),
      { initialProps: { camera: cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t1' }), dvrActive: true } },
    );
    videoRef.current!.currentTime = 282;
    act(() => h.instances[0].emit('e', AUTH_ERROR));
    rerender({ camera: cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t2' }), dvrActive: true });
    expect(h.instances).toHaveLength(2);
    expect(h.instances[1].config.startPosition).toBe(282);
    expect(h.instances[1].config.liveMaxLatencyDurationCount).toBe(Infinity);
  });

  it('at the live edge the rebuilt instance starts at live as usual', () => {
    const videoRef = { current: document.createElement('video') } as RefObject<HTMLVideoElement | null>;
    const { rerender } = renderHook(
      ({ camera }: { camera: LiveCamera }) => useHlsPlayer({ videoRef, camera, mode: 'live', isFocused: true }),
      { initialProps: { camera: cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t1' }) } },
    );
    videoRef.current!.currentTime = 386;
    act(() => h.instances[0].emit('e', AUTH_ERROR));
    rerender({ camera: cam({ manifestPath: '/origin/pkg-1/master.m3u8?pt=t2' }) });
    expect(h.instances[1].config.startPosition).toBeUndefined();
  });
});

describe('useHlsPlayer — a panel off screen', () => {
  beforeEach(() => {
    h.instances.length = 0;
    watchdog.reach = null;
  });

  type Props = { suspended: boolean; dvrActive?: boolean; positionMs?: number };
  const setup = (mode: 'live' | 'replay', first: Props, clockRef = { current: null as { epochMs: number; sampledAt: number } | null }) => {
    const video = document.createElement('video');
    video.play = vi.fn(() => Promise.resolve());
    video.pause = vi.fn();
    const videoRef = { current: video } as RefObject<HTMLVideoElement | null>;
    const coverage = [{ startsAtMs: 100_000, endsAtMs: 200_000, localStartSec: 0 }];
    const camera = cam();
    const view = renderHook(
      (props: Props) => useHlsPlayer({ videoRef, camera, mode, isFocused: false, clockRef, coverage, ...props }),
      { initialProps: first },
    );
    const hls = h.instances[0];
    hls.levels = [{ height: 1080 }, { height: 360 }];
    return { ...view, video, hls };
  };
  // Segments of 2 s, the first one filmed at epoch 1_000_000.
  const details = { fragments: Array.from({ length: 60 }, (_, i) => ({ start: i * 2, programDateTime: 1_000_000 + i * 2000 })) };

  it('built off screen, it does not autoplay nor load', () => {
    const { hls, video } = setup('live', { suspended: true });
    act(() => hls.emit('m'));
    expect(hls.config.autoStartLoad).toBe(false);
    expect(video.play).not.toHaveBeenCalled();
  });

  it('a network retry does not restart a suspended download', () => {
    vi.useFakeTimers();
    const { hls } = setup('live', { suspended: true });
    act(() => hls.emit('e', { fatal: true, type: 'network', details: 'x' }));
    act(() => vi.advanceTimersByTime(6000));
    expect(hls.startLoad).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('live: rejoins at the instant the primary was showing, even rewound', () => {
    const clockRef = { current: null as { epochMs: number; sampledAt: number } | null };
    const { hls, video, rerender } = setup('live', { suspended: false, dvrActive: true }, clockRef);
    video.currentTime = 4;
    hls.hasEnoughToStart = true;
    rerender({ suspended: true, dvrActive: true });
    expect(hls.stopLoad).toHaveBeenCalled();
    expect(video.pause).toHaveBeenCalled();

    clockRef.current = { epochMs: 1_050_000, sampledAt: performance.now() };
    rerender({ suspended: false, dvrActive: true });
    clockRef.current = null; // the old primary's cleanup
    expect(hls.startLoad).toHaveBeenCalled();
    act(() => hls.emit('lu', { details }));
    expect(video.currentTime).toBeCloseTo(50, 0);
  });

  it('live without a clock: rejoins at the live edge', () => {
    const { hls, video, rerender } = setup('live', { suspended: false });
    video.currentTime = 4;
    hls.hasEnoughToStart = true;
    rerender({ suspended: true });
    rerender({ suspended: false });
    watchdog.reach = 110;
    act(() => hls.emit('lu', { details }));
    expect(video.currentTime).toBe(110);
  });
  it('replay: rejoins at the instant of the event, paused or not', () => {
    const { hls, video, rerender } = setup('replay', { suspended: true, positionMs: 100_000 });
    rerender({ suspended: false, positionMs: 142_000 });
    expect(video.currentTime).toBe(42);
    expect(hls.startLoad).toHaveBeenCalledWith(42);
  });
});
