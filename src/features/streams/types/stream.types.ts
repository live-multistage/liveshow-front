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
  // How the encoder is expected to publish (SDD edge-ladder §3.3). Absent on
  // an API without the edge-ladder contract; read it as AUTO.
  ingestProfile?: IngestProfile;
  createdAt: string;
  updatedAt: string;
}

// AUTO: the server probes and uses the source ladder when it meets the
// contract. SINGLE: always transcode from one rendition. LADDER: same as AUTO
// on the server, but a rejected ladder becomes a visible alert.
export type IngestProfile = 'AUTO' | 'SINGLE' | 'LADDER';

export interface UpdateIngestProfileRequest {
  ingestProfile: IngestProfile;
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

// OBS multitrack (Enhanced RTMP) endpoint: "Servidor" and "Chave" fields of
// OBS's custom service. The key carries the publish credentials.
export interface RtmpsConnection {
  server: string;
  streamKey: string;
}

export interface CameraIngestResponse extends CameraResponse {
  streamKey: string;
  ingest: IngestConnection;
  // Present when the edge-ladder RTMPS ingest is enabled.
  rtmps?: RtmpsConnection | null;
}

// Encoder families the OBS multitrack config is generated for.
export type ObsEncoder = 'x264' | 'nvenc' | 'apple';

// GET /cameras/:id/ingest/obs-multitrack — OBS GoLiveApi::Config, pasted
// verbatim into OBS's "config override (JSON)" field. Only the parts the panel
// reads are typed; the rest passes through untouched.
export interface ObsMultitrackConfig {
  encoder_configurations: Array<{
    type: string;
    width: number;
    height: number;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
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
// edge-ladder = the source already carries the ladder; every rung is copied.
export type TranscodeMode = 'ladder' | 'passthrough-top' | 'passthrough-only' | 'edge-ladder';

// Ladder contract rules (SDD edge-ladder §1.1, C1–C6) plus the live watchdog.
export type LadderRule =
  | 'tracks'
  | 'codec'
  | 'heights'
  | 'aspect'
  | 'fps'
  | 'gop'
  | 'keyframes'
  | 'bitrate'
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
  | 'idle'
  // The source sent several renditions but broke a ladder rule at start…
  | `ladder_rejected:${LadderRule}`
  // …or broke one mid-live, and the job fell back to a single rendition.
  | `ladder_violated:${LadderRule}`;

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
