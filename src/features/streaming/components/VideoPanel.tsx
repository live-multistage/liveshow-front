'use client';

import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { Maximize2, Volume2, VolumeX } from 'lucide-react';
import { useAnalytics } from '@/lib/analytics/tracking';
import type { LiveCamera } from '../types/live.types';
import { useHlsPlayer } from '../hooks/use-hls-player';
import type { QualityLevel } from '../hooks/use-hls-player';
import { useTransportControls } from '../hooks/use-transport-controls';
import type { LiveSeekCommand, LiveWindow } from '../hooks/use-transport-controls';
import { useClockSync } from '../hooks/use-clock-sync';
import type { ClockRole, ClockSample } from '../hooks/use-clock-sync';
import type { MutableRefObject } from 'react';
import type { ReplaySegmentCoverage } from '../utils/replay-timeline';
import { CameraPlaceholder } from './CameraPlaceholder';
import { CameraOfflinePoster } from './CameraOfflinePoster';
import styles from './VideoPanel.module.scss';

// Re-exported so existing importers (CameraGrid, tests) keep their paths.
export { playBestEffort } from '../hooks/use-hls-player';
export type { QualityLevel } from '../hooks/use-hls-player';

interface VideoPanelProps {
  camera: LiveCamera;
  // Display name (default resolved against the stage's cameras by the caller).
  label: string;
  // The event actually on screen — required for low_latency_fallback
  // analytics (fires from any panel, not just the primary one).
  eventId?: string;
  isActive?: boolean;
  onSelect?: () => void;
  isFocused?: boolean;
  showLabel?: boolean;
  selectedHeight?: number;
  onLevelsReady?: (levels: QualityLevel[]) => void;
  // Camera whose audio track should play through this panel's hls instance
  // (live AND replay — both use hls.js; only Safari's native HLS path, which
  // has no hls instance, is a no-op). Only the primary/unmuted panel gets
  // this — see Task 12.
  selectedAudioCameraId?: string;
  // Language track of the selected audio camera (see usePlayerAudio).
  selectedAudioTrackIndex?: number;
  // Pin this panel to the smallest rendition, overriding selectedHeight. Used
  // for background/thumbnail panels (hidden, PIP, rail, strip previews) that
  // stay decoding for instant switching but don't need full quality — cuts
  // their CPU/bandwidth. Cleared (→ auto/selectedHeight) the moment the panel
  // becomes the main view, which upshifts over a segment or two, no reload.
  lowQuality?: boolean;
  // Controlled from LivePlayer's toolbar — one mute switch for every tile,
  // not a per-panel local toggle (there was no way to reach that from the
  // toolbar where AO VIVO/fullscreen live, so it was effectively hidden).
  muted: boolean;
  onMutedChange: (muted: boolean) => void;
  // Fired when best-effort unmuted autoplay is blocked by the browser and this
  // panel falls back to muted — lets the parent sync its global mute UI.
  onAutoplayBlocked?: () => void;
  // Wall-clock camera sync (live and replay): 'master' publishes its PROGRAM-DATE-TIME
  // position into clockRef; 'follower' corrects its playback against it so
  // every camera shows the same real-world instant. See use-clock-sync.
  clockRole?: ClockRole;
  clockRef?: MutableRefObject<ClockSample | null>;
  // 'contain' (default) never crops — used for full-bleed playback (Solo,
  // Main, Grid tiles). 'cover' fills a fixed small box even if it crops —
  // used for utility thumbnails (PIP, rail) where showing the whole frame
  // matters less than a tidy uniform tile.
  fit?: 'contain' | 'cover';
  // Small thumbnails (PIP, rail) don't get their own mute toggle — audio is
  // one global choice (LivePlayer's cog menu), not per-tile at that size.
  showMuteButton?: boolean;
  // Applied via video.volume. Independent from `muted` — mute is a hard
  // on/off switch, volume only matters once unmuted. Optional: utility
  // thumbnails (PIP, rail, CameraStrip) never pass it and get the browser
  // default of 1, which is irrelevant since they're always muted anyway.
  volume?: number;
  // 'live' (default): unchanged existing behavior — auto-plays muted, seeks
  // to the live edge on Safari's native HLS path, custom mute-only overlay.
  // 'replay': VOD playback — no live-edge seek, every hls.js request
  // (manifest + segments) carries the viewer's bearer token (replay routes
  // are JWT-gated unlike live's public /origin/* serving), and play/pause/seek
  // are driven entirely by the replay Player.Transport via the props below — no native
  // <video controls>, matching the live player's own custom-chrome look.
  mode?: 'live' | 'replay';
  // Replay only. Controlled like `muted` above — every active camera's
  // <video> gets the same paused state so switching the main camera mid-
  // playback doesn't leave a background tile still running.
  paused?: boolean;
  // Live only. The viewer is scrubbed back in the DVR window — see
  // use-hls-player, which relaxes hls.js's forced catch-up and suspends the
  // focus live-edge snap while this holds.
  dvrActive?: boolean;
  // A new object (even with the same `time`) re-applies the seek — the token
  // is what triggers the effect, not the time value alone, so re-seeking to a
  // position already reached still works. Replay seeks every active panel;
  // live seeks the primary only and lets use-clock-sync pull the rest along.
  seekCommand?: LiveSeekCommand | null;
  // Replay only. This panel's own stretches of archived coverage — a camera
  // that joined the event late or dropped out has gaps the others don't, so
  // the seek command's absolute instant is translated per-panel against this
  // rather than applied as one shared offset. Omit for live and the panel
  // behaves exactly as before.
  coverage?: ReplaySegmentCoverage[];
  // Replay: instante absoluto atual do evento. É contra ele que a cobertura
  // deste painel é julgada — ver use-transport-controls.
  positionMs?: number;
  // True for exactly one active camera's panel (the current main/focused one)
  // — only that panel's native playback events drive the transport bar's
  // clock and end-of-video handling.
  isTimeSource?: boolean;
  onProgress?: (currentTime: number, duration: number, live?: LiveWindow) => void;
  onEnded?: () => void;
  // Analytics only — see use-transport-controls. Only threaded in for the
  // primary/time-source panel by CameraGrid. Quality itself isn't passed
  // here — Player.tsx already has it (shell.quality) — only latencyMode,
  // which is per-camera.
  onPlaying?: (latencyMode: string) => void;
  onBuffered?: (durationMs: number) => void;
}

export function VideoPanel({
  camera,
  label,
  eventId,
  isActive = false,
  onSelect,
  isFocused = false,
  showLabel = true,
  selectedHeight,
  onLevelsReady,
  selectedAudioCameraId,
  selectedAudioTrackIndex,
  lowQuality = false,
  muted,
  onMutedChange,
  onAutoplayBlocked,
  clockRole,
  clockRef,
  fit = 'contain',
  showMuteButton = true,
  volume = 1,
  mode = 'live',
  paused,
  dvrActive = false,
  seekCommand,
  coverage,
  positionMs,
  isTimeSource = false,
  onProgress,
  onEnded,
  onPlaying,
  onBuffered,
}: VideoPanelProps) {
  const t = useTranslations('player');
  const cameraName = label;
  const analytics = useAnalytics();
  const videoRef = useRef<HTMLVideoElement>(null);

  // Full hls.js lifecycle (build/tuning, Safari branch, levels, audio tracks,
  // LL→STANDARD fallback, live-edge focus snap) lives in the hook; analytics
  // and toasts stay here as callbacks.
  const { connecting, error, hlsRef } = useHlsPlayer({
    videoRef,
    camera,
    mode,
    isFocused,
    dvrActive,
    paused,
    selectedHeight,
    lowQuality,
    selectedAudioCameraId,
    selectedAudioTrackIndex,
    onLevelsReady,
    onAutoplayBlocked,
    onLlFallback: (reason, detail) => {
      if (eventId) {
        analytics.track('low_latency_fallback', { eventId, reason: detail ? `${reason}: ${detail}` : reason });
      }
      console.warn(`[ll-fallback] camera=${camera.cameraId} reason=${reason} detail=${detail ?? '-'}`);
    },
    onFatalError: () => {
      toast.error(t('signalLostTitle', { name: cameraName }), {
        id: `stream-error-${camera.cameraId}`,
        description: t('signalLostDesc'),
      });
    },
  });

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.volume = volume;
  }, [volume]);

  // 'll' vs 'standard' mirrors use-hls-player's own hasLl check — an
  // approximation for analytics only (it doesn't track the internal
  // fallback latch, which low_latency_fallback already reports separately).
  const latencyMode = mode === 'live' && camera.llPath ? 'll' : 'standard';

  // Stable identity is required here: use-transport-controls' playing/waiting
  // effect subscribes on this function's identity, and onProgress (fed by the
  // SAME 'timeupdate' event this effect also listens to) drives roughly 4
  // parent re-renders/sec. An inline `() => onPlaying(...)` would get a new
  // identity every one of those renders, forcing the effect to
  // unsubscribe/resubscribe constantly and silently drop any 'waiting' state
  // that happened to be pending mid-resubscribe. Reading onPlaying/latencyMode
  // through refs keeps the callback itself referentially stable across
  // renders; only an isTimeSource flip (rare) changes what's passed in.
  const onPlayingRef = useRef(onPlaying);
  onPlayingRef.current = onPlaying;
  const latencyModeRef = useRef(latencyMode);
  latencyModeRef.current = latencyMode;
  const handleTimeSourcePlaying = useCallback(() => {
    onPlayingRef.current?.(latencyModeRef.current);
  }, []);

  // Transport wiring (paused/seek/progress/ended) for replay AND the live DVR
  // scrubber — see the hook. hlsRef is what makes the live edge (rather than
  // the seekable end) reportable.
  const { outsideCoverage } = useTransportControls({
    videoRef,
    hlsRef,
    mode,
    paused,
    seekCommand,
    coverage,
    positionMs,
    cameraId: camera.cameraId,
    isTimeSource,
    onProgress,
    onEnded,
    onPlaying: onPlaying ? handleTimeSourcePlaying : undefined,
    onBuffered,
  });

  // Wall-clock sync against the primary panel (live PROGRAM-DATE-TIME, replay
  // absolute timeline via coverage).
  useClockSync({ videoRef, hlsRef, mode, role: clockRole, clockRef, coverage });

  const panelClass = [
    styles.panel,
    isFocused ? styles.panelFocused : '',
    isActive ? styles.panelActive : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={panelClass} onClick={onSelect}>
      <video
        ref={videoRef}
        className={styles.video}
        style={{ objectFit: fit }}
        data-focused={isFocused}
        autoPlay={mode !== 'replay'}
        muted={muted}
        playsInline
      />

      {!camera.live ? (
        // Camera has no live feed (live) / no archived segment (replay) — a
        // poster fills its slot instead of attempting HLS, so the tile stays
        // in its grid position rather than disappearing. The <video> element
        // above stays mounted underneath (never removed from the tree), so
        // when the camera flips live on the next poll this overlay just
        // unmounts and playback starts on the SAME panel — no remount.
        <CameraOfflinePoster thumbnailUrl={camera.thumbnailUrl} />
      ) : (
        <>
          {outsideCoverage && <CameraPlaceholder />}

          {connecting && (
            <div className={styles.panelError}>
              {mode === 'replay' ? t('replayUnavailable') : t('connecting')}
            </div>
          )}
          {!connecting && error && <div className={styles.panelError}>{t('noSignal')}</div>}
        </>
      )}

      <div className={styles.topBar}>
        {showLabel && (
          <div className={styles.topLeft}>
            {mode === 'live' && (
              <span className={styles.liveBadge}>
                <span className={styles.liveDot} />
                LIVE
              </span>
            )}
            <span className={styles.cameraLabel}>{cameraName}</span>
          </div>
        )}
        {showMuteButton && mode === 'live' && (
          <button
            className={styles.muteBtn}
            onClick={(e) => {
              e.stopPropagation();
              onMutedChange(!muted);
            }}
          >
            {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
          </button>
        )}
      </div>

      {onSelect && (
        <div className={styles.hoverExpand}>
          <div className={styles.hoverExpandInner}>
            <Maximize2 size={18} />
          </div>
        </div>
      )}
    </div>
  );
}
