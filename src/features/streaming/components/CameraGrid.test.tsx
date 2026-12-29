/**
 * Live seek commands are addressed to ONE camera. Each live camera is its own
 * media timeline, so an offset taken from camera A is meaningless on camera B —
 * and the primary role can move to B without any explicit promotion, e.g. when
 * the picker deselects the camera that is currently main.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { CameraGrid } from './CameraGrid';
import type { LiveCamera } from '../types/live.types';

const h = vi.hoisted(() => {
  const instances: InstanceType<typeof MockHls>[] = [];
  class MockHls {
    static isSupported = () => true;
    static Events = {
      MANIFEST_PARSED: 'hlsManifestParsed',
      AUDIO_TRACKS_UPDATED: 'hlsAudioTracksUpdated',
      ERROR: 'hlsError',
      LEVEL_UPDATED: 'hlsLevelUpdated',
    };
    static ErrorDetails = { BUFFER_STALLED_ERROR: 'bufferStalledError' };
    config: Record<string, unknown>;
    levels: { height: number }[] = [];
    audioTracks: { id: number; name: string }[] = [];
    audioTrack = -1;
    autoLevelEnabled = true;
    loadLevel = -1;
    nextLevel = -1;
    startLoad = vi.fn();
    stopLoad = vi.fn();
    off = vi.fn();
    liveSyncPosition: number | undefined = undefined;
    loadSource = vi.fn();
    attachMedia = vi.fn();
    destroy = vi.fn();
    handlers = new Map<string, () => void>();
    on = vi.fn((evt: string, cb: () => void) => {
      this.handlers.set(evt, cb);
    });
    constructor(config: Record<string, unknown>) {
      this.config = config;
      instances.push(this);
    }
  }
  return { MockHls, instances };
});

vi.mock('hls.js', () => ({ default: h.MockHls }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/analytics/tracking', () => ({ useAnalytics: () => ({ track: vi.fn() }) }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

beforeEach(() => {
  Object.defineProperty(HTMLMediaElement.prototype, 'play', {
    configurable: true, writable: true, value: vi.fn(() => Promise.resolve()),
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
    configurable: true, writable: true, value: vi.fn(),
  });
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const cam = (id: string): LiveCamera => ({
  cameraId: id,
  name: id,
  slug: id,
  live: true,
  priority: 1,
  manifestPath: `/origin/${id}/master.m3u8`,
  llPath: null,
});

const cameras = [cam('cam-a'), cam('cam-b')];

const baseProps = {
  cameras,
  globalMuted: true,
  onGlobalMutedChange: vi.fn(),
  audioCameraId: null,
  onAudioCameraChange: vi.fn(),
  volume: 1,
  viewMode: 'main-rail' as const,
  onViewModeChange: vi.fn(),
  onMainCameraChange: vi.fn(),
};

// [cam-a's <video>, cam-b's <video>] — CameraGrid renders one panel per stage
// camera, in `cameras` order, and never unmounts them.
const videos = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('video')) as HTMLVideoElement[];

describe('CameraGrid — live seek command routing', () => {
  it('applies a live seek only to the camera it was issued for', () => {
    const { container } = render(
      <CameraGrid
        {...baseProps}
        activeCameraIds={['cam-a', 'cam-b']}
        mainCameraId="cam-a"
        seekCommand={{ time: 1200, token: 1, cameraId: 'cam-a' }}
      />,
    );
    const [a, b] = videos(container);
    expect(a.currentTime).toBe(1200);
    expect(b.currentTime).toBe(0);
  });

  it('does not replay a stale seek onto the camera promoted by DESELECTING the main one', () => {
    const seekCommand = { time: 1200, token: 1, cameraId: 'cam-a' };
    const { container, rerender } = render(
      <CameraGrid
        {...baseProps}
        activeCameraIds={['cam-a', 'cam-b']}
        mainCameraId="cam-a"
        seekCommand={seekCommand}
      />,
    );

    // The picker deselects cam-a. mainCameraId still names it (LivePlayer only
    // updates activeCameraIds here), so the primary falls through to cam-b —
    // with the seek command from cam-a's unrelated timeline still live.
    rerender(
      <CameraGrid
        {...baseProps}
        activeCameraIds={['cam-b']}
        mainCameraId="cam-a"
        seekCommand={seekCommand}
      />,
    );

    expect(videos(container)[1].currentTime).toBe(0);
  });

  it('replay still seeks every panel together', () => {
    const { container } = render(
      <CameraGrid
        {...baseProps}
        mode="replay"
        activeCameraIds={['cam-a', 'cam-b']}
        mainCameraId="cam-a"
        seekCommand={{ time: 42, token: 1 }}
      />,
    );
    expect(videos(container).map((v) => v.currentTime)).toEqual([42, 42]);
  });
});

// Regression guard: the drawer's chrome (z-index 21) and the inactive-camera
// tiles it hosts (z-index 22) live in the SAME stacking context inside
// `.stage` on purpose — a fix that moves the chrome to a different context
// (e.g. portaling it elsewhere) reorders it above the tiles and swallows
// their clicks, even though nothing here visually changes. This click must
// keep reaching the tile.
describe('CameraGrid — camera drawer selection', () => {
  it('selecting an inactive camera from the drawer still activates and promotes it', () => {
    const onToggleCamera = vi.fn();
    const onMainCameraChange = vi.fn();
    const { container } = render(
      <CameraGrid
        {...baseProps}
        cameras={[cam('cam-a'), cam('cam-b'), cam('cam-c')]}
        activeCameraIds={['cam-a']}
        mainCameraId="cam-a"
        pickerOpen
        onToggleCamera={onToggleCamera}
        onMainCameraChange={onMainCameraChange}
      />,
    );

    const tile = container.querySelector('[role="button"]') as HTMLElement;
    expect(tile).toBeTruthy();
    fireEvent.click(tile);

    expect(onToggleCamera).toHaveBeenCalledWith('cam-b');
    expect(onMainCameraChange).toHaveBeenCalledWith('cam-b');
  });
});

describe('CameraGrid quality by height', () => {
  const parse = (hls: (typeof h.instances)[number], ladder: number[]) => {
    hls.levels = ladder.map((height) => ({ height }));
    act(() => hls.handlers.get(h.MockHls.Events.MANIFEST_PARSED)?.());
    return hls;
  };
  // cam-a has 4 rungs, cam-b has 3 and no 720.
  const renderGrid = (selectedHeight: number) => {
    h.instances.length = 0;
    render(<CameraGrid
        {...baseProps}
        activeCameraIds={['cam-a', 'cam-b']}
        mainCameraId="cam-a"
        selectedHeight={selectedHeight}
      />);
    const [a, b] = h.instances;
    return { a: parse(a, [1080, 720, 480, 360]), b: parse(b, [1080, 480, 360]) };
  };

  it('the main view follows the viewer, the PiP loads only what its size needs', () => {
    const { a, b } = renderGrid(720);
    expect(a.levels[a.nextLevel].height).toBe(720);
    expect(b.levels[b.nextLevel].height).toBe(360);
  });

  it('auto stays auto on the main view only', () => {
    const { a, b } = renderGrid(-1);
    expect(a.nextLevel).toBe(-1);
    expect(b.levels[b.nextLevel].height).toBe(360);
  });
});

describe('CameraGrid — cameras off screen', () => {
  const three = [cam('cam-a'), cam('cam-b'), cam('cam-c')];
  const grid = (over: Partial<Parameters<typeof CameraGrid>[0]>) => (
    <CameraGrid {...baseProps} cameras={three} activeCameraIds={['cam-a', 'cam-b']} mainCameraId="cam-a" {...over} />
  );

  it('download nothing: neither the unselected one nor the active ones hidden by solo', () => {
    h.instances.length = 0;
    const { rerender } = render(grid({}));
    const [a, b, c] = h.instances;
    expect([a, b, c].map((hls) => hls.config.autoStartLoad)).toEqual([true, true, false]);

    rerender(grid({ viewMode: 'solo' }));
    expect(a.stopLoad).not.toHaveBeenCalled();
    expect(b.stopLoad).toHaveBeenCalled();
  });

  it('start downloading when the picker shows them, on the same player', () => {
    h.instances.length = 0;
    const { rerender } = render(grid({}));
    const c = h.instances[2];
    c.levels = [{ height: 1080 }, { height: 360 }];
    rerender(grid({ pickerOpen: true }));
    expect(c.startLoad).toHaveBeenCalled();
    expect(h.instances).toHaveLength(3);
  });
});
