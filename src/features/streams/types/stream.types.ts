export type StreamStatus = 'DRAFT' | 'READY' | 'LIVE' | 'ENDED' | 'CANCELLED';

export interface StreamResponse {
  id: string;
  eventId: string | null;
  // Set instead of eventId on a program-owned stream (channel programming).
  programId: string | null;
  title: string;
  description?: string;
  status: StreamStatus;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface StageResponse {
  id: string;
  streamId: string;
  name: string;
  slug: string;
  description?: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface FeedResponse {
  id: string;
  stageId: string;
  name: string;
  slug: string;
  description?: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface CameraResponse {
  id: string;
  feedId: string;
  name: string;
  slug: string;
  priority: number;
  enabled: boolean;
  // Fallback poster shown when the camera has no live signal (showon's logo
  // is used when this is unset).
  thumbnailUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStreamRequest {
  title: string;
  description?: string;
}

export interface CreateStageRequest {
  name: string;
  description?: string;
}

export interface CreateFeedRequest {
  name: string;
  description?: string;
}

export interface CreateCameraRequest {
  name: string;
  priority?: number;
}

// ── Ingest credentials (admin view, returned by camera ingest endpoints) ──
export interface IngestConnection {
  protocol: 'srt';
  url: string;
  host: string;
  port: number;
  latency: number;
  streamId: string;
}

export interface CameraIngestResponse extends CameraResponse {
  streamKey: string;
  ingest: IngestConnection;
}

// ── Live ingest status (GET /feeds/:feedId/ingest) ──
export interface IngestSessionInfo {
  id: string;
  status: string;
  startedAt: string;
  remoteAddr: string | null;
}

export interface FeedCameraIngest {
  id: string;
  name: string;
  slug: string;
  priority: number;
  enabled: boolean;
  live: boolean;
  session: IngestSessionInfo | null;
}

export interface FeedIngestResponse {
  feed: FeedResponse;
  cameras: FeedCameraIngest[];
}

// ── Transcode job (GET /transcode/cameras/:cameraId/job) ──
export type TranscodeStatus = 'PENDING' | 'RUNNING' | 'ENDED' | 'FAILED';

// How the job encodes: ladder = every rung re-encoded (~2x the CPU of
// passthrough-top, where the source is copied as the top rung).
export type TranscodeMode = 'ladder' | 'passthrough-top' | 'passthrough-only';

// Why the job runs in its mode (orchestrator PassthroughPolicy codes).
export type TranscodeModeReason =
  | 'copyable'
  | 'passthrough-disabled'
  | 'probe-unavailable'
  | 'codec'
  | 'profile'
  | 'height'
  | 'bitrate'
  | 'gop'
  | 'gop-jitter'
  | 'idle';

export interface TranscodeRendition {
  label: string;
  width: number;
  height: number;
  bitrateKbps: number;
  fps: number;
  codec: string;
  gop: number;
}

export interface TranscodeJobResponse {
  id: string;
  streamId: string;
  cameraId: string;
  packageId: string;
  status: TranscodeStatus;
  mode: TranscodeMode;
  // null on jobs started before the API persisted it.
  modeReason: TranscodeModeReason | null;
  pid: number | null;
  error: string | null;
  originDir: string;
  segmentDurationSec: number;
  gopDurationSec: number;
  renditions: TranscodeRendition[];
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
}

// ── Stream update ──
export interface UpdateStreamRequest {
  title?: string;
  description?: string;
  position?: number;
}

// ── Ops stats (GET /streams/:id/stats) ───────────────────────────
export interface StreamStatsResponse {
  ingestBitrateMbps: number | null;
  ingestRttMs: number | null;
  originLatencySec: number | null;
  health: 'OTIMA' | 'ATENCAO' | 'CRITICA';
  healthReasons: string[];
}
