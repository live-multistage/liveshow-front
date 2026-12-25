import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ImpersonationBanner } from './ImpersonationBanner';
import { useImpersonationStore } from './impersonation.store';

const endImpersonation = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('../services/platform-admin.service', () => ({ platformAdminService: { endImpersonation } }));
vi.mock('@/features/account/hooks/use-auth', () => ({ useAuth: () => ({ login: vi.fn() }) }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ clear: vi.fn() }) }));

describe('ImpersonationBanner end button', () => {
  beforeEach(() => {
    endImpersonation.mockClear();
    useImpersonationStore.setState({
      active: true,
      target: { id: 'u-1', email: 'a@b.c', displayName: 'Ana' },
      expiresAt: null,
      jti: 'jti-1',
      adminToken: null,
      adminUser: null,
    });
  });

  it('is a named button that ends the session', async () => {
    render(<ImpersonationBanner />);

    fireEvent.click(screen.getByRole('button', { name: /Encerrar/ }));

    await waitFor(() => expect(endImpersonation).toHaveBeenCalledWith('u-1', 'jti-1'));
  });
});
