'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { streamsService } from '../services/streams.service';
import { normalizeError } from '@/lib/http/errors';
import { STREAM_KEYS } from '../queries/streams.queries';
import { customName } from '../utils/stream-labels';
import type {
  CameraResponse, FeedResponse, QuickCreateStreamRequest, QuickCreateStreamResponse, StageResponse, StreamResponse,
} from '../types/stream.types';

// Seeds the per-level caches from the tree the server returned, so the editor
// renders the new stream at once instead of fanning out N requests.
function seedTree(qc: ReturnType<typeof useQueryClient>, tree: QuickCreateStreamResponse) {
  const { stages, ...stream } = tree;
  qc.setQueryData(STREAM_KEYS.stages(stream.id), stages.map(({ feeds: _f, ...stage }) => stage));
  for (const stage of stages) {
    qc.setQueryData(STREAM_KEYS.feeds(stage.id), stage.feeds.map(({ cameras: _c, ...feed }) => feed));
    for (const feed of stage.feeds) qc.setQueryData(STREAM_KEYS.cameras(feed.id), feed.cameras);
  }
  return stream as StreamResponse;
}

export function useQuickCreateStreamMutation(eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: QuickCreateStreamRequest) => {
      try {
        return await streamsService.quickCreate(eventId, payload);
      } catch (err) {
        throw normalizeError(err);
      }
    },
    onSuccess: (tree) => {
      const stream = seedTree(qc, tree);
      qc.setQueryData(STREAM_KEYS.byEvent(eventId), (prev: StreamResponse[] | undefined) =>
        prev ? [...prev.filter((s) => s.id !== stream.id), stream] : [stream],
      );
      qc.invalidateQueries({ queryKey: STREAM_KEYS.byEvent(eventId) });
    },
  });
}

// "Desfazer": only while the stream is a draft that never got a signal; the
// server answers 409 UNDO_NOT_ALLOWED otherwise (error.code).
export function useUndoStreamCreationMutation(eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (streamId: string) => {
      try {
        await streamsService.undoCreate(streamId);
        return streamId;
      } catch (err) {
        throw normalizeError(err);
      }
    },
    onSuccess: (streamId) => {
      qc.setQueryData(STREAM_KEYS.byEvent(eventId), (prev: StreamResponse[] | undefined) =>
        prev?.filter((s) => s.id !== streamId),
      );
      qc.removeQueries({ queryKey: STREAM_KEYS.stages(streamId) });
      qc.invalidateQueries({ queryKey: STREAM_KEYS.byEvent(eventId) });
    },
  });
}

function replaceIn<T extends { id: string }>(data: T) {
  return (prev: T[] | undefined) => prev?.map((item) => (item.id === data.id ? data : item));
}

// The rename hooks take what the organizer typed; blank goes back to the
// localized default (name null).
export function useRenameStageMutation(streamId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ stageId, name }: { stageId: string; name: string }) => {
      try {
        return await streamsService.renameStage(stageId, customName(name));
      } catch (err) {
        throw normalizeError(err);
      }
    },
    onSuccess: (data: StageResponse) => qc.setQueryData(STREAM_KEYS.stages(streamId), replaceIn(data)),
  });
}

export function useRenameFeedMutation(stageId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ feedId, name }: { feedId: string; name: string }) => {
      try {
        return await streamsService.renameFeed(feedId, customName(name));
      } catch (err) {
        throw normalizeError(err);
      }
    },
    onSuccess: (data: FeedResponse) => qc.setQueryData(STREAM_KEYS.feeds(stageId), replaceIn(data)),
  });
}

export function useRenameCameraMutation(feedId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ cameraId, name }: { cameraId: string; name: string }) => {
      try {
        return await streamsService.updateCamera(cameraId, { name: customName(name) });
      } catch (err) {
        throw normalizeError(err);
      }
    },
    onSuccess: (data: CameraResponse) => qc.setQueryData(STREAM_KEYS.cameras(feedId), replaceIn(data)),
  });
}

export function useRenameStreamMutation(eventId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ streamId, title }: { streamId: string; title: string }) => {
      try {
        return await streamsService.updateStream(streamId, { title: customName(title) });
      } catch (err) {
        throw normalizeError(err);
      }
    },
    onSuccess: (data: StreamResponse) => qc.setQueryData(STREAM_KEYS.byEvent(eventId ?? ''), replaceIn(data)),
  });
}
