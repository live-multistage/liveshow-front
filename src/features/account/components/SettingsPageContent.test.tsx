vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@tanstack/react-query', () => ({ useQuery: vi.fn() }));
vi.mock('../hooks/use-auth', () => ({ useAuth: () => ({ logout: vi.fn() }) }));
vi.mock('../mutations/upload-avatar.mutation', () => ({ useUploadAvatarMutation: () => ({ mutate: vi.fn(), isPending: false }) }));
const pending = vi.hoisted(() => ({ profile: false, password: false }));
vi.mock('../mutations/change-password.mutation', () => ({ useChangePasswordMutation: () => ({ mutate: vi.fn(), isPending: pending.password }) }));
vi.mock('../mutations/disable-account.mutation', () => ({ useDisableAccountMutation: () => ({ mutate: vi.fn(), isPending: false }) }));
vi.mock('../queries/get-sessions', () => ({
  useSessionsQuery: () => ({ data: { pages: [] }, fetchNextPage: vi.fn(), hasNextPage: false, isFetchingNextPage: false }),
}));
vi.mock('../mutations/revoke-session.mutation', () => ({ useRevokeSessionMutation: () => ({ mutate: vi.fn(), isPending: false }) }));
vi.mock('../queries/get-notification-preferences', () => ({
  useNotificationPreferencesQuery: () => ({ data: undefined }),
  useUpdateNotificationPreferencesMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));
const setConsent = vi.fn();
let mockConsent: 'granted' | 'denied' | null = null;
vi.mock('@/lib/analytics/consent', () => ({ useAnalyticsConsent: () => ({ consent: mockConsent, setConsent }) }));
vi.mock('@/features/consent/privacy.service', () => ({ privacyService: { syncConsent: vi.fn(), exportData: vi.fn(), deleteAnalyticsData: vi.fn() } }));

const track = vi.fn();
vi.mock('@/lib/analytics/tracking', () => ({ useAnalytics: () => ({ track }) }));
vi.mock('@live-show/analytics-sdk/react', () => ({
  TrackFeature: ({ children }: { children: React.ReactNode }) => children,
}));

let updateProfileMutate: ReturnType<typeof vi.fn>;
vi.mock('../mutations/update-profile.mutation', () => ({
  useUpdateProfileMutation: () => ({ mutate: updateProfileMutate, isPending: pending.profile, error: null }),
}));

const usernameField = {
  draft: 'ysrael', setDraft: vi.fn(), state: { kind: 'current' } as { kind: string }, dirty: false,
  canSave: false, saving: false, save: vi.fn(), reset: vi.fn(),
};
vi.mock('../hooks/use-username-field', () => ({ useUsernameField: () => usernameField }));

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useQuery } from '@tanstack/react-query';
import { SettingsPageContent } from './SettingsPageContent';

const me = {
  id: 'u1',
  displayName: 'Ysrael Moreno',
  email: 'ysrael@example.com',
  phone: null,
  taxDocument: null,
  bio: null,
  avatarUrl: null,
  role: 'USER',
  createdAt: '2026-01-01T00:00:00Z',
  analyticsConsent: null,
};

describe('SettingsPageContent — taxDocument validation', () => {
  beforeEach(() => {
    updateProfileMutate = vi.fn();
    vi.mocked(useQuery).mockReturnValue({ data: me, isLoading: false } as never);
  });

  it('shows the field error and does not call the mutation for an invalid CPF/CNPJ', async () => {
    render(<SettingsPageContent twoFactorEnabled={false} />);

    const taxDocumentInput = screen.getByPlaceholderText('000.000.000-00');
    fireEvent.change(taxDocumentInput, { target: { value: '123' } });

    const forms = document.querySelectorAll('form');
    fireEvent.submit(forms[0]);

    await waitFor(() => expect(screen.getByText('CPF ou CNPJ inválido.')).toBeInTheDocument());
    expect(updateProfileMutate).not.toHaveBeenCalled();
  });
});

describe('SettingsPageContent — consent tracking', () => {
  beforeEach(() => {
    updateProfileMutate = vi.fn();
    vi.mocked(useQuery).mockReturnValue({ data: me, isLoading: false } as never);
    track.mockClear();
    setConsent.mockClear();
    mockConsent = null;
  });

  it('tracks consent_decided exactly once when toggling from null (denied) to granted', () => {
    render(<SettingsPageContent twoFactorEnabled={false} />);

    const consentToggle = document.querySelector('#privacidade button') as HTMLButtonElement;
    fireEvent.click(consentToggle);

    expect(track).toHaveBeenCalledWith('consent_decided', { choice: 'granted' });
    expect(track).toHaveBeenCalledTimes(1);
    expect(setConsent).toHaveBeenCalledWith('granted');
  });

  it('never tracks consent_decided when toggling from granted to denied', () => {
    mockConsent = 'granted';
    render(<SettingsPageContent twoFactorEnabled={false} />);

    const consentToggle = document.querySelector('#privacidade button') as HTMLButtonElement;
    fireEvent.click(consentToggle);

    expect(track).not.toHaveBeenCalled();
    expect(setConsent).toHaveBeenCalledWith('denied');
  });
});

describe('SettingsPageContent — username', () => {
  const submit = () => fireEvent.submit(document.querySelectorAll('form')[0]);

  beforeEach(() => {
    updateProfileMutate = vi.fn();
    vi.mocked(useQuery).mockReturnValue({ data: me, isLoading: false } as never);
    Object.assign(usernameField, {
      state: { kind: 'current' }, dirty: false, canSave: false, saving: false,
      save: vi.fn().mockResolvedValue({}), reset: vi.fn(),
    });
  });

  it('saves the username before the rest of the profile', async () => {
    Object.assign(usernameField, { state: { kind: 'available' }, dirty: true, canSave: true });
    render(<SettingsPageContent twoFactorEnabled={false} />);
    submit();

    await waitFor(() => expect(updateProfileMutate).toHaveBeenCalled());
    expect(usernameField.save).toHaveBeenCalledTimes(1);
    expect(usernameField.save.mock.invocationCallOrder[0]).toBeLessThan(
      updateProfileMutate.mock.invocationCallOrder[0],
    );
  });

  it('skips the profile update when the username save fails', async () => {
    Object.assign(usernameField, { dirty: true, canSave: true, save: vi.fn().mockRejectedValue(new Error('409')) });
    render(<SettingsPageContent twoFactorEnabled={false} />);
    submit();

    await waitFor(() => expect(usernameField.save).toHaveBeenCalled());
    expect(updateProfileMutate).not.toHaveBeenCalled();
  });

  it('shows a generic error when the username save fails with an unmapped error', async () => {
    Object.assign(usernameField, { dirty: true, canSave: true, save: vi.fn().mockRejectedValue({ status: 500, message: 'boom' }) });
    render(<SettingsPageContent twoFactorEnabled={false} />);
    submit();

    expect(await screen.findByText('saveError')).toBeInTheDocument();
    expect(updateProfileMutate).not.toHaveBeenCalled();
  });

  it('shows the generic error for a throttle 429 without the cooldown code', async () => {
    Object.assign(usernameField, { dirty: true, canSave: true, save: vi.fn().mockRejectedValue({ status: 429, message: 'Too many requests' }) });
    render(<SettingsPageContent twoFactorEnabled={false} />);
    submit();

    expect(await screen.findByText('saveError')).toBeInTheDocument();
  });

  it('stays silent for the rename cooldown (the field shows it)', async () => {
    Object.assign(usernameField, { dirty: true, canSave: true, save: vi.fn().mockRejectedValue({ status: 429, code: 'USERNAME_CHANGE_TOO_SOON', message: 'x' }) });
    render(<SettingsPageContent twoFactorEnabled={false} />);
    submit();

    await waitFor(() => expect(usernameField.save).toHaveBeenCalled());
    expect(screen.queryByText('saveError')).not.toBeInTheDocument();
  });

  it('stays silent for mapped failures (the field shows them)', async () => {
    Object.assign(usernameField, { dirty: true, canSave: true, save: vi.fn().mockRejectedValue({ status: 409, code: 'USERNAME_TAKEN', message: 'x' }) });
    render(<SettingsPageContent twoFactorEnabled={false} />);
    submit();

    await waitFor(() => expect(usernameField.save).toHaveBeenCalled());
    expect(screen.queryByText('x')).not.toBeInTheDocument();
  });

  it('shows only the username banner when it changed', async () => {
    updateProfileMutate = vi.fn((_v, o?: { onSuccess?: () => void }) => o?.onSuccess?.());
    Object.assign(usernameField, { dirty: true, canSave: true });
    render(<SettingsPageContent twoFactorEnabled={false} />);
    submit();

    expect(await screen.findByText('saved')).toBeInTheDocument();
    expect(screen.queryByText('Perfil atualizado.')).not.toBeInTheDocument();
  });

  it('does not save an untouched username', async () => {
    render(<SettingsPageContent twoFactorEnabled={false} />);
    submit();

    await waitFor(() => expect(updateProfileMutate).toHaveBeenCalled());
    expect(usernameField.save).not.toHaveBeenCalled();
  });

  it('disables Save while a changed username is not available', () => {
    Object.assign(usernameField, { state: { kind: 'taken' }, dirty: true, canSave: false });
    render(<SettingsPageContent twoFactorEnabled={false} />);
    expect(screen.getByRole('button', { name: /Salvar alterações/ })).toBeDisabled();
  });

  it('Cancelar resets the username field', () => {
    render(<SettingsPageContent twoFactorEnabled={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(usernameField.reset).toHaveBeenCalledTimes(1);
  });
});

describe('SettingsPageContent — pending saves', () => {
  beforeEach(() => {
    pending.profile = false;
    pending.password = false;
    vi.mocked(useQuery).mockReturnValue({ data: me, isLoading: false } as never);
  });

  it('profile save is busy and disabled while saving', () => {
    pending.profile = true;
    render(<SettingsPageContent twoFactorEnabled={false} />);

    const save = screen.getByRole('button', { name: 'Salvando...' });
    expect(save).toHaveAttribute('aria-busy', 'true');
    expect(save).toBeDisabled();
  });

  it('password save is busy and disabled while saving', () => {
    pending.password = true;
    render(<SettingsPageContent twoFactorEnabled={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));

    const save = screen.getByRole('button', { name: 'Salvando...' });
    expect(save).toHaveAttribute('aria-busy', 'true');
    expect(save).toBeDisabled();
  });
});
