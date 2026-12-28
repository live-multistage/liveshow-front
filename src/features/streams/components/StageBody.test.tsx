import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { StageBody } from './StageBody';
import type { StageResponse } from '../types/stream.types';

const deleteFeedMutate = vi.hoisted(() => vi.fn());
const bodyRender = vi.hoisted(() => vi.fn(() => null));
const toastError = vi.hoisted(() => vi.fn());

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('sonner', () => ({ toast: { error: toastError } }));
vi.mock('../queries/streams.queries', () => ({
  useStageFeedsQuery: () => ({
    data: [{ id: 'feed-1', name: 'Câmera frontal', stageId: 'stage-1', position: 0 }],
    isLoading: false,
  }),
}));
vi.mock('../mutations/feed.mutations', () => ({
  useCreateFeedMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteFeedMutation: () => ({ mutate: deleteFeedMutate, isPending: false }),
}));
vi.mock('./FeedBody', () => ({ FeedBody: bodyRender }));
vi.mock('./InlineAddForm', () => ({ InlineAddForm: () => null }));

const stage = { id: 'stage-1', name: 'Palco principal', streamId: 's1', position: 0 } as StageResponse;

function renderBody() {
  return render(<StageBody stage={stage} streamStatus="DRAFT" eventId="e1" />);
}

function openDialog() {
  return screen.getByRole('dialog');
}

beforeEach(() => {
  deleteFeedMutate.mockReset();
  toastError.mockReset();
  bodyRender.mockClear();
});

describe('StageBody feed removal', () => {
  it('asks for confirmation before deleting a feed', () => {
    renderBody();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveFeed' }));
    expect(openDialog()).toBeInTheDocument();
    expect(deleteFeedMutate).not.toHaveBeenCalled();
  });

  it('does not expand the feed row when the trash button is clicked', () => {
    renderBody();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveFeed' }));
    expect(bodyRender).not.toHaveBeenCalled();
  });

  it('cancel closes the dialog without deleting', () => {
    renderBody();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveFeed' }));
    fireEvent.click(within(openDialog()).getByRole('button', { name: 'confirmCancel' }));
    expect(deleteFeedMutate).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('confirm deletes the chosen feed once', () => {
    renderBody();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveFeed' }));
    fireEvent.click(within(openDialog()).getByRole('button', { name: 'confirmRemove' }));
    expect(deleteFeedMutate).toHaveBeenCalledTimes(1);
    expect(deleteFeedMutate).toHaveBeenCalledWith('feed-1', expect.objectContaining({ onSuccess: expect.any(Function), onError: expect.any(Function) }));
  });

  it('keeps the dialog open and warns when the delete fails', () => {
    deleteFeedMutate.mockImplementation((_id: string, options: { onError: () => void }) => options.onError());
    renderBody();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveFeed' }));
    fireEvent.click(within(openDialog()).getByRole('button', { name: 'confirmRemove' }));
    expect(openDialog()).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith('actionFailed');
  });
});
