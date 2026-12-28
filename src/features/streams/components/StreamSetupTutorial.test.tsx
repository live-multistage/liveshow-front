import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const idleMutation = { mutateAsync: vi.fn(), isPending: false, error: null };
vi.mock('../mutations/stream.mutations', () => ({ useCreateStreamMutation: () => idleMutation }));
vi.mock('../mutations/stage.mutations', () => ({ useCreateStageMutation: () => idleMutation }));
vi.mock('../mutations/feed.mutations', () => ({ useCreateFeedMutation: () => idleMutation }));
vi.mock('../mutations/camera.mutations', () => ({ useCreateCameraMutation: () => idleMutation }));
vi.mock('./IngestCredentials', () => ({ IngestCredentials: () => null }));

import { StreamSetupTutorial } from './StreamSetupTutorial';

describe('StreamSetupTutorial buttons', () => {
  it('skip is a named button that closes the tutorial', () => {
    const onClose = vi.fn();
    render(<StreamSetupTutorial eventId="evt-1" onClose={onClose} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Pular tutorial' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('next is a named button that advances, and stays disabled until the step is complete', () => {
    render(<StreamSetupTutorial eventId="evt-1" onClose={vi.fn()} onComplete={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));

    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  });
});
