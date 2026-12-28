'use client';

import { useQuery } from '@tanstack/react-query';
import { streamsService } from '../services/streams.service';
import { useStreamLabels } from '../utils/stream-labels';
import type { StreamStatsResponse } from '../types/stream.types';

export type SendHealth = StreamStatsResponse['health'];

export interface SignalCamera {
  id: string;
  label: string;
  // Sent a signal at least once, or is sending right now.
  ever: boolean;
  live: boolean;
}

export interface EventSignal {
  // none = no transmission yet; draft = at least one still has to be prepared.
  stream: 'none' | 'draft' | 'ready';
  cameras: SignalCamera[];
  // Worst of the event's transmissions; null when nothing is being received.
  health: SendHealth | null;
}

const HEALTH_RANK: Record<SendHealth, number> = { OTIMA: 0, ATENCAO: 1, CRITICA: 2 };

export function worstHealth(stats: StreamStatsResponse[]): SendHealth | null {
  // Health is computed even with no ingest; without a bitrate it means nothing.
  return stats
    .filter((s) => s.ingestBitrateMbps != null)
    .reduce<SendHealth | null>((worst, { health }) => (!worst || HEALTH_RANK[health] > HEALTH_RANK[worst] ? health : worst), null);
}

async function loadEventSignal(eventId: string, live: boolean) {
  const streams = (await streamsService.listByEvent(eventId)).filter(
    (s) => s.status !== 'ENDED' && s.status !== 'CANCELLED',
  );
  const [stages, stats] = await Promise.all([
    Promise.all(streams.map((s) => streamsService.listStages(s.id))).then((lists) => lists.flat()),
    // Only one line of the summary: losing it must not hide the cameras.
    live ? Promise.all(streams.map((s) => streamsService.getStreamStats(s.id))).catch(() => []) : [],
  ]);
  const feeds = (
    await Promise.all(
      stages.map(async (stage) => (await streamsService.listFeeds(stage.id)).map((feed) => ({ feed, stage }))),
    )
  ).flat();
  const cameras = await Promise.all(
    feeds.map(async ({ feed, stage }) => {
      const [list, ingest] = await Promise.all([
        streamsService.listCameras(feed.id),
        live ? streamsService.getFeedIngest(feed.id) : null,
      ]);
      const liveIds = new Set(ingest?.cameras.filter((c) => c.live).map((c) => c.id));
      const siblings = [...list].sort((a, b) => a.priority - b.priority);
      return { siblings, liveIds, stage };
    }),
  );
  return { streams, stages, cameras, health: worstHealth(stats) };
}

/**
 * How ready an event's transmissions are, across all of them. One query walks
 * the tree, so the caller gets a single loading and error state: a failed
 * request must never read as "camera without signal".
 */
export function useEventSignalQuery(eventId: string, { live, enabled = true }: { live: boolean; enabled?: boolean }) {
  const labels = useStreamLabels();
  const query = useQuery({
    queryKey: ['event-signal', eventId, live] as const,
    queryFn: () => loadEventSignal(eventId, live),
    enabled,
    refetchInterval: live ? 15_000 : false,
  });
  const { data } = query;
  const signal: EventSignal | undefined = data && {
    stream: data.streams.length === 0 ? 'none' : data.streams.some((s) => s.status === 'DRAFT') ? 'draft' : 'ready',
    cameras: data.cameras.flatMap(({ siblings, liveIds, stage }) =>
      siblings.filter((c) => c.enabled).map((c) => {
        const isLive = liveIds.has(c.id);
        const name = labels.camera(c, siblings);
        // Every stage has its own "Câmera 1".
        const label =
          data.stages.length > 1
            ? `${labels.stage(stage, data.stages.filter((s) => s.streamId === stage.streamId))}, ${name}`
            : name;
        return { id: c.id, label, live: isLive, ever: isLive || !!c.firstSignalAt };
      }),
    ),
    health: data.health,
  };
  return { signal, isLoading: query.isLoading, isError: query.isError, refetch: query.refetch };
}
