import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { StreamResponse } from '../../types/stream.types';
import { GuidedStreamEditor } from './GuidedStreamEditor';

const addStageMutate = vi.hoisted(() => vi.fn());

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/shared/hooks/use-media-query', () => ({ useMediaQuery: () => false }));
vi.mock('@/features/events/queries/get-accessibility', () => ({ useAccessibilityQuery: () => ({ data: undefined }) }));
vi.mock('../../mutations/stream.mutations', () => {
  const idle = () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false });
  return {
    usePrepareStreamMutation: idle,
    useStartStreamMutation: idle,
    useEndStreamMutation: idle,
    useRollbackStreamMutation: idle,
    useCancelStreamMutation: idle,
    useDeleteStreamMutation: idle,
  };
});
vi.mock('../../mutations/guided.mutations', () => ({
  useAddStageMutation: () => ({ mutate: addStageMutate, isPending: false }),
  useRenameStreamMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('../../queries/stream-tree.queries', () => ({ useStreamTree: () => ({ stages: [], cameras: [] }) }));
vi.mock('../../queries/streams.queries', () => ({ useStreamTitle: (s: { title?: string }) => s.title ?? '' }));
vi.mock('../../queries/ingest.queries', () => ({ useOnAirCamera: () => ({ onAir: null }) }));
vi.mock('../StreamPreviewPanel', () => ({ StreamPreviewPanel: () => null }));
vi.mock('./SendSetupDrawer', () => ({ SendSetupDrawer: () => null }));

describe('GuidedStreamEditor add stage button', () => {
  it('renders the add stage control as a button and adds a stage on click', async () => {
    const user = userEvent.setup();
    const stream = { id: 's1', title: 'Show', status: 'DRAFT' } as unknown as StreamResponse;
    render(
      <GuidedStreamEditor
        stream={stream} eventId="e1" undo={{ run: vi.fn(), pending: false }} onStreamDeleted={vi.fn()}
      />,
    );
    const add = screen.getByRole('button', { name: 'addStage' });
    expect(add.tagName).toBe('BUTTON');
    expect(add).toHaveAttribute('type', 'button');
    await user.click(add);
    expect(addStageMutate).toHaveBeenCalledWith(undefined, expect.anything());
  });
});
