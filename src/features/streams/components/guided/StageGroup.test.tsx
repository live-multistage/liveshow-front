import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TreeStage } from '../../queries/stream-tree.queries';
import { StageGroup } from './StageGroup';

const addCameraMutate = vi.hoisted(() => vi.fn());
const addFeedMutate = vi.hoisted(() => vi.fn());

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('../../mutations/stage.mutations', () => ({
  useDeleteStageMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('../../mutations/guided.mutations', () => ({
  useAddCameraMutation: () => ({ mutate: addCameraMutate, isPending: false }),
  useAddFeedMutation: () => ({ mutate: addFeedMutate, isPending: false }),
  useRenameFeedMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useRenameStageMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('./CameraRow', () => ({ CameraRow: () => null }));

const renderStage = (feeds: unknown[]) => {
  const group = { stage: { id: 'stage-1' }, label: 'Palco', feeds, cameras: [] } as unknown as TreeStage;
  return render(
    <StageGroup
      group={group} streamId="s1" status="DRAFT" eventId="e1" anyEver={false}
      onAirCameraId={null} highlightCameraId={null} publiclyFunded={false} librasCameraId={null}
      onConfigure={vi.fn()}
    />,
  );
};

describe('StageGroup add buttons', () => {
  it('adds a camera to a single-angle stage through a button', async () => {
    const user = userEvent.setup();
    renderStage([]);
    const add = screen.getByRole('button', { name: 'addCamera' });
    expect(add.tagName).toBe('BUTTON');
    expect(add).toHaveAttribute('type', 'button');
    await user.click(add);
    expect(addCameraMutate).toHaveBeenCalledWith({ feedId: null, nextPriority: 1 }, expect.anything());
  });

  it('adds an angle to a stage with several feeds through a button', async () => {
    const user = userEvent.setup();
    renderStage([
      { feed: { id: 'f1', name: 'A' }, cameras: [] },
      { feed: { id: 'f2', name: 'B' }, cameras: [] },
    ]);
    const add = screen.getByRole('button', { name: 'addAngle' });
    expect(add.tagName).toBe('BUTTON');
    expect(add).toHaveAttribute('type', 'button');
    await user.click(add);
    expect(addFeedMutate).toHaveBeenCalledWith(undefined, expect.anything());
  });
});
