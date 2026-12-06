export type StreamStatus = 'DRAFT' | 'READY' | 'LIVE' | 'ENDED' | 'CANCELLED';

export interface StreamResponse {
  id: string;
  eventId: string | null;
  // Set instead of eventId on a program-owned stream (channel programming).
  programId: string | null;
  // null = never named: every screen shows the localized default from the
  // position (see utils/stream-labels).
  title: string | null;
  description?: string;
  status: StreamStatus;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface StageResponse {
  id: string;
  streamId: string;
  // null = default label from the position ("Palco principal", "Palco 2").
  name: string | null;
  slug: string;
  description?: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface FeedResponse {
  id: string;
  stageId: string;
  // null = default label from the position ("Principal", "Ângulo 2").
  name: string | null;
  slug: string;
  description?: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface CameraResponse {
  id: string;
  feedId: string;
  // null = default label from the order ("Câmera 1").
  name: string | null;
  slug: string;
  priority: number;
  enabled: boolean;
  // Fallback poster shown when the camera has no live signal (showon's logo
  // is used when this is unset).
  thumbnailUrl?: string | null;
  // Edge ladder: how the server treats this camera's source. Absent on APIs
  // older than the edge-ladder release; read it as AUTO.
  ingestProfile?: IngestProfile;
  // ISO time of the camera's first ingest session ever; null = it never sent
  // a signal. "Envio configurado" counts on this. Absent on older APIs.
  firstSignalAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

// AUTO = the server detects a multi-quality (ladder-ready) source; SINGLE =
// always one quality; LADDER = like AUTO, but the panel shows multi-quality
// instructions and a rejected ladder as an alert.
export type IngestProfile = 'AUTO' | 'SINGLE' | 'LADDER';

// PUT /cameras/:cameraId
export interface UpdateCameraRequest {
  // null = back to the localized default label.
  name?: string | null;
  priority?: number;
  thumbnailUrl?: string | null;
  ingestProfile?: IngestProfile;
}

export interface CreateStreamRequest {
  title: string | null;
  description?: string;
}

export interface CreateStageRequest {
  name: string | null;
  description?: string;
}

export interface CreateFeedRequest {
  name: string | null;
  description?: string;
}

export interface CreateCameraRequest {
  name: string | null;
  priority?: number;
}

// PUT /stages/:stageId · PUT /feeds/:feedId — null = back to the default label.
export interface RenameRequest {
  name: string | null;
}

// POST /events/:eventId/streams/quick — creates the whole tree in one
// transaction with every name null (labels come from the sibling order).
export interface QuickCreateStreamRequest {
  stages: number;
  camerasPerStage: number;
}

export const QUICK_CREATE_LIMITS = { stages: 6, camerasPerStage: 8 } as const;

export interface QuickCreateFeedNode extends FeedResponse {
  cameras: CameraResponse[];
}

export interface QuickCreateStageNode extends StageResponse {
  feeds: QuickCreateFeedNode[];
}

// 201 body: the stream and its tree, every node in its usual response shape.
// Cameras carry no stream key: credentials still come from the camera's
// ingest endpoints.
export interface QuickCreateStreamResponse {
  stream: StreamResponse;
  stages: QuickCreateStageNode[];
}

// DELETE /streams/:id?undo=true refuses with this code once the stream left
// DRAFT or any of its cameras sent a signal.
export const UNDO_NOT_ALLOWED = 'UNDO_NOT_ALLOWED';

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
  name: string | null;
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
  // null = back to the localized default label.
  title?: string | null;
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
