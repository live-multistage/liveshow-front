import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { StageList } from './StageList';

const deleteStageMutate = vi.hoisted(() => vi.fn());
const bodyRender = vi.hoisted(() => vi.fn(() => null));
const toastError = vi.hoisted(() => vi.fn());

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('sonner', () => ({ toast: { error: toastError } }));
vi.mock('../queries/streams.queries', () => ({
  useStreamStagesQuery: () => ({
    data: [{ id: 'stage-1', name: 'Palco principal', streamId: 's1', position: 0 }],
    isLoading: false,
  }),
}));
vi.mock('../mutations/stage.mutations', () => ({
  useCreateStageMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteStageMutation: () => ({ mutate: deleteStageMutate, isPending: false }),
}));
vi.mock('./StageBody', () => ({ StageBody: bodyRender }));
vi.mock('./InlineAddForm', () => ({ InlineAddForm: () => null }));

function renderList() {
  return render(<StageList streamId="s1" streamStatus="DRAFT" eventId="e1" />);
}

function openDialog() {
  return screen.getByRole('dialog');
}

beforeEach(() => {
  deleteStageMutate.mockReset();
  toastError.mockReset();
  bodyRender.mockClear();
});

describe('StageList stage removal', () => {
  it('asks for confirmation before deleting a stage', () => {
    renderList();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStage' }));
    expect(openDialog()).toBeInTheDocument();
    expect(deleteStageMutate).not.toHaveBeenCalled();
  });

  it('does not expand the stage row when the trash button is clicked', () => {
    renderList();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStage' }));
    expect(bodyRender).not.toHaveBeenCalled();
  });

  it('cancel closes the dialog without deleting', () => {
    renderList();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStage' }));
    fireEvent.click(within(openDialog()).getByRole('button', { name: 'confirmCancel' }));
    expect(deleteStageMutate).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('confirm deletes the chosen stage once', () => {
    renderList();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStage' }));
    fireEvent.click(within(openDialog()).getByRole('button', { name: 'confirmRemove' }));
    expect(deleteStageMutate).toHaveBeenCalledTimes(1);
    expect(deleteStageMutate).toHaveBeenCalledWith('stage-1', expect.objectContaining({ onSuccess: expect.any(Function), onError: expect.any(Function) }));
  });

  it('keeps the dialog open and warns when the delete fails', () => {
    deleteStageMutate.mockImplementation((_id: string, options: { onError: () => void }) => options.onError());
    renderList();
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStage' }));
    fireEvent.click(within(openDialog()).getByRole('button', { name: 'confirmRemove' }));
    expect(openDialog()).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith('actionFailed');
  });
});
