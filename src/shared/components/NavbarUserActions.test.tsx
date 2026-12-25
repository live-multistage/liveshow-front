import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AuthUser } from '@/features/account';
import { NavbarUserActions } from './NavbarUserActions';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
vi.mock('@/features/notifications/components/NotificationsDropdown', () => ({
  NotificationsDropdown: () => null,
}));

const user = { email: 'a@b.com', displayName: 'Ana Silva' } as AuthUser;

describe('NavbarUserActions links', () => {
  it('keeps the dashboard icon link and the tickets link on their hrefs', () => {
    render(<NavbarUserActions user={user} canAccessDashboard logout={vi.fn()} />);

    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.getByRole('link', { name: 'tickets' })).toHaveAttribute('href', '/tickets');
  });
});
