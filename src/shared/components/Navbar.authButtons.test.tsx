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
vi.mock('@/features/cart/hooks/use-cart-count', () => ({ useCartCount: () => ({ count: 0 }) }));
vi.mock('./LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));
vi.mock('./NavbarUserActions', () => ({ NavbarUserActions: () => null }));

import { render, screen } from '@testing-library/react';
import { Navbar } from './Navbar';

beforeEach(() => {
  auth.isLoggedIn = false;
  auth.user = null;
});

describe('Navbar — entrar e cadastrar (visitante)', () => {
  it('shows Entrar and Cadastrar as links that carry the current page as redirect', () => {
    render(<Navbar />);

    expect(screen.getByRole('link', { name: 'login' })).toHaveAttribute(
      'href',
      `/login?redirect=${encodeURIComponent('/events/abc')}`,
    );
    expect(screen.getByRole('link', { name: 'register' })).toHaveAttribute(
      'href',
      `/register?redirect=${encodeURIComponent('/events/abc')}`,
    );
  });

  it('hides Entrar and Cadastrar once signed in', () => {
    auth.isLoggedIn = true;
    auth.user = { email: 'a@b.com', displayName: 'Ana Silva' };

    render(<Navbar />);

    expect(screen.queryByRole('link', { name: 'login' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'register' })).not.toBeInTheDocument();
  });
});
