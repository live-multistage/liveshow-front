'use client';

import { useQueries } from '@tanstack/react-query';
import { streamsService } from '../services/streams.service';
import { STREAM_KEYS, useStreamStagesQuery } from './streams.queries';
import { INGEST_KEYS } from './ingest.queries';
import { useStreamLabels } from '../utils/stream-labels';
import type { CameraResponse, FeedResponse, StageResponse, StreamStatus } from '../types/stream.types';

export interface TreeCamera {
  camera: CameraResponse;
  feedId: string;
  label: string;
  stageLabel: string;
  // Sent a signal at least once (firstSignalAt), or is sending right now.
  ever: boolean;
  live: boolean;
}

export interface TreeFeed {
  feed: FeedResponse;
  label: string;
  cameras: TreeCamera[];
}

export interface TreeStage {
  stage: StageResponse;
  label: string;
  feeds: TreeFeed[];
  cameras: TreeCamera[];
}

const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

// The editor's view of one stream: stages › feeds › cameras, sorted and
// labelled, with each camera's signal. Shares the per-level cache keys with
// the rest of the feature (and with the quick-create seed), so a new stream
// renders without a round trip. Cameras are re-read while the stream can
// receive a signal, so firstSignalAt shows up without a reload.
export function useStreamTree(streamId: string, status: StreamStatus) {
  const labels = useStreamLabels();
  const monitor = status === 'READY' || status === 'LIVE';
  const stagesQuery = useStreamStagesQuery(streamId);
  const stages = [...(stagesQuery.data ?? [])].sort(byPosition);

  const feedQueries = useQueries({
    queries: stages.map((stage) => ({
      queryKey: STREAM_KEYS.feeds(stage.id),
      queryFn: () => streamsService.listFeeds(stage.id),
    })),
  });
  const feedsByStage = feedQueries.map((q) => [...(q.data ?? [])].sort(byPosition));
  const feeds = feedsByStage.flat();

  const cameraQueries = useQueries({
    queries: feeds.map((feed) => ({
      queryKey: STREAM_KEYS.cameras(feed.id),
      queryFn: () => streamsService.listCameras(feed.id),
      refetchInterval: monitor ? 15_000 : (false as const),
    })),
  });
  const ingestQueries = useQueries({
    queries: feeds.map((feed) => ({
      queryKey: INGEST_KEYS.feed(feed.id),
      queryFn: () => streamsService.getFeedIngest(feed.id),
      enabled: monitor,
      refetchInterval: monitor ? 5_000 : (false as const),
    })),
  });

  const liveIds = new Set(
    monitor ? ingestQueries.flatMap((q) => (q.data?.cameras ?? []).filter((c) => c.live).map((c) => c.id)) : [],
  );
  const camerasByFeed = new Map(feeds.map((feed, i) => [feed.id, [...(cameraQueries[i]?.data ?? [])].sort((a, b) => a.priority - b.priority)]));

  const tree: TreeStage[] = stages.map((stage, si) => {
    const stageLabel = labels.stage(stage, stages);
    const siblingFeeds = feedsByStage[si] ?? [];
    const stageFeeds: TreeFeed[] = siblingFeeds.map((feed) => {
      const siblingCameras = camerasByFeed.get(feed.id) ?? [];
      return {
        feed,
        label: labels.feed(feed, siblingFeeds),
        cameras: siblingCameras.map((camera) => {
          const live = liveIds.has(camera.id);
          return { camera, feedId: feed.id, label: labels.camera(camera, siblingCameras), stageLabel, live, ever: live || !!camera.firstSignalAt };
        }),
      };
    });
    return { stage, label: stageLabel, feeds: stageFeeds, cameras: stageFeeds.flatMap((f) => f.cameras) };
  });

  const isLoading =
    stagesQuery.isLoading || feedQueries.some((q) => q.isLoading) || cameraQueries.some((q) => q.isLoading);
  return { stages: tree, cameras: tree.flatMap((s) => s.cameras), isLoading };
}
