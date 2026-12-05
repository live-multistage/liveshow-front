import { describe, it, expect } from 'vitest';
import { deriveIngestModeStatus } from './ingest-mode-status';
import type { TranscodeJobResponse, TranscodeModeReason, TranscodeMode } from '../types/stream.types';

function job(mode: TranscodeMode, modeReason: TranscodeModeReason | null, heights = [1080, 480, 360]): TranscodeJobResponse {
  return {
    id: 'j', streamId: 's', cameraId: 'c', packageId: 'p', status: 'RUNNING', mode, modeReason,
    pid: 1, error: null, originDir: '/o', segmentDurationSec: 2, gopDurationSec: 2,
    renditions: heights.map((h) => ({ label: `${h}p`, width: 0, height: h, bitrateKbps: 0, fps: 30, codec: 'h264', gop: 60 })),
    createdAt: '', startedAt: '', endedAt: null,
  };
}

describe('deriveIngestModeStatus', () => {
  it('shows nothing while the stream cannot receive the encoder', () => {
    expect(deriveIngestModeStatus({ canMonitor: false, live: false, job: null, profile: 'AUTO' })).toBeNull();
  });

  it('waits for the encoder when there is no signal yet', () => {
    expect(deriveIngestModeStatus({ canMonitor: true, live: false, job: null, profile: 'AUTO' }))
      .toEqual({ kind: 'waiting' });
  });

  it('shows nothing while signal arrives but the job has not started', () => {
    expect(deriveIngestModeStatus({ canMonitor: true, live: true, job: null, profile: 'AUTO' })).toBeNull();
    expect(deriveIngestModeStatus({ canMonitor: true, live: true, job: { ...job('ladder', null), status: 'PENDING' }, profile: 'AUTO' })).toBeNull();
  });

  it('reports the source ladder with its rungs, tallest first', () => {
    expect(deriveIngestModeStatus({ canMonitor: true, live: true, job: job('edge-ladder', null, [360, 1080, 720, 480]), profile: 'AUTO' }))
      .toEqual({ kind: 'ladder', rungs: ['1080p', '720p', '480p', '360p'] });
  });

  it('reports server conversion on AUTO, even when a ladder was rejected', () => {
    expect(deriveIngestModeStatus({ canMonitor: true, live: true, job: job('passthrough-top', 'copyable'), profile: 'AUTO' }))
      .toEqual({ kind: 'converting', rungs: ['1080p', '480p', '360p'] });
    expect(deriveIngestModeStatus({ canMonitor: true, live: true, job: job('passthrough-top', 'ladder-rejected:keyframes-misaligned'), profile: 'AUTO' }))
      .toMatchObject({ kind: 'converting' });
  });

  it('turns a rejected ladder into an alert on the LADDER profile', () => {
    expect(deriveIngestModeStatus({ canMonitor: true, live: true, job: job('passthrough-top', 'ladder-rejected:keyframes-misaligned'), profile: 'LADDER' }))
      .toEqual({ kind: 'rejected', rule: 'keyframes-misaligned' });
  });

  it('flags a mid-live fallback (rung-stalled is only raised live) on any profile', () => {
    expect(deriveIngestModeStatus({ canMonitor: true, live: true, job: job('passthrough-top', 'ladder-rejected:rung-stalled'), profile: 'AUTO' }))
      .toEqual({ kind: 'fallback', rule: 'rung-stalled' });
    expect(deriveIngestModeStatus({ canMonitor: true, live: true, job: job('ladder', 'ladder-rejected:rung-stalled'), profile: 'LADDER' }))
      .toEqual({ kind: 'fallback', rule: 'rung-stalled' });
  });

  it('reports a copied ladder as received whatever the reason', () => {
    expect(deriveIngestModeStatus({ canMonitor: true, live: true, job: job('edge-ladder', 'ladder-ready'), profile: 'LADDER' }))
      .toMatchObject({ kind: 'ladder' });
  });

  it('labels the forced single-rendition profile', () => {
    expect(deriveIngestModeStatus({ canMonitor: true, live: true, job: job('passthrough-top', 'copyable'), profile: 'SINGLE' }))
      .toEqual({ kind: 'single', rungs: ['1080p', '480p', '360p'] });
  });
});
