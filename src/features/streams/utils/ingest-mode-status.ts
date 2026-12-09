import type { IngestProfile, LadderRule, TranscodeJobResponse } from '../types/stream.types';

export type IngestModeStatus =
  | { kind: 'waiting' }
  | { kind: 'ladder' | 'converting' | 'single'; rungs: string[] }
  | { kind: 'rejected' | 'fallback'; rule: LadderRule };

interface Input {
  // READY or LIVE: the ingest accepts the encoder.
  canMonitor: boolean;
  // The encoder is connected.
  live: boolean;
  job: TranscodeJobResponse | null | undefined;
  profile: IngestProfile;
}

const rungsOf = (job: TranscodeJobResponse) =>
  [...job.renditions].sort((a, b) => b.height - a.height).map((r) => `${r.height}p`);

// What the "detected mode" line of a camera says, from the transcode job the
// panel already polls (SDD edge-ladder §6.2). A rejected ladder is only an
// alert when the organizer said the encoder sends one (LADDER); on AUTO it is
// the expected fallback. A mid-live fallback always warns: the server reports
// it as `ladder-rejected:rung-stalled`, a rule only its live watchdog raises.
export function deriveIngestModeStatus({ canMonitor, live, job, profile }: Input): IngestModeStatus | null {
  if (!canMonitor) return null;
  if (!job || job.status !== 'RUNNING') return live ? null : { kind: 'waiting' };

  if (job.mode === 'edge-ladder') return { kind: 'ladder', rungs: rungsOf(job) };
  const [prefix, rule] = (job.modeReason ?? '').split(':') as [string, LadderRule | undefined];
  if (prefix === 'ladder-rejected' && rule === 'rung-stalled') return { kind: 'fallback', rule };
  if (prefix === 'ladder-rejected' && rule && profile === 'LADDER') return { kind: 'rejected', rule };
  if (profile === 'SINGLE') return { kind: 'single', rungs: rungsOf(job) };
  return { kind: 'converting', rungs: rungsOf(job) };
}
