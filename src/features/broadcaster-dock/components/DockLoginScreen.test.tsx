import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/shared/hooks/use-hydrated', () => ({ useHydrated: () => true }));
vi.mock('../hooks/use-dock-login.mutation', () => ({
  useDockLoginMutation: () => ({ mutate: vi.fn(), isPending: false, error: null }),
}));

import { DockLoginScreen } from './DockLoginScreen';

describe('DockLoginScreen submit', () => {
  it('is a named submit button inside the login form', () => {
    render(<DockLoginScreen />);

    const submit = screen.getByRole('button', { name: 'Acessar o Studio' });
    expect(submit).toHaveAttribute('type', 'submit');
    expect(submit.closest('form')).not.toBeNull();
  });
});
