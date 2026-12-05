'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

// Names of streams, stages, feeds and cameras are organizer content: shown as
// typed, never translated. A null (or blank) name means "never named" — the
// label is then the localized default built from the entity's place in its
// parent, so the same camera reads "Câmera 1" / "Camera 1" / "Cámara 1"
// depending on who looks. The server never fills a name in.

export type StreamLabelKey = 'stream0' | 'streamN' | 'stage0' | 'stageN' | 'feed0' | 'feedN' | 'cameraN';
export type StreamLabelTranslate = (key: StreamLabelKey, values?: { n: number }) => string;

export function customName(name: string | null | undefined): string | null {
  const trimmed = name?.trim();
  return trimmed ? trimmed : null;
}

function byIndex(t: StreamLabelTranslate, first: StreamLabelKey, nth: StreamLabelKey, index: number): string {
  return index <= 0 ? t(first) : t(nth, { n: index + 1 });
}

// position: 0-based place among the event's streams.
export function streamLabel(t: StreamLabelTranslate, s: { title: string | null; position: number }): string {
  return customName(s.title) ?? byIndex(t, 'stream0', 'streamN', s.position);
}

// position: 0-based place among the stream's stages.
export function stageLabel(t: StreamLabelTranslate, s: { name: string | null; position: number }): string {
  return customName(s.name) ?? byIndex(t, 'stage0', 'stageN', s.position);
}

// position: 0-based place among the stage's feeds (shown as "ângulos").
export function feedLabel(t: StreamLabelTranslate, f: { name: string | null; position: number }): string {
  return customName(f.name) ?? byIndex(t, 'feed0', 'feedN', f.position);
}

// priority: 1-based order of the camera in its feed.
export function cameraLabel(t: StreamLabelTranslate, c: { name: string | null; priority: number }): string {
  return customName(c.name) ?? t('cameraN', { n: Math.max(1, c.priority) });
}

export interface StreamLabels {
  stream: (s: { title: string | null; position: number }) => string;
  stage: (s: { name: string | null; position: number }) => string;
  feed: (f: { name: string | null; position: number }) => string;
  camera: (c: { name: string | null; priority: number }) => string;
}

export function useStreamLabels(): StreamLabels {
  const t = useTranslations('streamLabels') as unknown as StreamLabelTranslate;
  return useMemo(
    () => ({
      stream: (s) => streamLabel(t, s),
      stage: (s) => stageLabel(t, s),
      feed: (f) => feedLabel(t, f),
      camera: (c) => cameraLabel(t, c),
    }),
    [t],
  );
}
