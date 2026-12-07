import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { EventResponse } from '../../types/event.types';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, back: vi.fn() }) }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock('./CreateEventTips', () => ({ CreateEventTips: () => null }));
vi.mock('./CreateEventForm', () => ({
  CreateEventForm: ({ onSuccess }: { onSuccess: (event: EventResponse) => void }) => (
    <button onClick={() => onSuccess({ id: 'evt-42' } as EventResponse)}>finish</button>
  ),
}));

import { CreateEventPageContent } from './CreateEventPageContent';

describe('CreateEventPageContent', () => {
  it('ao concluir vai para a página do evento criado', () => {
    render(<CreateEventPageContent />);
    fireEvent.click(screen.getByText('finish'));
    expect(push).toHaveBeenCalledWith('/dashboard/events/evt-42');
  });
});
