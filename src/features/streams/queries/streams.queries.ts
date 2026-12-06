'use client';

import { useQuery, useQueries } from '@tanstack/react-query';
import { streamsService } from '../services/streams.service';
import type { StageResponse, CameraResponse, FeedResponse } from '../types/stream.types';
import { useStreamLabels } from '../utils/stream-labels';

export interface CameraWithContext extends CameraResponse {
  // Raw stage name (null = default label) and its position, to label it.
  stageName: string | null;
  stagePosition: number;
  stageSlug: string;
  feedName: string | null;
}

// Camera and stage display labels (default names follow the siblings rule).
export interface LabeledCamera extends CameraWithContext {
  label: string;
  stageLabel: string;
}

export const STREAM_KEYS = {
  byEvent: (eventId: string) => ['streams', 'by-event', eventId] as const,
  byProgram: (programId: string) => ['streams', 'by-program', programId] as const,
  stages: (streamId: string) => ['streams', streamId, 'stages'] as const,
  feeds: (stageId: string) => ['stages', stageId, 'feeds'] as const,
  cameras: (feedId: string) => ['feeds', feedId, 'cameras'] as const,
  // Distinct from feeds/cameras above on purpose: useStageFeedsQuery and
  // useFeedCamerasQuery cache bare FeedResponse[]/CameraResponse[] under
  // those keys (StageBody/FeedBody .map() over them directly).
  // useEventCamerasQuery's internal queries below return a differently-
  // shaped {feeds, stage}/CameraWithContext[]-with-extra-fields wrapper —
  // sharing a key let whichever query won the cache race overwrite the
  // other with the wrong shape (crashed StageBody with "feeds.map is not
  // a function" once both hooks mounted on the same page).
  eventCamerasFeeds: (stageId: string) => ['event-cameras', 'feeds', stageId] as const,
  eventCamerasCameras: (feedId: string) => ['event-cameras', 'cameras', feedId] as const,
};

export function useEventStreamsQuery(eventId: string | null) {
  return useQuery({
    queryKey: STREAM_KEYS.byEvent(eventId ?? ''),
    queryFn: () => streamsService.listByEvent(eventId!),
    enabled: !!eventId,
  });
}

export function useProgramStreamsQuery(programId: string | null) {
  return useQuery({
    queryKey: STREAM_KEYS.byProgram(programId ?? ''),
    queryFn: () => streamsService.listByProgram(programId!),
    enabled: !!programId,
  });
}

export function useStreamStagesQuery(streamId: string | null) {
  return useQuery({
    queryKey: STREAM_KEYS.stages(streamId ?? ''),
    queryFn: () => streamsService.listStages(streamId!),
    enabled: !!streamId,
  });
}

export function useStageFeedsQuery(stageId: string | null) {
  return useQuery({
    queryKey: STREAM_KEYS.feeds(stageId ?? ''),
    queryFn: () => streamsService.listFeeds(stageId!),
    enabled: !!stageId,
  });
}

export function useFeedCamerasQuery(feedId: string | null) {
  return useQuery({
    queryKey: STREAM_KEYS.cameras(feedId ?? ''),
    queryFn: () => streamsService.listCameras(feedId!),
    enabled: !!feedId,
  });
}

// ── Full camera list for a single Stream (stages → feeds → cameras) ──────────
// Reuses STREAM_KEYS.feeds/STREAM_KEYS.cameras directly (not new keys) — this
// caches the same bare FeedResponse[]/CameraResponse[] shapes those keys
// already hold for useStageFeedsQuery/useFeedCamerasQuery, so sharing is safe
// and gives free cache reuse with StageRow/FeedRow. Contrast with
// useEventCamerasQuery below, which needs its own keys because it wraps a
// differently-shaped result.

export function useStreamCamerasQuery(streamId: string): {
  cameras: CameraResponse[];
  isLoading: boolean;
} {
  const stagesQuery = useStreamStagesQuery(streamId);
  const stages = stagesQuery.data ?? [];

  const feedQueries = useQueries({
    queries: stages.map((stage) => ({
      queryKey: STREAM_KEYS.feeds(stage.id),
      queryFn: () => streamsService.listFeeds(stage.id),
      enabled: stages.length > 0,
    })),
  });

  const feeds = feedQueries.flatMap((q) => q.data ?? []);

  const cameraQueries = useQueries({
    queries: feeds.map((feed) => ({
      queryKey: STREAM_KEYS.cameras(feed.id),
      queryFn: () => streamsService.listCameras(feed.id),
      enabled: feeds.length > 0,
    })),
  });

  const cameras = cameraQueries.flatMap((q) => q.data ?? []);

  const isLoading =
    stagesQuery.isLoading || feedQueries.some((q) => q.isLoading) || cameraQueries.some((q) => q.isLoading);

  return { cameras, isLoading };
}

export function useEventStagesQuery(eventId: string | null): {
  stages: StageResponse[];
  isLoading: boolean;
} {
  const streamsQuery = useEventStreamsQuery(eventId);
  const streamIds = streamsQuery.data?.map((s) => s.id) ?? [];

  const stageQueries = useQueries({
    queries: streamIds.map((streamId) => ({
      queryKey: STREAM_KEYS.stages(streamId),
      queryFn: () => streamsService.listStages(streamId),
    })),
  });

  const stages = stageQueries.flatMap((q) => q.data ?? []);
  const isLoading = streamsQuery.isLoading || stageQueries.some((q) => q.isLoading);

  return { stages, isLoading };
}

// ── Full camera list for an event (streams → stages → feeds → cameras) ───────

export function useEventCamerasQuery(eventId: string | null): {
  cameras: LabeledCamera[];
  isLoading: boolean;
} {
  const labels = useStreamLabels();
  const streamsQuery = useEventStreamsQuery(eventId);
  const streamIds = streamsQuery.data?.map((s) => s.id) ?? [];

  const stageQueries = useQueries({
    queries: streamIds.map((streamId) => ({
      queryKey: STREAM_KEYS.stages(streamId),
      queryFn: () => streamsService.listStages(streamId),
      enabled: streamIds.length > 0,
    })),
  });

  const stages = stageQueries.flatMap((q) => q.data ?? []);

  const feedQueries = useQueries({
    queries: stages.map((stage) => ({
      queryKey: STREAM_KEYS.eventCamerasFeeds(stage.id),
      queryFn: async (): Promise<{ feeds: FeedResponse[]; stage: StageResponse }> => ({
        feeds: await streamsService.listFeeds(stage.id),
        stage,
      }),
      enabled: stages.length > 0,
    })),
  });

  const feedsWithStage = feedQueries.flatMap((q) => {
    if (!q.data) return [];
    return q.data.feeds.map((feed) => ({ feed, stage: q.data!.stage }));
  });

  const cameraQueries = useQueries({
    queries: feedsWithStage.map(({ feed, stage }) => ({
      queryKey: STREAM_KEYS.eventCamerasCameras(feed.id),
      queryFn: async (): Promise<CameraWithContext[]> => {
        const cams = await streamsService.listCameras(feed.id);
        return cams.map((c) => ({
          ...c,
          stageName: stage.name,
          stagePosition: stage.position,
          stageSlug: stage.slug,
          feedName: feed.name,
        }));
      },
      enabled: feedsWithStage.length > 0,
    })),
  });

  // Labels are applied here, not cached: they depend on the viewer's locale
  // and on the siblings (stages of the stream, cameras of the feed).
  const cameras: LabeledCamera[] = cameraQueries
    .flatMap((q, i) => {
      const { stage } = feedsWithStage[i];
      const stageLabel = labels.stage(stage, stages.filter((s) => s.streamId === stage.streamId));
      return (q.data ?? []).map((c) => ({ ...c, label: labels.camera(c, q.data!), stageLabel }));
    })
    .sort((a, b) => a.priority - b.priority);

  const isLoading =
    streamsQuery.isLoading ||
    stageQueries.some((q) => q.isLoading) ||
    feedQueries.some((q) => q.isLoading) ||
    cameraQueries.some((q) => q.isLoading);

  return { cameras, isLoading };
}

// Display title of one stream: its siblings (the event's streams) come from
// the cached event list, so the default reads "Transmissão principal" only
// when it is the event's only stream.
export function useStreamTitle(stream: { id: string; eventId?: string | null; title: string | null; position: number }): string {
  const labels = useStreamLabels();
  const { data } = useEventStreamsQuery(stream.eventId ?? null);
  return labels.stream(stream, data ?? [stream]);
}
