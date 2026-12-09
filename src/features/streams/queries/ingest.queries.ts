'use client';

import { useQuery, useQueries } from '@tanstack/react-query';
import { streamsService } from '../services/streams.service';
import { STREAM_KEYS } from './streams.queries';
import { useStreamLabels } from '../utils/stream-labels';
import type { ObsMultitrackEncoder } from '../types/stream.types';

export const INGEST_KEYS = {
  feed: (feedId: string) => ['ingest', 'feed', feedId] as const,
  cameraJob: (cameraId: string) => ['transcode', 'camera', cameraId] as const,
  cameraCreds: (cameraId: string) => ['ingest', 'camera', cameraId] as const,
  obsMultitrack: (cameraId: string, encoder: string) => ['ingest', 'obs-multitrack', cameraId, encoder] as const,
  // Distinct from STREAM_KEYS.feeds/cameras on purpose: those queryFns return
  // bare FeedResponse[]/CameraResponse[] (StageBody/FeedBody .map() over them
  // directly). These return a differently-shaped {feeds/cams, stageName}
  // wrapper for on-air lookup — sharing a key would let whichever query wins
  // the cache race overwrite the other with the wrong shape.
  onAirFeeds: (stageId: string) => ['on-air', 'feeds', stageId] as const,
  onAirCameras: (feedId: string) => ['on-air', 'cameras', feedId] as const,
};

// Live ingest state per camera. Polls while `live` so the "receiving signal"
// dot reflects reality; caller passes `enabled` (stream is LIVE/READY).
export function useFeedIngestQuery(feedId: string, enabled: boolean) {
  return useQuery({
    queryKey: INGEST_KEYS.feed(feedId),
    queryFn: () => streamsService.getFeedIngest(feedId),
    enabled,
    refetchInterval: enabled ? 5000 : false,
  });
}

// Active transcode job for a camera (null when none). Polls while enabled.
export function useActiveTranscodeJobQuery(cameraId: string, enabled: boolean) {
  return useQuery({
    queryKey: INGEST_KEYS.cameraJob(cameraId),
    queryFn: () => streamsService.getActiveTranscodeJob(cameraId),
    enabled,
    refetchInterval: enabled ? 5000 : false,
  });
}

export interface IngestPreviewCamera {
  cameraId: string;
  cameraName: string;
  stageName: string;
}

// Pre-live monitor sources: walks the stream's stages → feeds → ingest status
// and returns every camera currently receiving signal, sorted by priority
// (primary first). Mirrors useOnAirCamera, but keyed on ingest `live` instead
// of a RUNNING transcode job — so it resolves at READY, before going live.
export function useIngestPreviewCameras(streamId: string | null, enabled: boolean): IngestPreviewCamera[] {
  const labels = useStreamLabels();
  const stagesQuery = useQuery({
    queryKey: STREAM_KEYS.stages(streamId ?? ''),
    queryFn: () => streamsService.listStages(streamId!),
    enabled: enabled && !!streamId,
  });
  const stages = stagesQuery.data ?? [];

  const feedQueries = useQueries({
    queries: stages.map((stage) => ({
      queryKey: INGEST_KEYS.onAirFeeds(stage.id),
      queryFn: async () => ({ feeds: await streamsService.listFeeds(stage.id), stage: { id: stage.id, name: stage.name, position: stage.position } }),
      enabled: enabled && stages.length > 0,
    })),
  });
  const feedsWithStage = feedQueries.flatMap((q) =>
    q.data ? q.data.feeds.map((feed) => ({ feed, stageName: labels.stage(q.data!.stage, stages) })) : [],
  );

  // Shares INGEST_KEYS.feed(feedId) with useFeedIngestQuery, so the shape stored
  // MUST stay the bare FeedIngestResponse (mixing a wrapped shape under this key
  // caused a cache-race crash). stageName is carried by index from feedsWithStage
  // — useQueries preserves input order.
  const ingestQueries = useQueries({
    queries: feedsWithStage.map(({ feed }) => ({
      queryKey: INGEST_KEYS.feed(feed.id),
      queryFn: () => streamsService.getFeedIngest(feed.id),
      enabled: enabled && feedsWithStage.length > 0,
      refetchInterval: enabled ? 5000 : false,
    })),
  });

  const candidates = ingestQueries.flatMap((q, i) =>
    q.data
      ? q.data.cameras
          .filter((c) => c.enabled && c.live)
          .map((c) => ({ cameraId: c.id, cameraName: labels.camera(c, q.data!.cameras), stageName: feedsWithStage[i].stageName, priority: c.priority }))
      : [],
  );
  return candidates
    .sort((a, b) => a.priority - b.priority)
    .map(({ cameraId, cameraName, stageName }) => ({ cameraId, cameraName, stageName }));
}

// Ops stats for the control-room strip (bitrate/latency/health). Polls while
// the stream is monitorable (READY: ingest stats; LIVE: everything).
export function useStreamStatsQuery(streamId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['stream-stats', streamId] as const,
    queryFn: () => streamsService.getStreamStats(streamId),
    enabled,
    refetchInterval: enabled ? 5000 : false,
  });
}

// Admin LL-HLS preview URL for a camera's raw ingest (works pre-live). The
// token inside expires in 5 min; refetch on a shorter interval while open so a
// long-lived preview keeps a fresh token.
export function useCameraPreviewQuery(cameraId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['camera-preview', cameraId] as const,
    queryFn: () => streamsService.getCameraPreview(cameraId),
    enabled,
    refetchInterval: enabled ? 240_000 : false,
    staleTime: 240_000,
  });
}

// On-demand fetch of the secret OBS credentials. Not auto-polled; `enabled`
// flips when the user opens the credentials panel.
export function useCameraIngestQuery(cameraId: string, enabled: boolean) {
  return useQuery({
    queryKey: INGEST_KEYS.cameraCreds(cameraId),
    queryFn: () => streamsService.getCameraIngest(cameraId),
    enabled,
    staleTime: 60_000,
  });
}

// OBS multitrack config (edge-ladder). Fetched while the OBS tab is open; the
// panel copies it verbatim, so it only changes when the encoder does.
export function useObsMultitrackConfigQuery(cameraId: string, encoder: ObsMultitrackEncoder, enabled: boolean) {
  return useQuery({
    queryKey: INGEST_KEYS.obsMultitrack(cameraId, encoder),
    queryFn: () => streamsService.getObsMultitrackConfig(cameraId, encoder),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export interface OnAirCamera {
  cameraId: string;
  cameraName: string;
  stageName: string;
  packageId: string;
  // When the transcode job went RUNNING — the real "on air since" timestamp
  // that drives the live clock (not page-open time).
  startedAt: string | null;
}

// Walks this stream's stages → feeds → cameras and returns the first camera
// with a RUNNING transcode job — i.e. what's actually on air right now.
// Same useQueries fan-out pattern as useEventCamerasQuery in streams.queries.ts,
// scoped to one stream instead of every stream under the event.
export function useOnAirCamera(streamId: string | null, enabled: boolean): {
  onAir: OnAirCamera | null;
  isLoading: boolean;
} {
  const labels = useStreamLabels();
  const stagesQuery = useQuery({
    queryKey: STREAM_KEYS.stages(streamId ?? ''),
    queryFn: () => streamsService.listStages(streamId!),
    enabled: enabled && !!streamId,
  });
  const stages = stagesQuery.data ?? [];

  const feedQueries = useQueries({
    queries: stages.map((stage) => ({
      queryKey: INGEST_KEYS.onAirFeeds(stage.id),
      queryFn: async () => ({ feeds: await streamsService.listFeeds(stage.id), stage: { id: stage.id, name: stage.name, position: stage.position } }),
      enabled: enabled && stages.length > 0,
    })),
  });
  const feedsWithStage = feedQueries.flatMap((q) =>
    q.data ? q.data.feeds.map((feed) => ({ feed, stageName: labels.stage(q.data!.stage, stages) })) : [],
  );

  const cameraQueries = useQueries({
    queries: feedsWithStage.map(({ feed }) => ({
      queryKey: INGEST_KEYS.onAirCameras(feed.id),
      queryFn: () => streamsService.listCameras(feed.id),
      enabled: enabled && feedsWithStage.length > 0,
    })),
  });
  // Labels are applied here, not cached: they depend on the viewer's locale
  // and on the siblings (cameras of the same feed).
  const cameras = cameraQueries.flatMap((q, i) =>
    (q.data ?? []).map((c) => ({ ...c, cameraName: labels.camera(c, q.data!), stageName: feedsWithStage[i].stageName })),
  );

  const jobQueries = useQueries({
    queries: cameras.map((cam) => ({
      queryKey: INGEST_KEYS.cameraJob(cam.id),
      queryFn: () => streamsService.getActiveTranscodeJob(cam.id),
      enabled: enabled && cameras.length > 0,
      refetchInterval: enabled ? 5000 : false,
    })),
  });

  let onAir: OnAirCamera | null = null;
  jobQueries.forEach((q, i) => {
    if (onAir || !q.data || q.data.status !== 'RUNNING') return;
    const cam = cameras[i];
    onAir = { cameraId: cam.id, cameraName: cam.cameraName, stageName: cam.stageName, packageId: q.data.packageId, startedAt: q.data.startedAt };
  });

  const isLoading =
    stagesQuery.isLoading ||
    feedQueries.some((q) => q.isLoading) ||
    cameraQueries.some((q) => q.isLoading);

  return { onAir, isLoading };
}
