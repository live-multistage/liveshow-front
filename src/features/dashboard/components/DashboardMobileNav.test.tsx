import { describe, it, expect, vi } from 'vitest';
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/navigation', () => ({ usePathname: () => '/dashboard' }));
vi.mock('@/features/account', () => ({ useAuth: vi.fn() }));
vi.mock('@/features/notifications', () => ({ NotificationsDropdown: () => null }));
vi.mock('@live-show/design-system', () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  return {
    Logo: () => null,
    DropdownMenu: Pass,
    DropdownMenuTrigger: Pass,
    DropdownMenuContent: ({ children }: { children?: React.ReactNode }) => <div data-testid="mobile-nav-more">{children}</div>,
    DropdownMenuItem: Pass,
  };
});
vi.mock('./DashboardUserMenu', () => ({ DashboardUserMenu: () => null }));
import { render, screen, within } from '@testing-library/react';
import { DashboardMobileNav } from './DashboardMobileNav';
import { useAuth } from '@/features/account';
import { DEFAULT_FEATURE_FLAGS } from '@/features/feature-flags';

const mockedUseAuth = vi.mocked(useAuth);

describe('DashboardMobileNav — feature flag gating', () => {
  it('shows channels when linear_channels is on', () => {
    mockedUseAuth.mockReturnValue({ user: { role: 'ADMIN' } } as ReturnType<typeof useAuth>);
    render(<DashboardMobileNav flags={{ ...DEFAULT_FEATURE_FLAGS, linear_channels: true }} />);

    expect(screen.getByText('channels')).toBeInTheDocument();
  });

  it('hides channels when linear_channels is off', () => {
    mockedUseAuth.mockReturnValue({ user: { role: 'ADMIN' } } as ReturnType<typeof useAuth>);
    render(<DashboardMobileNav flags={{ ...DEFAULT_FEATURE_FLAGS, linear_channels: false }} />);

    expect(screen.queryByText('channels')).not.toBeInTheDocument();
    expect(screen.getByText('events')).toBeInTheDocument();
  });
});

// QA 2026-12-05: on phones the organizer had no way to reach Sales, Coupons,
// Organizations or Ads — the bottom bar cut them and nothing replaced them.
describe('DashboardMobileNav — "more" menu', () => {
  it('lists every nav item the bottom bar cuts', () => {
    mockedUseAuth.mockReturnValue({ user: { role: 'ORGANIZER' } } as ReturnType<typeof useAuth>);
    render(<DashboardMobileNav flags={{ ...DEFAULT_FEATURE_FLAGS, coupons: true, linear_channels: true }} />);

    const more = screen.getByTestId('mobile-nav-more');
    expect(within(more).getByRole('link', { name: /sales/ })).toHaveAttribute('href', '/dashboard/sales');
    expect(within(more).getByRole('link', { name: /coupons/ })).toHaveAttribute('href', '/dashboard/coupons');
    expect(within(more).getByRole('link', { name: /organizations/ })).toHaveAttribute('href', '/dashboard/organizations');
    expect(within(more).getByRole('link', { name: /advertisement/ })).toBeInTheDocument();
    expect(within(more).queryByRole('link', { name: /events/ })).not.toBeInTheDocument();
  });

  it('keeps flag-gated items out of it', () => {
    mockedUseAuth.mockReturnValue({ user: { role: 'ORGANIZER' } } as ReturnType<typeof useAuth>);
    render(<DashboardMobileNav flags={{ ...DEFAULT_FEATURE_FLAGS, coupons: false }} />);

    expect(within(screen.getByTestId('mobile-nav-more')).queryByRole('link', { name: /coupons/ })).not.toBeInTheDocument();
  });

  it('is absent when the bottom bar already shows every item', () => {
    mockedUseAuth.mockReturnValue({ user: { role: 'ARTIST' } } as ReturnType<typeof useAuth>);
    render(<DashboardMobileNav />);

    expect(screen.queryByTestId('mobile-nav-more')).not.toBeInTheDocument();
  });
});
