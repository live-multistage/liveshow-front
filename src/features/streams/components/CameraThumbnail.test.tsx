import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CameraThumbnail } from './CameraThumbnail';

const clear = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }));
const upload = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }));

vi.mock('../mutations/camera.mutations', () => ({
  useUploadCameraThumbnailMutation: () => upload,
  useClearCameraThumbnailMutation: () => clear,
}));

describe('CameraThumbnail', () => {
  beforeEach(() => {
    clear.mutate.mockReset();
    upload.mutate.mockReset();
  });

  it('removes the thumbnail through a named button of type button', () => {
    render(<CameraThumbnail cameraId="cam-1" feedId="feed-1" thumbnailUrl="https://cdn.test/t.jpg" />);

    fireEvent.click(screen.getByRole('button', { name: 'Thumbnail' }));
    const remove = screen.getByRole('button', { name: 'Remover thumbnail' });
    expect(remove).toHaveAttribute('type', 'button');

    fireEvent.click(remove);
    expect(clear.mutate).toHaveBeenCalledTimes(1);
    expect(upload.mutate).not.toHaveBeenCalled();
  });
});
