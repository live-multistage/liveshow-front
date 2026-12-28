import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/navigation', () => ({ usePathname: () => '/events/abc' }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

const auth = { user: null as unknown, isLoggedIn: false, logout: vi.fn() };
vi.mock('@/features/account/hooks/use-auth', () => ({ useAuth: () => auth }));
vi.mock('@/features/account/hooks/use-auth-check', () => ({
  useAuthCheck: () => ({ data: { allowed: false } }),
}));
vi.mock('@/features/notifications/components/NotificationsDropdown', () => ({
  NotificationsDropdown: () => null,
}));
vi.mock('@/features/cart/hooks/use-cart-count', () => ({ useCartCount: () => ({ count: 0 }) }));
vi.mock('./LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));
vi.mock('./NavbarUserActions', () => ({ NavbarUserActions: () => null }));

import { render, screen, fireEvent } from '@testing-library/react';
import { Navbar } from './Navbar';

beforeEach(() => {
  auth.isLoggedIn = false;
  auth.user = null;
  auth.logout.mockReset();
});

describe('Navbar controls', () => {
  it('keeps the cart icon as a link to the cart', () => {
    render(<Navbar />);

    expect(screen.getByRole('link', { name: 'cart' })).toHaveAttribute('href', '/cart');
  });

  it('keeps the mobile logout as a button that signs out and closes the menu', () => {
    auth.isLoggedIn = true;
    auth.user = { email: 'a@b.com', displayName: 'Ana Silva' };

    render(<Navbar />);
    fireEvent.click(screen.getByRole('button', { name: 'openMenu' }));
    fireEvent.click(screen.getByRole('button', { name: 'logout' }));

    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'logout' })).not.toBeInTheDocument();
  });
});
