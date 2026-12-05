import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const auth = vi.fn();

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/features/account/hooks/use-auth', () => ({ useAuth: () => auth() }));

import { HomeComingSoon } from './HomeComingSoon';

describe('HomeComingSoon', () => {
  it('asks a visitor to sign up to be notified, or to log in', () => {
    auth.mockReturnValue({ isLoggedIn: false });
    render(<HomeComingSoon />);

    expect(screen.getByRole('link', { name: 'guest.cta' })).toHaveAttribute('href', '/register');
    expect(screen.getByRole('link', { name: 'guest.secondary' })).toHaveAttribute('href', '/login');
    expect(screen.getByText('guest.hint')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'member.cta' })).not.toBeInTheDocument();
  });

  it('points a logged-in viewer to following artists and the schedule', () => {
    auth.mockReturnValue({ isLoggedIn: true });
    render(<HomeComingSoon />);

    expect(screen.getByRole('link', { name: 'member.cta' })).toHaveAttribute('href', '/artists');
    expect(screen.getByRole('link', { name: 'member.secondary' })).toHaveAttribute('href', '/events');
    expect(screen.queryByRole('link', { name: 'guest.cta' })).not.toBeInTheDocument();
  });

  it('keeps a discreet way in for organizers', () => {
    auth.mockReturnValue({ isLoggedIn: false });
    render(<HomeComingSoon />);

    expect(screen.getByRole('link', { name: /organizer\.cta/ })).toHaveAttribute('href', '/be-partner');
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });
});
