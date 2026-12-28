import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { StreamHeader } from './StreamHeader';
import type { StreamResponse } from '../types/stream.types';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
const deleteStreamMutate = vi.hoisted(() => vi.fn());
vi.mock('../mutations/stream.mutations', () => ({ useDeleteStreamMutation: () => ({ mutate: deleteStreamMutate, isPending: false }) }));
vi.mock('../queries/streams.queries', () => ({ useStreamTitle: (s: { title: string }) => s.title }));

const stream: StreamResponse = {
  id: 's', eventId: 'e', programId: null, title: 'Main', status: 'READY', position: 0,
  createdAt: '2026-01-01', updatedAt: '2026-01-01',
};
const action = { onClick: vi.fn(), isPending: false };

function renderHeader(props: { canMoveUp?: boolean; canMoveDown?: boolean; onMove?: (d: -1 | 1) => void }) {
  return render(
    <StreamHeader
      stream={stream} prepare={action} start={action} end={action} cancel={action} rollback={action}
      onRename={vi.fn()} isRenaming={false} showLifecycle {...props}
    />,
  );
}

describe('StreamHeader reorder buttons', () => {
  it('calls onMove with the clicked direction', () => {
    const onMove = vi.fn();
    renderHeader({ onMove, canMoveUp: true, canMoveDown: true });
    fireEvent.click(screen.getByLabelText('moveUp'));
    fireEvent.click(screen.getByLabelText('moveDown'));
    expect(onMove.mock.calls).toEqual([[-1], [1]]);
  });

  it('disables a direction that cannot move (edge or reorder pending)', () => {
    const onMove = vi.fn();
    renderHeader({ onMove, canMoveUp: false, canMoveDown: false });
    const up = screen.getByLabelText('moveUp') as HTMLButtonElement;
    const down = screen.getByLabelText('moveDown') as HTMLButtonElement;
    expect(up.disabled).toBe(true);
    expect(down.disabled).toBe(true);
    fireEvent.click(up);
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe('StreamHeader stream removal', () => {
  beforeEach(() => deleteStreamMutate.mockReset());

  it('asks for confirmation before deleting the stream', () => {
    renderHeader({});
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStream' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(deleteStreamMutate).not.toHaveBeenCalled();
  });

  it('cancel closes the dialog without deleting', () => {
    renderHeader({});
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStream' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'confirmCancel' }));
    expect(deleteStreamMutate).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('confirm deletes the stream once', () => {
    renderHeader({});
    fireEvent.click(screen.getByRole('button', { name: 'menuRemoveStream' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'confirmRemove' }));
    expect(deleteStreamMutate).toHaveBeenCalledTimes(1);
    expect(deleteStreamMutate).toHaveBeenCalledWith('s', expect.objectContaining({ onError: expect.any(Function) }));
  });
});

describe('StreamHeader pending actions', () => {
  it('keeps Salvar busy and disabled while the rename is pending', () => {
    render(
      <StreamHeader
        stream={stream} prepare={action} start={action} end={action} cancel={action} rollback={action}
        onRename={vi.fn()} isRenaming showLifecycle
      />,
    );
    fireEvent.click(screen.getByTitle('Editar'));
    const save = screen.getByRole('button', { name: 'Salvar' });
    expect(save).toHaveAttribute('aria-busy', 'true');
    expect(save).toBeDisabled();
  });

  it('keeps Encerrar busy and disabled while the end is pending', () => {
    const live: StreamResponse = { ...stream, status: 'LIVE' };
    render(
      <StreamHeader
        stream={live} prepare={action} start={action} end={{ onClick: vi.fn(), isPending: true }}
        cancel={action} rollback={action} onRename={vi.fn()} isRenaming={false} showLifecycle
      />,
    );
    const end = screen.getByRole('button', { name: 'Encerrar' });
    expect(end).toHaveAttribute('aria-busy', 'true');
    expect(end).toBeDisabled();
  });
});
