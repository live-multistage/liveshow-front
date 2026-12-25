import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { FeedRow } from './FeedRow';

const listCameras = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('sonner', () => ({ toast: { error: toastError } }));
vi.mock('@/features/streams/queries/streams.queries', () => ({
  useFeedCamerasQuery: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/features/streams/services/streams.service', () => ({
  streamsService: { listCameras },
}));
vi.mock('@/features/streams/utils/stream-labels', () => ({
  useStreamLabels: () => ({ stage: () => '', feed: () => '', camera: () => '', stream: () => '' }),
}));
vi.mock('./CameraRow', () => ({ CameraRow: () => null }));
vi.mock('./CameraCreateForm', () => ({ CameraCreateForm: () => null }));

beforeEach(() => {
  listCameras.mockReset().mockResolvedValue([{ id: 'cam-1' }]);
  toastError.mockReset();
});

function renderFeed(onDelete = vi.fn(), callVendorRequest = vi.fn().mockResolvedValue(undefined)) {
  render(
    <FeedRow
      feedId="feed-1" feedName="Feed 1" canDelete
      onDelete={onDelete} callVendorRequest={callVendorRequest}
    />,
  );
  return { onDelete, callVendorRequest };
}

describe('FeedRow feed removal', () => {
  it('asks for confirmation before deleting the feed', () => {
    const { onDelete } = renderFeed();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveFeed' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
    expect(listCameras).not.toHaveBeenCalled();
  });

  it('cancel closes the dialog without cleanup or delete', () => {
    const { onDelete } = renderFeed();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveFeed' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'confirmCancel' }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(listCameras).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('confirm removes the cameras, then deletes the feed once', async () => {
    const { onDelete, callVendorRequest } = renderFeed();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveFeed' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'confirmRemove' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
    expect(callVendorRequest).toHaveBeenCalledWith('RemoveCameraCanvas', { cameraId: 'cam-1' });
    expect(onDelete).toHaveBeenCalledWith('feed-1', expect.objectContaining({ onSuccess: expect.any(Function), onError: expect.any(Function) }));
  });

  it('deletes the feed after 3 s even when the OBS cleanup never answers', async () => {
    vi.useFakeTimers();
    try {
      const onDelete = vi.fn();
      const callVendorRequest = vi.fn(() => new Promise<Record<string, unknown>>(() => {}));
      renderFeed(onDelete, callVendorRequest);
      fireEvent.click(screen.getByRole('button', { name: 'menuRemoveFeed' }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'confirmRemove' }));
      await vi.advanceTimersByTimeAsync(2999);
      expect(onDelete).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(onDelete).toHaveBeenCalledTimes(1);
      expect(onDelete).toHaveBeenCalledWith('feed-1', expect.anything());
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the dialog open and warns when the delete fails', async () => {
    const onDelete = vi.fn((_id: string, options: { onError: () => void }) => options.onError());
    renderFeed(onDelete);
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveFeed' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'confirmRemove' }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith('actionFailed'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
