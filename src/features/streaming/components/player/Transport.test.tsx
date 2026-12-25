/**
 * Each control reads the shell from the Player context and drives the matching
 * setter — asserted through the DOM the viewer actually sees, not by spying on
 * the shell. Quality levels only exist once a CameraGrid reports them, so the
 * quality case mounts a Player.Stage whose (stubbed) grid reports two.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Player } from './Player';
import { Transport } from './Transport';
import { usePlayerShell } from '../../hooks/use-player-shell';
import type { UsePlayerShellOptions } from '../../hooks/use-player-shell';
import type { QualityLevel } from '../../hooks/use-hls-player';
import type { LiveCamera } from '../../types/live.types';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key, useLocale: () => 'en' }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/features/reports', () => ({ ReportButton: () => null }));
vi.mock('@/features/account/hooks/use-auth', () => ({ useAuth: () => ({ isLoggedIn: true, user: null }) }));
const mockTrack = vi.hoisted(() => vi.fn());
const mockAnalytics = vi.hoisted(() => ({ track: mockTrack }));
vi.mock('@/lib/analytics/tracking', () => ({ useAnalytics: () => mockAnalytics }));
vi.mock('@live-show/analytics-sdk/react', () => ({ TrackFeature: ({ children }: { children: unknown }) => children }));
vi.mock('../RecommendedOverlay', () => ({ RecommendedOverlay: () => null }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/advertisements/components/PauseAdTakeover', () => ({ PauseAdTakeover: () => null }));

// The stub reports a ladder on mount, which is the only way shell.quality gets
// levels — the quality menu does not exist until it does.
vi.mock('../CameraGrid', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../CameraGrid')>();
  const { useEffect } = await import('react');
  return {
    ...mod,
    CameraGrid: ({ onLevelsReady }: { onLevelsReady?: (levels: QualityLevel[]) => void }) => {
      useEffect(() => {
        onLevelsReady?.([{ index: 0, height: 720 }, { index: 1, height: 1080 }]);
      }, [onLevelsReady]);
      return <div data-testid="grid" />;
    },
  };
});

const cam = (cameraId: string, priority: number): LiveCamera => ({
  cameraId, name: `Cam ${cameraId}`, slug: cameraId, priority, manifestPath: `/live/${cameraId}.m3u8`, llPath: null, live: true, thumbnailUrl: null, coverage: [],
});

function Harness({ options, children, mode = 'live' }: { options: UsePlayerShellOptions; children: ReactNode; mode?: 'live' | 'replay' }) {
  const shell = usePlayerShell(options);
  return (
    <Player.Root shell={shell} mode={mode} eventId="evt-1" title="Show">
      <Player.Transport>{children}</Player.Transport>
    </Player.Root>
  );
}

beforeEach(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  mockTrack.mockClear();
});

const camWithTracks = (cameraId: string, languages: string[]): LiveCamera => ({
  ...cam(cameraId, 1),
  audioTracks: languages.map((language, index) => ({ index, language, label: null, default: index === 0 })),
});

describe('Transport.AudioTrack', () => {
  beforeEach(() => localStorage.clear());

  it('is hidden when the audio camera has a single track', () => {
    const { queryByLabelText } = render(
      <Harness options={{ cameras: [cam('a', 1)] }}><Transport.AudioTrack /></Harness>,
    );
    expect(queryByLabelText('chooseAudioTrack')).toBeNull();
  });

  it('lists tracks by language name, marks the default and stores the pick', () => {
    const { getByLabelText, getByText, queryByText } = render(
      <Harness options={{ cameras: [camWithTracks('a', ['por', 'eng'])] }}><Transport.AudioTrack /></Harness>,
    );
    fireEvent.click(getByLabelText('chooseAudioTrack'));
    expect(getByText('audioTrackDefault')).toBeTruthy();
    expect(queryByText('por')).toBeNull();
    fireEvent.click(getByText('English'));
    expect(JSON.parse(localStorage.getItem('ls_audio_language') ?? '{}')).toEqual({ language: 'eng', index: 1 });
  });

  it('switches without rebuilding the player', () => {
    const { getByLabelText, getByText } = render(
      <Harness options={{ cameras: [camWithTracks('a', ['por', 'eng'])] }}>
        <Transport.AudioTrack />
      </Harness>,
    );
    const trigger = getByLabelText('chooseAudioTrack');
    fireEvent.click(trigger);
    fireEvent.click(getByText('English'));
    expect(getByLabelText('chooseAudioTrack')).toBe(trigger); // same node: the tree was not remounted
  });

  it('falls back to "Track N" for a track with no language', () => {
    const { getByLabelText, getByText } = render(
      <Harness options={{ cameras: [camWithTracks('a', ['por', 'und'])] }}><Transport.AudioTrack /></Harness>,
    );
    fireEvent.click(getByLabelText('chooseAudioTrack'));
    expect(getByText('audioTrackN')).toBeTruthy();
  });

  it('shows the active language as the trigger label', () => {
    const { getByLabelText } = render(
      <Harness options={{ cameras: [camWithTracks('a', ['por', 'eng'])] }}><Transport.AudioTrack /></Harness>,
    );
    expect(getByLabelText('chooseAudioTrack').textContent).toContain('Portuguese');
  });

  it('Esc closes the panel and returns focus to the trigger', () => {
    const { getByLabelText, queryByRole } = render(
      <Harness options={{ cameras: [camWithTracks('a', ['por', 'eng'])] }}><Transport.AudioTrack /></Harness>,
    );
    const trigger = getByLabelText('chooseAudioTrack');
    fireEvent.click(trigger);
    expect(queryByRole('dialog')).toBeTruthy();
    expect(document.activeElement).toBe(queryByRole('dialog')!.querySelector('[aria-pressed="true"]'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('keeps the panel close as a button named closePanel', () => {
    const { getByLabelText, getByRole } = render(
      <Harness options={{ cameras: [camWithTracks('a', ['por', 'eng'])] }}><Transport.AudioTrack /></Harness>,
    );
    fireEvent.click(getByLabelText('chooseAudioTrack'));
    expect(getByRole('button', { name: 'closePanel' })).toBeInTheDocument();
  });

  it('closes from the scrim and from the close button', () => {
    const { getByLabelText, getByTestId, queryByRole } = render(
      <Harness options={{ cameras: [camWithTracks('a', ['por', 'eng'])] }}><Transport.AudioTrack /></Harness>,
    );
    fireEvent.click(getByLabelText('chooseAudioTrack'));
    fireEvent.click(getByTestId('panel-scrim'));
    expect(queryByRole('dialog')).toBeNull();
    fireEvent.click(getByLabelText('chooseAudioTrack'));
    fireEvent.click(getByLabelText('closePanel'));
    expect(queryByRole('dialog')).toBeNull();
  });

  it('is available in replay mode too', () => {
    const { getByLabelText } = render(
      <Harness mode="replay" options={{ cameras: [camWithTracks('a', ['por', 'eng'])] }}><Transport.AudioTrack /></Harness>,
    );
    expect(getByLabelText('chooseAudioTrack')).toBeTruthy();
  });
});

describe('Transport controls', () => {
  it('renders whatever badge it is given, in declaration order', () => {
    const { container } = render(
      <Harness options={{ cameras: [cam('a', 1)] }}>
        <Transport.Play />
        <Transport.Badge><span>BADGE</span></Transport.Badge>
        <Transport.Spacer />
        <Transport.Fullscreen />
      </Harness>,
    );
    const labels = Array.from(container.querySelectorAll('button, span')).map((el) => el.textContent);
    expect(labels).toContain('BADGE');
    const play = container.querySelector('[aria-label="pause"]')!;
    const badge = container.querySelector('span')!;
    expect(play.compareDocumentPosition(badge) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  // Regression: channel mode (no scrubber) used to declare its spacer-or-
  // scrubber slot BEFORE Volume, which pushed the volume control into the
  // right-hand cluster whenever there's no scrubber (channel mode; live
  // before DVR opens). Volume belongs to the LEFT of the spacer, same as the
  // pre-refactor TransportBar's `Play → Badge → [Scrubber] → Volume →
  // [Spacer] → AudioCamera → Quality → Pip → Fullscreen` order.
  it('channel composition keeps Volume left of the Spacer, ahead of the right cluster', () => {
    const { container, getByLabelText, getByText } = render(
      <Harness options={{ cameras: [cam('a', 1), cam('b', 2)] }}>
        <Transport.Badge><span>BADGE</span></Transport.Badge>
        <Transport.Volume />
        <Transport.Spacer />
        <Transport.AudioCamera />
        <Transport.Quality />
        <Transport.Pip />
        <Transport.Fullscreen />
      </Harness>,
    );
    const badge = getByText('BADGE');
    const volume = getByLabelText('mute');
    const spacer = container.querySelector('[class*="spacer"]')!;
    const audioCamera = getByLabelText('chooseAudioCamera');
    const pip = getByLabelText('Picture-in-Picture');
    const fullscreen = getByLabelText('enterFullscreen');
    const following = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(badge.compareDocumentPosition(volume) & following).toBeTruthy();
    expect(volume.compareDocumentPosition(spacer) & following).toBeTruthy();
    expect(spacer.compareDocumentPosition(audioCamera) & following).toBeTruthy();
    expect(spacer.compareDocumentPosition(pip) & following).toBeTruthy();
    expect(spacer.compareDocumentPosition(fullscreen) & following).toBeTruthy();
  });

  it('Play toggles shell.paused', () => {
    const { getByLabelText, queryByLabelText } = render(
      <Harness options={{ cameras: [cam('a', 1)] }}><Transport.Play /></Harness>,
    );
    fireEvent.click(getByLabelText('pause'));
    expect(getByLabelText('play')).toBeTruthy();
    expect(queryByLabelText('pause')).toBeNull();
  });

  it('Scrubber spans the given range and reports seeks', () => {
    const onSeek = vi.fn();
    const { getByLabelText, getByText } = render(
      <Harness options={{ cameras: [cam('a', 1)] }}>
        <Transport.Scrubber min={0} max={3606} value={1200} onSeek={onSeek} leadingLabel="-40:00" trailingLabel="60:06" />
      </Harness>,
    );
    const slider = getByLabelText('seekPosition') as HTMLInputElement;
    expect(slider.min).toBe('0');
    expect(slider.max).toBe('3606');
    expect(slider.value).toBe('1200');
    expect(getByText('-40:00')).toBeTruthy();
    expect(getByText('60:06')).toBeTruthy();
    fireEvent.change(slider, { target: { value: '900' } });
    expect(onSeek).toHaveBeenCalledWith(900);
  });

  it('Volume drives shell.audio.setGlobalMuted and setVolume', () => {
    const { getByLabelText } = render(
      <Harness options={{ cameras: [cam('a', 1)] }}><Transport.Volume /></Harness>,
    );
    fireEvent.click(getByLabelText('mute'));
    expect(getByLabelText('unmute')).toBeTruthy();
    // Moving the slider both sets the volume and lifts the mute.
    fireEvent.change(getByLabelText('volume'), { target: { value: '0.4' } });
    expect((getByLabelText('volume') as HTMLInputElement).value).toBe('0.4');
    expect(getByLabelText('mute')).toBeTruthy();
  });

  it('AudioCamera only appears with more than one camera, and unmutes on pick', () => {
    const single = render(
      <Harness options={{ cameras: [cam('a', 1)] }}><Transport.AudioCamera /><Transport.Volume /></Harness>,
    );
    expect(single.queryByLabelText('chooseAudioCamera')).toBeNull();
    single.unmount();

    const { getByLabelText, getByText } = render(
      <Harness options={{ cameras: [cam('a', 1), cam('b', 2)], initialAudio: { muted: true, volume: 1 } }}>
        <Transport.AudioCamera />
        <Transport.Volume />
      </Harness>,
    );
    expect(getByLabelText('unmute')).toBeTruthy();
    fireEvent.click(getByLabelText('chooseAudioCamera'));
    fireEvent.click(getByText('Cam b'));
    // handleAudioCameraChange treats picking a source as "I want to hear this".
    expect(getByLabelText('mute')).toBeTruthy();
  });

  it('Quality lists the reported ladder and applies the pick', () => {
    function QualityHarness() {
      const shell = usePlayerShell({ cameras: [cam('a', 1)] });
      return (
        <Player.Root shell={shell} mode="live" eventId="evt-1" title="Show">
          <Player.Stage />
          <Player.Transport><Transport.Quality /></Player.Transport>
        </Player.Root>
      );
    }
    const { getByText, container } = render(<QualityHarness />);
    fireEvent.click(getByText('Auto'));
    fireEvent.click(getByText('720p'));
    // The trigger (not a leftover menu item — the menu closes on select)
    // relabels itself from the picked level, proving onSelectLevel actually
    // reached shell.quality rather than just asserting the same text that
    // was already on screen as a menu item before the click.
    const trigger = container.querySelector('[class*="qualityBtn"]')!;
    expect(trigger.textContent).toBe('720p');
    expect(mockTrack).toHaveBeenCalledWith('quality_changed', {
      eventId: 'evt-1',
      from: 'auto',
      to: '720p',
      auto: false,
    });
  });

  it('Quality does not track when the same level is re-picked', () => {
    function QualityHarness() {
      const shell = usePlayerShell({ cameras: [cam('a', 1)] });
      return (
        <Player.Root shell={shell} mode="live" eventId="evt-1" title="Show">
          <Player.Stage />
          <Player.Transport><Transport.Quality /></Player.Transport>
        </Player.Root>
      );
    }
    const { getByText } = render(<QualityHarness />);
    mockTrack.mockClear(); // drop the player_opened call from Player.Stage's own mount effect
    fireEvent.click(getByText('Auto')); // opens the menu (trigger)
    fireEvent.click(getByText('qualityAuto')); // re-picks the already-active level (menu item; next-intl mocked to echo the key)
    expect(mockTrack).not.toHaveBeenCalledWith('quality_changed', expect.anything());
  });

  it('Pip and Fullscreen call the shell handlers', () => {
    const togglePictureInPicture = vi.fn();
    const toggleFullscreen = vi.fn();
    function PipHarness() {
      const shell = usePlayerShell({ cameras: [cam('a', 1)] });
      const stubShell = { ...shell, togglePictureInPicture, toggleFullscreen };
      return (
        <Player.Root shell={stubShell} mode="live" eventId="evt-1" title="Show">
          <Player.Transport>
            <Transport.Pip />
            <Transport.Fullscreen />
          </Player.Transport>
        </Player.Root>
      );
    }
    const { getByLabelText } = render(<PipHarness />);
    // The buttons must reach the shell's own handlers, not just render without
    // throwing (jsdom has no PiP/fullscreen API to actually exercise).
    fireEvent.click(getByLabelText('Picture-in-Picture'));
    expect(togglePictureInPicture).toHaveBeenCalledTimes(1);
    fireEvent.click(getByLabelText('enterFullscreen'));
    expect(toggleFullscreen).toHaveBeenCalledTimes(1);
  });
});

describe('Transport.Scrubber — chapters', () => {
  const base = { min: 0, max: 600_000, value: 0, onSeek: vi.fn(), leadingLabel: '0:00' };
  const options = { cameras: [cam('a', 1)] };

  it('stays the plain track when no chapters are passed (live never passes any)', () => {
    const { container } = render(<Harness options={options}><Transport.Scrubber {...base} /></Harness>);
    expect(container.querySelector('[data-chapter-track]')).toBeNull();
    expect(container.querySelector('input[type="range"]')).not.toBeNull();
  });

  it('stays the plain track for an empty chapter list', () => {
    const { container } = render(<Harness options={options}><Transport.Scrubber {...base} chapters={[]} /></Harness>);
    expect(container.querySelector('[data-chapter-track]')).toBeNull();
  });

  it('segments the track around the same native range when chapters are passed', () => {
    const chapters = [{ id: 'c1', stageId: null, startsAtMs: 0, endsAtMs: 60_000, title: 'Intro', description: null, artists: [] }];
    const { container, getByText } = render(
      <Harness options={options}><Transport.Scrubber {...base} chapters={chapters} /></Harness>,
    );
    const track = container.querySelector('[data-chapter-track]')!;
    expect(track.querySelector('input[type="range"][aria-label="seekPosition"]')).not.toBeNull();
    expect(getByText('Intro')).toBeTruthy();
  });
});
