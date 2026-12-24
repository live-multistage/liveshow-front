import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
vi.mock('next-intl', () => ({
  useLocale: () => 'pt-BR',
  useTranslations: () => (key: string, values?: Record<string, string | number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));
vi.mock('../hooks/use-payout-destination', () => ({
  usePayoutDestinationChallenge: vi.fn(),
  useSavePayoutDestination: vi.fn(),
}));

import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PayoutDestinationChallenge } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';
import { PayoutReauthDialog } from './PayoutReauthDialog';
import { usePayoutDestinationChallenge, useSavePayoutDestination } from '../hooks/use-payout-destination';

const mockedChallenge = vi.mocked(usePayoutDestinationChallenge);
const mockedSave = vi.mocked(useSavePayoutDestination);

const DRAFT = { pixKeyType: 'CNPJ' as const, pixKey: '12.345.678/0001-95' };

function challengeWith(resendInSeconds: number): PayoutDestinationChallenge {
  return {
    challengeId: 'challenge-1',
    emailMasked: 'j***@rockfest.com',
    resendAvailableAt: new Date(Date.now() + resendInSeconds * 1000).toISOString(),
  };
}

function givenChallenge(mutateAsync: ReturnType<typeof vi.fn>) {
  mockedChallenge.mockReturnValue({ mutateAsync, isPending: false } as unknown as ReturnType<
    typeof usePayoutDestinationChallenge
  >);
}

function givenSave(mutate: ReturnType<typeof vi.fn>) {
  mockedSave.mockReturnValue({ mutate, isPending: false } as unknown as ReturnType<typeof useSavePayoutDestination>);
}

function renderDialog(overrides: { onSaved?: () => void; onRejected?: (e: AppError) => void } = {}) {
  const onClose = vi.fn();
  const onSaved = overrides.onSaved ?? vi.fn();
  const onRejected = overrides.onRejected ?? vi.fn();
  render(
    <PayoutReauthDialog
      orgId="org-1"
      draft={DRAFT}
      onClose={onClose}
      onSaved={onSaved}
      onRejected={onRejected}
    />,
  );
  return { onClose, onSaved, onRejected };
}

async function passPasswordStep(user: ReturnType<typeof userEvent.setup>, password = 'senha-correta') {
  await user.type(screen.getByLabelText('payoutReauthPasswordLabel'), password);
  await user.click(screen.getByRole('button', { name: 'payoutContinue' }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('PayoutReauthDialog', () => {
  it('asks for the password first', () => {
    givenChallenge(vi.fn());
    givenSave(vi.fn());

    renderDialog();

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('payoutReauthTitle')).toBeInTheDocument();
    expect(screen.getByText('payoutReauthPasswordDescription')).toBeInTheDocument();
    expect(screen.getByLabelText('payoutReauthPasswordLabel')).toHaveAttribute('type', 'password');
  });

  it('requests the code with the password and moves to the code step showing the masked e-mail', async () => {
    const user = userEvent.setup();
    const mutateAsync = vi.fn().mockResolvedValue(challengeWith(60));
    givenChallenge(mutateAsync);
    givenSave(vi.fn());
    renderDialog();

    await passPasswordStep(user);

    expect(mutateAsync).toHaveBeenCalledWith('senha-correta');
    expect(await screen.findByText('payoutReauthCodeDescription j***@rockfest.com')).toBeInTheDocument();
    expect(screen.getByLabelText('payoutReauthCodeLabel')).toBeInTheDocument();
  });

  it('shows the release date of a credential cooldown from the refusal', async () => {
    const user = userEvent.setup();
    const mutateAsync = vi.fn().mockRejectedValue({
      message: 'The Pix key is in its waiting period until 2026-12-15T02:57:51.846Z',
      status: 409,
      code: 'DESTINATION_COOLDOWN',
    });
    givenChallenge(mutateAsync);
    givenSave(vi.fn());
    renderDialog();

    await passPasswordStep(user, 'qualquer');

    const alert = await screen.findByText(/^payoutErrorDestinationCooldown /);
    expect(alert.textContent).toMatch(/de dez/);
  });

  it('explains an account without a password and links to the password reset', async () => {
    const user = userEvent.setup();
    const mutateAsync = vi.fn().mockRejectedValue({ message: 'no password', status: 400, code: 'PASSWORD_REQUIRED' });
    givenChallenge(mutateAsync);
    givenSave(vi.fn());
    renderDialog();

    await passPasswordStep(user, 'qualquer');

    expect(await screen.findByText('payoutErrorPasswordRequired')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'payoutErrorPasswordRequiredLink' })).toHaveAttribute('href', '/forgot-password');
  });

  it('shows the password error key when the challenge is refused', async () => {
    const user = userEvent.setup();
    const mutateAsync = vi.fn().mockRejectedValue({ message: 'wrong', status: 400, code: 'INVALID_PASSWORD' });
    givenChallenge(mutateAsync);
    givenSave(vi.fn());
    renderDialog();

    await passPasswordStep(user, 'senha-errada');

    expect(await screen.findByText('payoutErrorInvalidPassword')).toBeInTheDocument();
    expect(screen.getByLabelText('payoutReauthPasswordLabel')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByLabelText('payoutReauthCodeLabel')).not.toBeInTheDocument();
  });

  describe('resend countdown', () => {
    it('keeps resend disabled while the countdown runs', async () => {
      const user = userEvent.setup();
      givenChallenge(vi.fn().mockResolvedValue(challengeWith(60)));
      givenSave(vi.fn());
      renderDialog();
      await passPasswordStep(user);

      const resend = await screen.findByRole('button', { name: /payoutReauthResend/ });

      expect(resend).toBeDisabled();
      expect(resend).toHaveTextContent(/payoutReauthResend \d+/);
    });

    describe('with a faked countdown interval', () => {
      beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it('enables resend when the countdown ends and re-requests the code with the same password', async () => {
        const user = userEvent.setup();
        const mutateAsync = vi.fn().mockResolvedValue(challengeWith(60));
        givenChallenge(mutateAsync);
        givenSave(vi.fn());
        renderDialog();
        await passPasswordStep(user);
        await act(async () => {});

        act(() => {
          vi.advanceTimersByTime(60_000);
        });
        const resend = screen.getByRole('button', { name: 'payoutReauthResendNow' });
        expect(resend).toBeEnabled();

        await user.click(resend);

        expect(mutateAsync).toHaveBeenLastCalledWith('senha-correta');
        expect(mutateAsync).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('code step', () => {
    async function reachCodeStep(user: ReturnType<typeof userEvent.setup>, mutate: ReturnType<typeof vi.fn>) {
      givenChallenge(vi.fn().mockResolvedValue(challengeWith(60)));
      givenSave(mutate);
      renderDialog();
      await passPasswordStep(user);
      await screen.findByLabelText('payoutReauthCodeLabel');
    }

    it('shows the wrong-code error on the code field', async () => {
      const user = userEvent.setup();
      const mutate = vi.fn((_body: unknown, options: { onError: (e: AppError) => void }) =>
        options.onError({ message: 'bad code', status: 400, code: 'INVALID_CODE' }),
      );
      await reachCodeStep(user, mutate);

      await user.type(screen.getByLabelText('payoutReauthCodeLabel'), '000000');
      await user.click(screen.getByRole('button', { name: 'payoutReauthConfirm' }));

      expect(await screen.findByText('payoutErrorInvalidCode')).toBeInTheDocument();
      expect(screen.getByLabelText('payoutReauthCodeLabel')).toHaveAttribute('aria-invalid', 'true');
    });

    it('saves the normalized key with the challenge id and the code, then reports success', async () => {
      const user = userEvent.setup();
      const onSaved = vi.fn();
      const mutate = vi.fn((_body: unknown, options: { onSuccess: () => void }) => options.onSuccess());
      givenChallenge(vi.fn().mockResolvedValue(challengeWith(60)));
      givenSave(mutate);
      renderDialog({ onSaved });
      await passPasswordStep(user);
      await user.type(await screen.findByLabelText('payoutReauthCodeLabel'), '482913');

      await user.click(screen.getByRole('button', { name: 'payoutReauthConfirm' }));

      expect(mutate).toHaveBeenCalledWith(
        { pixKeyType: 'CNPJ', pixKey: '12345678000195', challengeId: 'challenge-1', code: '482913' },
        expect.any(Object),
      );
      expect(onSaved).toHaveBeenCalledTimes(1);
    });

    it('hands a rejected key back to the caller', async () => {
      const user = userEvent.setup();
      const mismatch: AppError = { message: 'holder', status: 422, code: 'PIX_KEY_HOLDER_MISMATCH' };
      const mutate = vi.fn((_body: unknown, options: { onError: (e: AppError) => void }) => options.onError(mismatch));
      const onRejected = vi.fn();
      givenChallenge(vi.fn().mockResolvedValue(challengeWith(60)));
      givenSave(mutate);
      renderDialog({ onRejected });
      await passPasswordStep(user);
      await user.type(await screen.findByLabelText('payoutReauthCodeLabel'), '482913');

      await user.click(screen.getByRole('button', { name: 'payoutReauthConfirm' }));

      expect(onRejected).toHaveBeenCalledWith(mismatch);
    });

    it('explains that a withdraw in progress blocks replacing the key, on the code step', async () => {
      const user = userEvent.setup();
      const onRejected = vi.fn();
      const mutate = vi.fn((_body: unknown, options: { onError: (e: AppError) => void }) =>
        options.onError({ message: 'busy', status: 409, code: 'PAYOUT_IN_PROGRESS' }),
      );
      givenChallenge(vi.fn().mockResolvedValue(challengeWith(60)));
      givenSave(mutate);
      renderDialog({ onRejected });
      await passPasswordStep(user);
      await user.type(await screen.findByLabelText('payoutReauthCodeLabel'), '482913');

      await user.click(screen.getByRole('button', { name: 'payoutReauthConfirm' }));

      expect(await screen.findByText('payoutKeyErrorPayoutInProgress')).toBeInTheDocument();
      expect(onRejected).not.toHaveBeenCalled();
    });
  });
});
