'use client';

import { playerCameraName } from '../../utils/player-labels';
import type { ReactNode } from 'react';
import { Settings, Headphones, PictureInPicture, Maximize, Minimize } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { SeekSlider } from '../SeekSlider';
import type { ReplayChapter } from '../../types/live.types';
import { ChapterTrack } from '../chapters/ChapterTrack';
import { PlayPauseButton } from '../transport/PlayPauseButton';
import { VolumeControl } from '../transport/VolumeControl';
import { PlayerMenu } from '../transport/PlayerMenu';
import controls from '../transport/transport-controls.module.scss';
import { useAnalytics } from '@/lib/analytics/tracking';
import { AUTO_LEVEL, qualityAnalyticsLabel } from '../../hooks/use-quality-levels';
import { usePlayer } from './PlayerContext';
import { useStreamLabels } from '@/features/streams/utils/stream-labels';
import styles from './Transport.module.scss';

// <LiveBadge/> or <ReplayBadge/> — the bar doesn't know which mode it serves.
function Badge({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

function Play() {
  const { shell } = usePlayer();
  return <PlayPauseButton paused={shell.paused} onTogglePlay={shell.togglePlay} />;
}

// Mode-agnostic scrubber: live feeds it the DVR window (see
// transport/live-scrubber.ts), replay the absolute event timeline.
export interface TransportScrubber {
  min: number;
  max: number;
  value: number;
  onSeek: (value: number) => void;
  leadingLabel: string;
  trailingLabel?: string;
  // Replay chapters already narrowed to the stage on screen. Absent or
  // empty → the plain track (live never passes any).
  chapters?: ReplayChapter[];
}

function Scrubber({ min, max, value, onSeek, leadingLabel, trailingLabel, chapters }: TransportScrubber) {
  const t = useTranslations('player');
  const slider = <SeekSlider min={min} max={max} value={value} onSeek={onSeek} ariaLabel={t('seekPosition')} />;
  return (
    <div className={styles.seekGroup}>
      <span className={styles.timeLabel}>{leadingLabel}</span>
      {chapters && chapters.length > 0 ? (
        <ChapterTrack chapters={chapters} min={min} max={max} value={value}>
          {slider}
        </ChapterTrack>
      ) : (
        slider
      )}
      {trailingLabel && <span className={styles.timeLabel}>{trailingLabel}</span>}
    </div>
  );
}

// Declared after the volume control by a mode that has no scrubber (a channel
// has no archive behind the origin window). The scrubber already stretches,
// so a second flexible gap alongside it would halve it — never declare both.
function Spacer() {
  return <div className={styles.spacer} />;
}

function Volume() {
  const { shell } = usePlayer();
  const { audio } = shell;
  return (
    <VolumeControl
      muted={audio.globalMuted}
      onToggleMute={() => audio.setGlobalMuted((m) => !m)}
      volume={audio.volume}
      onVolumeChange={audio.setVolume}
    />
  );
}

function AudioCamera() {
  const { shell } = usePlayer();
  const t = useTranslations('player');
  const labels = useStreamLabels();
  const { stageCameras, audio } = shell;

  if (stageCameras.length <= 1) return null;

  return (
    <PlayerMenu
      items={stageCameras.map((camera) => ({ id: camera.cameraId, label: playerCameraName(labels, camera, stageCameras) }))}
      activeId={audio.effectiveAudioCameraId}
      onSelect={audio.handleAudioCameraChange}
      trigger={<Settings size={16} />}
      triggerClassName={controls.iconBtn}
      ariaLabel={t('chooseAudioCamera')}
      title={t('chooseAudioCamera')}
    />
  );
}

// Display name of an ISO 639 code in the viewer's locale; null for 'und' or a
// code the runtime can't name (the caller shows "Faixa N" instead).
function languageName(code: string, locale: string): string | null {
  if (code === 'und') return null;
  try {
    const name = new Intl.DisplayNames([locale], { type: 'language' }).of(code);
    return name && name !== code ? name : null;
  } catch {
    return null;
  }
}

function AudioTrack() {
  const { shell } = usePlayer();
  const t = useTranslations('player');
  const locale = useLocale();
  const { audioTracks, effectiveAudioTrackIndex, handleAudioLanguageChange } = shell.audio;

  if (audioTracks.length < 2) return null;

  const defaultTrack = audioTracks.find((track) => track.default);
  const items = audioTracks.map((track) => ({
    id: String(track.index),
    label: track.label ?? languageName(track.language, locale) ?? t('audioTrackN', { n: track.index + 1 }),
  }));
  const activeId = String(effectiveAudioTrackIndex);

  return (
    <PlayerMenu
      items={items}
      activeId={activeId}
      onSelect={(id) => {
        const track = audioTracks.find((x) => String(x.index) === id);
        if (track) handleAudioLanguageChange(track.language, track.index);
      }}
      trigger={<Headphones size={16} />}
      triggerClassName={controls.iconBtn}
      ariaLabel={t('chooseAudioTrack')}
      title={t('chooseAudioTrack')}
      panel={{
        eyebrow: t('chooseAudioTrack'),
        defaultId: defaultTrack && String(defaultTrack.index),
        defaultTag: t('audioTrackDefault'),
        openTriggerClassName: controls.iconBtnOpen,
        closeLabel: t('closePanel'),
        triggerLabel: items.find((item) => item.id === activeId)?.label,
      }}
    />
  );
}

function Quality() {
  const { shell, playbackEventId } = usePlayer();
  const t = useTranslations('player');
  const analytics = useAnalytics();
  const { levels, currentHeight, qualityLabel, onSelectLevel } = shell.quality;

  if (levels.length === 0) return null;

  const handleSelect = (id: string) => {
    const next = Number(id);
    if (next !== currentHeight) {
      analytics.track('quality_changed', {
        eventId: playbackEventId,
        from: qualityAnalyticsLabel(currentHeight, levels),
        to: qualityAnalyticsLabel(next, levels),
        auto: next === AUTO_LEVEL,
      });
    }
    onSelectLevel(next);
  };

  return (
    <PlayerMenu
      items={[
        { id: String(AUTO_LEVEL), label: t('qualityAuto') },
        ...levels.map(({ height }) => ({ id: String(height), label: `${height}p` })),
      ]}
      activeId={String(currentHeight)}
      onSelect={handleSelect}
      trigger={qualityLabel}
      triggerClassName={controls.qualityBtn}
    />
  );
}

function Pip() {
  const { shell } = usePlayer();
  return (
    <button
      className={controls.iconBtn}
      onClick={shell.togglePictureInPicture}
      aria-label="Picture-in-Picture"
      title="Picture-in-Picture"
    >
      <PictureInPicture size={16} />
    </button>
  );
}

function Fullscreen() {
  const { shell } = usePlayer();
  const t = useTranslations('player');
  return (
    <button
      className={controls.iconBtn}
      onClick={shell.toggleFullscreen}
      aria-label={shell.isFullscreen ? t('exitFullscreen') : t('enterFullscreen')}
    >
      {shell.isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
    </button>
  );
}

export const Transport = { Badge, Play, Scrubber, Spacer, Volume, AudioCamera, AudioTrack, Quality, Pip, Fullscreen };
