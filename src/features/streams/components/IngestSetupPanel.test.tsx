import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { CameraIngestResponse } from '../types/stream.types';

vi.mock('next-intl', () => {
  const t = Object.assign((key: string) => key, { rich: (key: string) => key });
  return { useTranslations: () => t };
});

const ingestState = { data: undefined as CameraIngestResponse | undefined, isLoading: false, isError: false, refetch: vi.fn() };
const configState = { data: { encoder_configurations: [{ type: 'obs_x264', width: 1920, height: 1080 }] } as unknown, isLoading: false, isError: false };
const saveProfile = { mutate: vi.fn(), isPending: false, isSuccess: false, isError: false };

vi.mock('../queries/ingest.queries', () => ({
  useCameraIngestQuery: () => ingestState,
  useObsMultitrackConfigQuery: () => configState,
}));
vi.mock('../mutations/ingest.mutations', () => ({
  useRegenerateCameraKeyMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('../mutations/camera.mutations', () => ({
  useUpdateIngestProfileMutation: () => saveProfile,
}));

import { IngestSetupPanel, CameraIngestSetup } from './IngestSetupPanel';

const SRT = 'srt://h:8890?streamid=publish:cam_1:publisher:abc123&latency=200000';
const RTMPS = 'rtmps://h:1936/cam_1?user=publisher&pass=abc123';
const ingest = {
  id: 'cam-1', streamKey: 'cam_1',
  ingest: {
    protocol: 'srt', url: SRT, host: 'h', port: 8890, latency: 200, streamId: 'x',
    rtmps: { url: RTMPS, streamKey: '' },
  },
} as CameraIngestResponse;

const tabNames = () => screen.getAllByRole('tab').map((t) => t.textContent);

describe('IngestSetupPanel', () => {
  const originalClipboard = navigator.clipboard;
  beforeEach(() => {
    Object.assign(ingestState, { data: ingest, isLoading: false, isError: false });
    Object.assign(saveProfile, { isSuccess: false, isError: false, isPending: false });
    saveProfile.mutate.mockReset();
  });
  afterEach(() => {
    Object.defineProperty(navigator, 'clipboard', { value: originalClipboard, writable: true, configurable: true });
  });

  it.each([
    ['AUTO', ['tabObs', 'tabSrt', 'tabIntegrator']],
    ['SINGLE', ['tabSrt']],
    ['LADDER', ['tabObs', 'tabIntegrator']],
  ] as const)('shows the encoder tabs that fit the %s profile', (profile, tabs) => {
    render(<IngestSetupPanel cameraId="cam-1" feedId="f" profile={profile} />);
    expect(tabNames()).toEqual(tabs);
    expect(screen.getByRole('radio', { checked: true }).textContent).toContain(
      { AUTO: 'profileAuto', SINGLE: 'profileSingle', LADDER: 'profileLadder' }[profile],
    );
  });

  it('saves the profile picked by the organizer', () => {
    render(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="AUTO" />);
    fireEvent.click(screen.getAllByRole('radio')[2]);
    expect(saveProfile.mutate).toHaveBeenCalledWith('LADDER');
  });

  it('moves the profile with the arrow keys', () => {
    render(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="AUTO" />);
    fireEvent.keyDown(screen.getAllByRole('radio')[0], { key: 'ArrowRight' });
    expect(saveProfile.mutate).toHaveBeenCalledWith('SINGLE');
  });

  it('confirms a saved profile and reports a failed save', () => {
    Object.assign(saveProfile, { isSuccess: true });
    const { rerender } = render(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="AUTO" />);
    expect(screen.getByText('profileSaved')).toBeDefined();
    Object.assign(saveProfile, { isSuccess: false, isError: true });
    rerender(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="AUTO" />);
    expect(screen.getByRole('alert').textContent).toBe('profileSaveError');
  });

  it('copies the OBS multitrack JSON', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="LADDER" />);
    fireEvent.click(screen.getByRole('button', { name: /copyJson/ }));
    expect(JSON.parse(writeText.mock.calls[0][0])).toEqual(configState.data);
    await waitFor(() => expect(screen.getByRole('button', { name: /copied/ })).toBeDefined());
  });

  it('shows the RTMPS URL as the OBS server with pass= masked, copies the real one, and asks for a blank key', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="LADDER" />);
    expect(document.body.textContent).not.toContain('abc123');
    expect(screen.getByText(RTMPS.replace('abc123', '••••••••'))).toBeDefined();
    expect(screen.getByText('obsKeyBlank')).toBeDefined();
    fireEvent.click(screen.getByTitle('Copiar'));
    expect(writeText).toHaveBeenCalledWith(RTMPS);
  });

  it('points to SRT when the server has no RTMPS ingest', () => {
    ingestState.data = { ...ingest, ingest: { ...ingest.ingest, rtmps: null } };
    render(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="LADDER" />);
    expect(screen.getByText('obsUnavailable')).toBeDefined();
  });

  it('shows the SRT preset with the camera latency and a masked URL', () => {
    render(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="SINGLE" />);
    expect(screen.getByText('200 ms')).toBeDefined();
    expect(screen.queryByText(SRT)).toBeNull();
    expect(screen.getByText(SRT.replace('abc123', '••••••••'))).toBeDefined();
  });

  it('copies the integrator command with the real URL but never displays the secret', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="LADDER" />);
    fireEvent.click(screen.getByRole('tab', { name: 'tabIntegrator' }));
    expect(document.body.textContent).not.toContain('abc123');
    fireEvent.click(screen.getByRole('button', { name: /copyCommand/ }));
    expect(writeText.mock.calls[0][0]).toContain(`-f mpegts "${SRT}"`);
  });

  it('shows a skeleton while loading and a retry on error', () => {
    Object.assign(ingestState, { data: undefined, isLoading: true });
    const { container, rerender } = render(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="AUTO" />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    Object.assign(ingestState, { isLoading: false, isError: true });
    rerender(<IngestSetupPanel cameraId="cam-1" feedId="f" profile="AUTO" />);
    fireEvent.click(screen.getByRole('button', { name: 'retry' }));
    expect(ingestState.refetch).toHaveBeenCalled();
  });
});

describe('CameraIngestSetup', () => {
  it('opens the panel from the camera row toggle', () => {
    Object.assign(ingestState, { data: ingest, isLoading: false, isError: false });
    render(<CameraIngestSetup cameraId="cam-1" feedId="f" profile="AUTO" />);
    expect(screen.queryByRole('radiogroup')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /toggleOpen/ }));
    expect(screen.getByRole('radiogroup')).toBeDefined();
  });
});
