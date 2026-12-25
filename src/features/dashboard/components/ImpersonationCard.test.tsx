import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ImpersonationCard } from './ImpersonationCard';

const searchUsers = vi.hoisted(() => vi.fn());
const startImpersonation = vi.hoisted(() => vi.fn());

vi.mock('next-intl', () => {
  const t = Object.assign((key: string) => key, { rich: (key: string) => key });
  return { useTranslations: () => t };
});
vi.mock('@/features/platform-admin/services/platform-admin.service', () => ({
  platformAdminService: { searchUsers, startImpersonation },
}));
vi.mock('@/features/account', () => ({ useAuth: () => ({ user: null, login: vi.fn() }) }));

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ImpersonationCard />
    </QueryClientProvider>,
  );
}

describe('ImpersonationCard buttons', () => {
  beforeEach(() => {
    searchUsers.mockReset();
    startImpersonation.mockReset();
    searchUsers.mockResolvedValue([{ id: 'u-1', email: 'a@b.c', displayName: 'Ana', role: 'ORGANIZER' }]);
  });

  it('search is a named submit button that searches users', async () => {
    renderCard();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    await waitFor(() => expect(searchUsers).toHaveBeenCalledWith('ana'));
  });
});
