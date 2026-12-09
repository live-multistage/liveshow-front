import axios from 'axios';
import { httpClient } from '@/lib/http/client';
import type {
  StreamResponse, StageResponse, FeedResponse, CameraResponse,
  CreateStreamRequest, CreateStageRequest, CreateFeedRequest, CreateCameraRequest,
  CameraIngestResponse, FeedIngestResponse, TranscodeJobResponse, UpdateStreamRequest,
  StreamStatsResponse, UpdateCameraRequest, ObsMultitrackConfig, ObsMultitrackEncoder,
  QuickCreateStreamRequest, QuickCreateStreamResponse,
} from '../types/stream.types';

export const streamsService = {
  // ── Streams ──────────────────────────────────────────────────
  listByEvent: async (eventId: string): Promise<StreamResponse[]> => {
    const { data } = await httpClient.get<StreamResponse[]>(`/events/${eventId}/streams`);
    return data;
  },

  getById: async (streamId: string): Promise<StreamResponse> => {
    const { data } = await httpClient.get<StreamResponse>(`/streams/${streamId}`);
    return data;
  },

  create: async (eventId: string, payload: CreateStreamRequest): Promise<StreamResponse> => {
    const { data } = await httpClient.post<StreamResponse>(`/events/${eventId}/streams`, payload);
    return data;
  },

  // ── Program-owned streams (channel topology — never transitions LIVE) ────
  listByProgram: async (programId: string): Promise<StreamResponse[]> => {
    const { data } = await httpClient.get<StreamResponse[]>(`/programs/${programId}/streams`);
    return data;
  },

  createForProgram: async (programId: string, payload: CreateStreamRequest): Promise<StreamResponse> => {
    const { data } = await httpClient.post<StreamResponse>(`/programs/${programId}/streams`, payload);
    return data;
  },

  update: async (streamId: string, payload: Partial<CreateStreamRequest>): Promise<StreamResponse> => {
    const { data } = await httpClient.put<StreamResponse>(`/streams/${streamId}`, payload);
    return data;
  },

  // ── Stream update (typed) ──────────────────────────────────────
  updateStream: async (streamId: string, payload: UpdateStreamRequest): Promise<StreamResponse> => {
    const { data } = await httpClient.put<StreamResponse>(`/streams/${streamId}`, payload);
    return data;
  },

  delete: async (streamId: string): Promise<void> => {
    await httpClient.delete(`/streams/${streamId}`);
  },

  // ── Guided creation ───────────────────────────────────────────
  // One transaction: stream › stages › one feed each › cameras, every name
  // null. A failure leaves nothing behind.
  quickCreate: async (eventId: string, payload: QuickCreateStreamRequest): Promise<QuickCreateStreamResponse> => {
    const { data } = await httpClient.post<QuickCreateStreamResponse>(`/events/${eventId}/streams/quick`, payload);
    return data;
  },

  // Removes the stream only while it is DRAFT and no camera ever sent a
  // signal; otherwise 409 UNDO_NOT_ALLOWED.
  undoCreate: async (streamId: string): Promise<void> => {
    await httpClient.delete(`/streams/${streamId}`, { params: { undo: true } });
  },

  // ── Lifecycle ─────────────────────────────────────────────────
  prepare: async (streamId: string): Promise<StreamResponse> => {
    const { data } = await httpClient.post<StreamResponse>(`/streams/${streamId}/prepare`);
    return data;
  },

  start: async (streamId: string): Promise<StreamResponse> => {
    const { data } = await httpClient.post<StreamResponse>(`/streams/${streamId}/start`);
    return data;
  },

  end: async (streamId: string): Promise<StreamResponse> => {
    const { data } = await httpClient.post<StreamResponse>(`/streams/${streamId}/end`);
    return data;
  },

  cancel: async (streamId: string): Promise<StreamResponse> => {
    const { data } = await httpClient.post<StreamResponse>(`/streams/${streamId}/cancel`);
    return data;
  },

  rollback: async (streamId: string): Promise<StreamResponse> => {
    const { data } = await httpClient.post<StreamResponse>(`/streams/${streamId}/rollback`);
    return data;
  },

  // ── Stages ───────────────────────────────────────────────────
  listStages: async (streamId: string): Promise<StageResponse[]> => {
    const { data } = await httpClient.get<StageResponse[]>(`/streams/${streamId}/stages`);
    return data;
  },

  createStage: async (streamId: string, payload: CreateStageRequest): Promise<StageResponse> => {
    const { data } = await httpClient.post<StageResponse>(`/streams/${streamId}/stages`, payload);
    return data;
  },

  // name null = back to the localized default label.
  renameStage: async (stageId: string, name: string | null): Promise<StageResponse> => {
    const { data } = await httpClient.put<StageResponse>(`/stages/${stageId}`, { name });
    return data;
  },

  deleteStage: async (stageId: string): Promise<void> => {
    await httpClient.delete(`/stages/${stageId}`);
  },

  // ── Feeds ────────────────────────────────────────────────────
  listFeeds: async (stageId: string): Promise<FeedResponse[]> => {
    const { data } = await httpClient.get<FeedResponse[]>(`/stages/${stageId}/feeds`);
    return data;
  },

  createFeed: async (stageId: string, payload: CreateFeedRequest): Promise<FeedResponse> => {
    const { data } = await httpClient.post<FeedResponse>(`/stages/${stageId}/feeds`, payload);
    return data;
  },

  renameFeed: async (feedId: string, name: string | null): Promise<FeedResponse> => {
    const { data } = await httpClient.put<FeedResponse>(`/feeds/${feedId}`, { name });
    return data;
  },

  deleteFeed: async (feedId: string): Promise<void> => {
    await httpClient.delete(`/feeds/${feedId}`);
  },

  // ── Cameras ──────────────────────────────────────────────────
  listCameras: async (feedId: string): Promise<CameraResponse[]> => {
    const { data } = await httpClient.get<CameraResponse[]>(`/feeds/${feedId}/cameras`);
    return data;
  },

  createCamera: async (feedId: string, payload: CreateCameraRequest): Promise<CameraResponse> => {
    const { data } = await httpClient.post<CameraResponse>(`/feeds/${feedId}/cameras`, payload);
    return data;
  },

  enableCamera: async (cameraId: string): Promise<CameraResponse> => {
    const { data } = await httpClient.post<CameraResponse>(`/cameras/${cameraId}/enable`);
    return data;
  },

  disableCamera: async (cameraId: string): Promise<CameraResponse> => {
    const { data } = await httpClient.post<CameraResponse>(`/cameras/${cameraId}/disable`);
    return data;
  },

  // Fallback poster shown when the camera has no live signal.
  uploadCameraThumbnail: async (cameraId: string, file: File): Promise<{ url: string }> => {
    const form = new FormData();
    form.append('file', file);
    const { data } = await httpClient.post<{ url: string }>(`/cameras/${cameraId}/thumbnail`, form);
    return data;
  },

  // thumbnailUrl: null clears it, reverting to the platform default poster.
  // The API route is PUT (partial body); PATCH has no handler.
  updateCamera: async (cameraId: string, payload: UpdateCameraRequest): Promise<CameraResponse> => {
    const { data } = await httpClient.put<CameraResponse>(`/cameras/${cameraId}`, payload);
    return data;
  },

  // ── Ops stats (admin control-room strip) ───────────────────────
  getStreamStats: async (streamId: string): Promise<StreamStatsResponse> => {
    const { data } = await httpClient.get<StreamStatsResponse>(`/streams/${streamId}/stats`);
    return data;
  },

  // ── Ingest credentials (admin) ─────────────────────────────────
  getCameraIngest: async (cameraId: string): Promise<CameraIngestResponse> => {
    const { data } = await httpClient.get<CameraIngestResponse>(`/cameras/${cameraId}/ingest`);
    return data;
  },

  // OBS "Multitrack video" JSON for a ladder-ready RTMPS publish.
  getObsMultitrackConfig: async (cameraId: string, encoder: ObsMultitrackEncoder): Promise<ObsMultitrackConfig> => {
    const { data } = await httpClient.get<ObsMultitrackConfig>(`/cameras/${cameraId}/ingest/obs-multitrack`, {
      params: { encoder },
    });
    return data;
  },

  regenerateCameraKey: async (cameraId: string): Promise<CameraIngestResponse> => {
    const { data } = await httpClient.post<CameraIngestResponse>(`/cameras/${cameraId}/regenerate-key`);
    return data;
  },

  // ── Live ingest status ─────────────────────────────────────────
  getFeedIngest: async (feedId: string): Promise<FeedIngestResponse> => {
    const { data } = await httpClient.get<FeedIngestResponse>(`/feeds/${feedId}/ingest`);
    return data;
  },

  // ── Admin camera preview (LL-HLS ingest, works pre-live) ───────
  getCameraPreview: async (cameraId: string): Promise<{ llPath: string }> => {
    const { data } = await httpClient.get<{ llPath: string }>(`/cameras/${cameraId}/preview`);
    return data;
  },

  // ── Transcode job for a camera (404 → null) ───────────────────
  getActiveTranscodeJob: async (cameraId: string): Promise<TranscodeJobResponse | null> => {
    try {
      const { data } = await httpClient.get<TranscodeJobResponse>(`/transcode/cameras/${cameraId}/job`);
      return data;
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) return null;
      throw err;
    }
  },
};
