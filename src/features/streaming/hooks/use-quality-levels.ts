'use client';

import { useState } from 'react';
import type { QualityLevel } from './use-hls-player';

export const AUTO_LEVEL = -1;

// The one quality vocabulary for analytics (playback_started.quality,
// quality_changed.from/to): 'auto' or '<height>p'. Deliberately lowercase and
// separate from `qualityLabel` below, which is UI copy ("Auto") shown in the
// quality menu trigger — analytics values and displayed text are allowed to
// diverge, but every analytics call site must agree with each other, so they
// all route through this one function instead of each computing their own
// string.
export function qualityAnalyticsLabel(level: number, levels: QualityLevel[]): string {
  if (level === AUTO_LEVEL) return 'auto';
  return levels.some((l) => l.height === level) ? `${level}p` : 'auto';
}

// ABR quality state shared by the live and replay players: the levels the
// primary panel reported, the viewer's selected target height (-1 = auto) and the label
// the quality button shows.
export function useQualityLevels() {
  const [levels, setLevels] = useState<QualityLevel[]>([]);
  const [currentHeight, setCurrentHeight] = useState(AUTO_LEVEL);

  const qualityLabel = qualityAnalyticsLabel(currentHeight, levels) === 'auto' ? 'Auto' : `${currentHeight}p`;

  return {
    levels,
    onLevelsReady: setLevels,
    currentHeight,
    onSelectLevel: setCurrentHeight,
    qualityLabel,
  };
}
