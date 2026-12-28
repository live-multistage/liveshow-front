import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { CameraResponse, FeedResponse, TranscodeJobResponse } from '../types/stream.types';

vi.mock('next-intl', () => {
  const t = Object.assign((key: string) => key, { rich: (key: string) => key });
  return { useTranslations: () => t };
});

const cam = { id: 'cam-1', feedId: 'feed-1', name: 'Câmera principal', slug: 'c', priority: 1, enabled: true, ingestProfile: 'LADDER', createdAt: '', updatedAt: '' } as CameraResponse;
let job: TranscodeJobResponse | null = null;

vi.mock('../queries/streams.queries', () => ({ useFeedCamerasQuery: () => ({ data: [cam], isLoading: false }) }));
vi.mock('../queries/ingest.queries', () => ({
  useFeedIngestQuery: () => ({ data: { cameras: [{ id: 'cam-1', live: true }] } }),
  useActiveTranscodeJobQuery: () => ({ data: job }),
}));
vi.mock('../mutations/camera.mutations', () => ({
  useCreateCameraMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useToggleCameraMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/events/queries/get-accessibility', () => ({
  useAccessibilityQuery: () => ({ data: undefined }),
  useSetLibrasCameraMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('./IngestCredentials', () => ({ IngestCredentials: () => <button>Credenciais OBS</button> }));
vi.mock('./IngestSetupPanel', () => ({ CameraIngestSetup: ({ profile }: { profile: string }) => <button>Configurar envio {profile}</button> }));
vi.mock('./CameraThumbnail', () => ({ CameraThumbnail: () => null }));
const hlsPreview = vi.hoisted(() => vi.fn());
vi.mock('./HlsPreview', () => ({ HlsPreview: (props: unknown) => { hlsPreview(props); return null; } }));

import { FeedBody } from './FeedBody';
import { EdgeLadderFlagProvider } from '../context/EdgeLadderFlagContext';

const feed = { id: 'feed-1' } as FeedResponse;
const rejectedJob = {
  status: 'RUNNING', mode: 'passthrough-top', modeReason: 'ladder-rejected:keyframes-misaligned', packageId: 'p',
  renditions: [{ label: '1080p', width: 1920, height: 1080, bitrateKbps: 5000, fps: 30, codec: 'h264', gop: 60 }],
} as TranscodeJobResponse;

describe('FeedBody camera row', () => {
  it('keeps today\'s OBS credentials when edge_ladder is off', () => {
    job = rejectedJob;
    render(<FeedBody feed={feed} streamStatus="LIVE" eventId={null} />);
    expect(screen.getByText('Credenciais OBS')).toBeDefined();
    expect(screen.queryByText(/Configurar envio/)).toBeNull();
    expect(document.body.textContent).not.toContain('modeDetected');
  });

  it('shows the send setup and the detected mode when edge_ladder is on', () => {
    job = rejectedJob;
    render(
      <EdgeLadderFlagProvider enabled>
        <FeedBody feed={feed} streamStatus="LIVE" eventId={null} />
      </EdgeLadderFlagProvider>,
    );
    expect(screen.getByText('Configurar envio LADDER')).toBeDefined();
    expect(screen.queryByText('Credenciais OBS')).toBeNull();
    expect(document.body.textContent).toContain('modeRejected');
    expect(document.body.textContent).toContain('ruleKeyframes');
  });
});

describe('FeedBody preview button', () => {
  it('is a named button that opens the preview of the running package', () => {
    job = rejectedJob;
    render(<FeedBody feed={feed} streamStatus="LIVE" eventId={null} />);

    fireEvent.click(screen.getByRole('button', { name: 'Pré-visualizar' }));

    expect(hlsPreview).toHaveBeenLastCalledWith(expect.objectContaining({ packageId: 'p' }));
  });
});
