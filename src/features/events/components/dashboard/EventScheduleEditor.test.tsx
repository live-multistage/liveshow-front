import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventScheduleEditor } from './EventScheduleEditor';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('../../hooks/use-event-schedule', () => ({ useEventSchedule: () => ({ data: undefined }) }));
vi.mock('../../mutations/schedule.mutations', () => ({
  useReplaceEventScheduleMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/features/artists', () => ({ useEventLineup: () => ({ data: [] }) }));
vi.mock('@/features/streams/queries/streams.queries', () => ({
  useEventStagesQuery: () => ({ stages: [], isLoading: false }),
}));

describe('EventScheduleEditor add block button', () => {
  it('renders the add block control as a button and adds a block on click', async () => {
    const user = userEvent.setup();
    render(<EventScheduleEditor eventId="e1" />);
    expect(screen.queryAllByPlaceholderText('descPlaceholder')).toHaveLength(0);
    const add = screen.getByRole('button', { name: 'addBlock' });
    expect(add.tagName).toBe('BUTTON');
    expect(add).toHaveAttribute('type', 'button');
    await user.click(add);
    expect(screen.getAllByPlaceholderText('descPlaceholder')).toHaveLength(1);
  });
});
