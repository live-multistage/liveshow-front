import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AxiosError } from 'axios';

const replace = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/dashboard',
}));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const authCheck = vi.fn();
vi.mock('@/features/account', () => ({
  useAuth: () => ({ isLoading: false, isLoggedIn: true }),
  useAuthCheck: () => authCheck(),
}));

import { DashboardGuard } from './DashboardGuard';

describe('DashboardGuard', () => {
  beforeEach(() => {
    replace.mockClear();
    authCheck.mockReset();
  });

  it('erro de rede mostra aviso com tentar de novo e não redireciona', () => {
    authCheck.mockReturnValue({ data: undefined, isLoading: false, error: new Error('Network Error'), refetch: vi.fn() });
    render(<DashboardGuard>painel</DashboardGuard>);
    expect(screen.getByText('loadError')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'retry' })).toBeInTheDocument();
    expect(screen.queryByText('painel')).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('allowed:false continua indo para a home', () => {
    authCheck.mockReturnValue({ data: { allowed: false }, isLoading: false, error: null, refetch: vi.fn() });
    render(<DashboardGuard>painel</DashboardGuard>);
    expect(replace).toHaveBeenCalledWith('/');
  });

  it('403 continua indo para a home', () => {
    const forbidden = new AxiosError('Forbidden', '403', undefined, undefined, {
      status: 403, statusText: 'Forbidden', data: {}, headers: {}, config: {} as never,
    });
    authCheck.mockReturnValue({ data: undefined, isLoading: false, error: forbidden, refetch: vi.fn() });
    render(<DashboardGuard>painel</DashboardGuard>);
    expect(replace).toHaveBeenCalledWith('/');
    expect(screen.queryByText('loadError')).not.toBeInTheDocument();
  });

  it('Tentar de novo chama refetch', () => {
    const refetch = vi.fn();
    authCheck.mockReturnValue({ data: undefined, isLoading: false, error: new Error('Network Error'), refetch });
    render(<DashboardGuard>painel</DashboardGuard>);
    fireEvent.click(screen.getByRole('button', { name: 'retry' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('allowed:true mostra o painel', () => {
    authCheck.mockReturnValue({ data: { allowed: true }, isLoading: false, error: null, refetch: vi.fn() });
    render(<DashboardGuard>painel</DashboardGuard>);
    expect(screen.getByText('painel')).toBeInTheDocument();
  });
});
