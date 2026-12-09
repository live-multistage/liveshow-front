'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

// Names of streams, stages, feeds and cameras are organizer content: shown as
// typed, never translated. A null (or blank) name means "never named" — the
// label is then the localized default, so the same camera reads "Câmera 1" /
// "Camera 1" / "Cámara 1" depending on who looks. The server never fills a
// name in.
//
// Default rule (shared with the backend): {n} is the 1-based ORDINAL of the
// node among its siblings, ordered by position (cameras: priority), ties by
// id — never the raw position. "Principal" only when the node is its parent's
// only child of that kind: 1 stage = "Palco principal"; 2+ = "Palco 1", "Palco
// 2"… Cameras are always "Câmera {n}".

export type StreamLabelKey = 'stream0' | 'streamN' | 'stage0' | 'stageN' | 'feed0' | 'feedN' | 'cameraN';
export type StreamLabelTranslate = (key: StreamLabelKey, values?: { n: number }) => string;

export interface Positioned { id: string; position: number }
export interface Prioritized { id: string; priority: number }

export function customName(name: string | null | undefined): string | null {
  const trimmed = name?.trim();
  return trimmed ? trimmed : null;
}

// 1-based place of `node` among `siblings` (which should include it); a node
// missing from the list counts as the only one.
export function ordinalOf<T extends { id: string }>(node: T, siblings: readonly T[], order: (x: T) => number) {
  const sorted = [...siblings].sort((a, b) => order(a) - order(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const index = sorted.findIndex((s) => s.id === node.id);
  return index < 0 ? { n: 1, only: true } : { n: index + 1, only: sorted.length === 1 };
}

function positional(t: StreamLabelTranslate, first: StreamLabelKey, nth: StreamLabelKey, node: Positioned, siblings: readonly Positioned[]) {
  const { n, only } = ordinalOf(node, siblings, (x) => x.position);
  return only ? t(first) : t(nth, { n });
}

export function streamLabel(t: StreamLabelTranslate, s: Positioned & { title: string | null }, siblings: readonly Positioned[]) {
  return customName(s.title) ?? positional(t, 'stream0', 'streamN', s, siblings);
}

export function stageLabel(t: StreamLabelTranslate, s: Positioned & { name: string | null }, siblings: readonly Positioned[]) {
  return customName(s.name) ?? positional(t, 'stage0', 'stageN', s, siblings);
}

// Feeds are shown as "ângulos".
export function feedLabel(t: StreamLabelTranslate, f: Positioned & { name: string | null }, siblings: readonly Positioned[]) {
  return customName(f.name) ?? positional(t, 'feed0', 'feedN', f, siblings);
}

export function cameraLabel(t: StreamLabelTranslate, c: Prioritized & { name: string | null }, siblings: readonly Prioritized[]) {
  return customName(c.name) ?? t('cameraN', { n: ordinalOf(c, siblings, (x) => x.priority).n });
}

export interface StreamLabels {
  stream: (s: Positioned & { title: string | null }, siblings: readonly Positioned[]) => string;
  stage: (s: Positioned & { name: string | null }, siblings: readonly Positioned[]) => string;
  feed: (f: Positioned & { name: string | null }, siblings: readonly Positioned[]) => string;
  camera: (c: Prioritized & { name: string | null }, siblings: readonly Prioritized[]) => string;
}

export function useStreamLabels(): StreamLabels {
  const t = useTranslations('streamLabels') as unknown as StreamLabelTranslate;
  return useMemo(
    () => ({
      stream: (s, sib) => streamLabel(t, s, sib),
      stage: (s, sib) => stageLabel(t, s, sib),
      feed: (f, sib) => feedLabel(t, f, sib),
      camera: (c, sib) => cameraLabel(t, c, sib),
    }),
    [t],
  );
}
