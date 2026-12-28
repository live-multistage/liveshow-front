import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LiveNotStarted } from './LiveNotStarted';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/live/evt-1',
}));

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('../hooks/use-stream-unlock', () => ({ useStreamUnlock: () => ({ unlock: vi.fn(), pending: false }) }));

const useAuth = vi.fn();
vi.mock('@/features/account/hooks/use-auth', () => ({
  useAuth: () => useAuth(),
}));

const useGetEventQuery = vi.fn();
vi.mock('@/features/events/queries/get-event', () => ({
  useGetEventQuery: (...args: unknown[]) => useGetEventQuery(...args),
}));

const useWishlistIdsQuery = vi.fn();
const mutate = vi.fn();
const useToggleWishlistMutation = vi.fn();
vi.mock('@/features/wishlist', () => ({
  useWishlistIdsQuery: (...args: unknown[]) => useWishlistIdsQuery(...args),
  useToggleWishlistMutation: () => useToggleWishlistMutation(),
}));

beforeEach(() => {
  useAuth.mockReturnValue({ isLoggedIn: true });
  useWishlistIdsQuery.mockReturnValue({ data: [] });
  useToggleWishlistMutation.mockReturnValue({ mutate, isPending: false });
  mutate.mockReset();
});

describe('LiveNotStarted', () => {
  it('shows a ticking countdown when startsAt is in the future', () => {
    useGetEventQuery.mockReturnValue({
      data: { title: 'Show', startsAt: new Date(Date.now() + 3661_000).toISOString() },
    });

    render(<LiveNotStarted eventId="evt-1" cameraCount={3} onExit={vi.fn()} />);

    expect(screen.getByText('A TRANSMISSÃO COMEÇA EM')).toBeInTheDocument();
    expect(screen.getByText(/01:0[01]:0[01]/)).toBeInTheDocument();
  });

  it('hides the countdown when startsAt is in the past', () => {
    useGetEventQuery.mockReturnValue({
      data: { title: 'Show', startsAt: new Date(Date.now() - 1000).toISOString() },
    });

    render(<LiveNotStarted eventId="evt-1" cameraCount={3} onExit={vi.fn()} />);

    expect(screen.queryByText('A TRANSMISSÃO COMEÇA EM')).not.toBeInTheDocument();
    expect(screen.getByText('AGUARDANDO O INÍCIO DA TRANSMISSÃO')).toBeInTheDocument();
  });

  it('wires "Avisar quando começar" to the wishlist toggle mutation', () => {
    useGetEventQuery.mockReturnValue({ data: { title: 'Show' } });

    render(<LiveNotStarted eventId="evt-1" cameraCount={3} onExit={vi.fn()} />);
    fireEvent.click(screen.getByText('Avisar quando começar'));

    expect(mutate).toHaveBeenCalledWith({ eventId: 'evt-1', saved: false });
  });

  it('keeps the back control and the schedule link', () => {
    const onExit = vi.fn();
    useGetEventQuery.mockReturnValue({ data: { title: 'Show', slug: 'show-slug' } });

    render(<LiveNotStarted eventId="evt-1" cameraCount={3} onExit={onExit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));

    expect(onExit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Ver programação' })).toHaveAttribute('href', '/events/show-slug');
  });

  it('reflects the saved state on the remind toggle with aria-pressed', () => {
    useGetEventQuery.mockReturnValue({ data: { title: 'Show' } });

    const { unmount } = render(<LiveNotStarted eventId="evt-1" cameraCount={3} onExit={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Avisar quando começar' })).toHaveAttribute('aria-pressed', 'false');
    unmount();

    useWishlistIdsQuery.mockReturnValue({ data: ['evt-1'] });
    render(<LiveNotStarted eventId="evt-1" cameraCount={3} onExit={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Você será avisado' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows "Você será avisado" once the event is already on the wishlist', () => {
    useWishlistIdsQuery.mockReturnValue({ data: ['evt-1'] });
    useGetEventQuery.mockReturnValue({ data: { title: 'Show' } });

    render(<LiveNotStarted eventId="evt-1" cameraCount={3} onExit={vi.fn()} />);

    expect(screen.getByText('Você será avisado')).toBeInTheDocument();
  });
});
