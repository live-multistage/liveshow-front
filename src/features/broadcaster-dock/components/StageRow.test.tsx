import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { StageRow } from './StageRow';
import type { StageResponse } from '@/features/streams/types/stream.types';

const toastError = vi.hoisted(() => vi.fn());

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('sonner', () => ({ toast: { error: toastError } }));
vi.mock('@/features/streams/queries/streams.queries', () => ({
  useStageFeedsQuery: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/features/streams/mutations/feed.mutations', () => ({
  useCreateFeedMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }),
  useDeleteFeedMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/streams/utils/stream-labels', () => ({
  useStreamLabels: () => ({
    stage: () => 'Palco principal',
    feed: () => 'Feed',
    camera: () => 'Câmera',
    stream: () => 'Transmissão',
  }),
}));
vi.mock('./FeedRow', () => ({ FeedRow: () => null }));

const stage = { id: 'stage-1', name: 'Palco principal', streamId: 's1', position: 0 } as StageResponse;

function renderRow(onDeleteStage = vi.fn()) {
  render(
    <StageRow
      stage={stage} siblings={[stage]} canCreate={false} canDelete
      onDeleteStage={onDeleteStage} callVendorRequest={vi.fn()}
    />,
  );
  return onDeleteStage;
}

beforeEach(() => toastError.mockReset());

describe('StageRow stage removal', () => {
  it('asks for confirmation before deleting the stage', () => {
    const onDeleteStage = renderRow();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStage' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onDeleteStage).not.toHaveBeenCalled();
  });

  it('cancel closes the dialog without deleting', () => {
    const onDeleteStage = renderRow();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStage' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'confirmCancel' }));
    expect(onDeleteStage).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('confirm deletes the stage once, with the mutation options', () => {
    const onDeleteStage = renderRow();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStage' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'confirmRemove' }));
    expect(onDeleteStage).toHaveBeenCalledTimes(1);
    expect(onDeleteStage).toHaveBeenCalledWith('stage-1', expect.objectContaining({ onSuccess: expect.any(Function), onError: expect.any(Function) }));
  });

  it('keeps the dialog open and warns when the delete fails', () => {
    const onDeleteStage = vi.fn((_id: string, options: { onError: () => void }) => options.onError());
    renderRow(onDeleteStage);
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStage' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'confirmRemove' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith('actionFailed');
  });
});
