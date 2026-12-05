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
  // Edge ladder: how the server treats this camera's source. Absent on APIs
  // older than the edge-ladder release; read it as AUTO.
  ingestProfile?: IngestProfile;
  createdAt: string;
  updatedAt: string;
}

// AUTO = the server detects a multi-quality (ladder-ready) source; SINGLE =
// always one quality; LADDER = like AUTO, but the panel shows multi-quality
// instructions and a rejected ladder as an alert.
export type IngestProfile = 'AUTO' | 'SINGLE' | 'LADDER';

// PUT /cameras/:cameraId
export interface UpdateCameraRequest {
  name?: string;
  priority?: number;
  thumbnailUrl?: string | null;
  ingestProfile?: IngestProfile;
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
  // RTMPS publish (OBS custom service, Enhanced RTMP multitrack). Null until
  // the deployment provisions RTMPS; absent on older APIs.
  rtmps?: RtmpsConnection | null;
}

export interface RtmpsConnection {
  // OBS → Server. Carries the path and the publish credentials.
  url: string;
  // OBS → Stream key. Empty on purpose: everything is in `url`.
  streamKey: string;
}

// GET /cameras/:cameraId/ingest/obs-multitrack?encoder=… — the OBS
// "Multitrack video" config (GoLiveApi::Config) to paste as JSON override.
export type ObsMultitrackEncoder = 'x264' | 'nvenc' | 'apple';

export interface ObsMultitrackConfig {
  meta: { service: string; schema_version: string; config_id: string };
  ingest_endpoints: { protocol: string; url_template: string }[];
  encoder_configurations: {
    type: string;
    width: number;
    height: number;
    framerate: { numerator: number; denominator: number };
    settings: Record<string, unknown>;
    canvas_index: number;
  }[];
  audio_configurations: {
    live: { codec: string; track_id: number; channels: number; settings: { bitrate: number } }[];
  };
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
// passthrough-top, where the source is copied as the top rung); edge-ladder =
// the source sent every quality itself and each rung is a copy (no encode).
export type TranscodeMode = 'ladder' | 'passthrough-top' | 'passthrough-only' | 'edge-ladder';

// Ladder contract rules (orchestrator LadderContractValidator), as carried in
// `ladder-rejected:<rule>`.
export type LadderRule =
  | 'tracks'
  | 'codec'
  | 'profile'
  | 'height'
  | 'step'
  | 'aspect'
  | 'fps'
  | 'gop-jitter'
  | 'gop'
  | 'keyframes-unmeasured'
  | 'keyframes-misaligned'
  | 'bitrate'
  | 'bitrate-total'
  | 'rung-stalled';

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
  // Long GOP copied with GOP-long segments (ABR_PASSTHROUGH_MAX_GOP_SEC).
  | 'long-gop'
  | 'idle'
  // Edge ladder: accepted, or rejected by the contract (the job then runs the
  // single-quality path on the source's first track).
  | 'ladder-ready'
  | `ladder-rejected:${LadderRule}`;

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
