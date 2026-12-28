import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('next-intl', () => ({
  useLocale: () => 'pt-BR',
  useTranslations: () => (key: string, values?: Record<string, string | number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));
vi.mock('../hooks/use-payout-destination', () => ({
  usePayoutDestination: vi.fn(),
  usePayoutDestinationChallenge: vi.fn(),
  useSavePayoutDestination: vi.fn(),
}));

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PayoutDestinationView } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';
import { PixPayoutDestinationCard } from './PixPayoutDestinationCard';
import {
  usePayoutDestination,
  usePayoutDestinationChallenge,
  useSavePayoutDestination,
} from '../hooks/use-payout-destination';
import { formatPayoutDateTime } from '../utils/payout-dates';

const mockedDestination = vi.mocked(usePayoutDestination);
const mockedChallenge = vi.mocked(usePayoutDestinationChallenge);
const mockedSave = vi.mocked(useSavePayoutDestination);

const COOLDOWN_UNTIL = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

const VERIFIED: PayoutDestinationView = {
  pixKeyType: 'CNPJ',
  maskedKey: '12.***.***/0001-**',
  holderName: 'Rock Fest Produções Ltda',
  status: 'VERIFIED',
  cooldownUntil: null,
};

function givenDestination(view: PayoutDestinationView | null) {
  mockedDestination.mockReturnValue({
    data: view,
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof usePayoutDestination>);
}

function givenReauth(
  save: (body: unknown, options: { onSuccess?: (v: PayoutDestinationView) => void; onError?: (e: AppError) => void }) => void = vi.fn(),
) {
  mockedChallenge.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({
      challengeId: 'challenge-1',
      emailMasked: 'j***@rockfest.com',
      resendAvailableAt: new Date(Date.now() + 60_000).toISOString(),
    }),
    isPending: false,
  } as unknown as ReturnType<typeof usePayoutDestinationChallenge>);
  mockedSave.mockReturnValue({
    mutate: vi.fn(save),
    isPending: false,
  } as unknown as ReturnType<typeof useSavePayoutDestination>);
}

async function fillKey(user: ReturnType<typeof userEvent.setup>, key: string) {
  await user.type(screen.getByRole('textbox', { name: 'payoutKeyValueLabel' }), key);
  await user.click(screen.getByRole('button', { name: 'payoutContinue' }));
}

async function openForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'payoutKeyCreate' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  givenReauth();
});

describe('PixPayoutDestinationCard', () => {
  it('invites the owner to register a key when none exists', () => {
    givenDestination(null);

    render(<PixPayoutDestinationCard orgId="org-1" />);

    expect(screen.getByText('payoutKeyEmpty')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'payoutKeyCreate' })).toBeInTheDocument();
  });

  it('opens the key form from the empty state', async () => {
    const user = userEvent.setup();
    givenDestination(null);
    render(<PixPayoutDestinationCard orgId="org-1" />);

    await openForm(user);

    expect(screen.getByRole('combobox', { name: 'payoutKeyTypeLabel' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'payoutKeyValueLabel' })).toBeInTheDocument();
    expect(screen.getByText('payoutKeyHolderHint')).toBeInTheDocument();
  });

  it('shows a verified key masked, with its holder and status', () => {
    givenDestination(VERIFIED);

    render(<PixPayoutDestinationCard orgId="org-1" />);

    expect(screen.getByText('12.***.***/0001-**')).toBeInTheDocument();
    expect(screen.getByText('Rock Fest Produções Ltda')).toBeInTheDocument();
    expect(screen.getByText('payoutKeyPillVerified')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'payoutKeyChange' })).toBeInTheDocument();
  });

  it('shows the cooldown with the date the key becomes usable', () => {
    givenDestination({ ...VERIFIED, status: 'COOLDOWN', cooldownUntil: COOLDOWN_UNTIL });

    render(<PixPayoutDestinationCard orgId="org-1" />);

    const date = formatPayoutDateTime(COOLDOWN_UNTIL, 'pt-BR');
    expect(screen.getByText(`payoutKeyPillCooldown ${date}`)).toBeInTheDocument();
    expect(screen.getByText(`payoutKeyCooldownNote ${date}`)).toBeInTheDocument();
  });

  it('explains that the first payout to a new key goes through review', () => {
    givenDestination({ ...VERIFIED, status: 'FIRST_PAYOUT_REVIEW' });

    render(<PixPayoutDestinationCard orgId="org-1" />);

    expect(screen.getByText('payoutKeyPillFirstReview')).toBeInTheDocument();
    expect(screen.getByText('payoutKeyFirstReviewNote')).toBeInTheDocument();
  });

  it('rejects a key whose check digits are wrong for the chosen type', async () => {
    const user = userEvent.setup();
    givenDestination(null);
    render(<PixPayoutDestinationCard orgId="org-1" />);
    await openForm(user);

    await fillKey(user, '12.345.678/0001-96');

    expect(await screen.findByText('payoutPixKeyInvalid')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks for the password before saving a valid key', async () => {
    const user = userEvent.setup();
    givenDestination(null);
    render(<PixPayoutDestinationCard orgId="org-1" />);
    await openForm(user);

    await fillKey(user, '12.345.678/0001-95');

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('payoutReauthTitle')).toBeInTheDocument();
    expect(screen.getByLabelText('payoutReauthPasswordLabel')).toBeInTheDocument();
  });

  it('keeps the form open and shows the holder mismatch under the key field', async () => {
    const user = userEvent.setup();
    const mismatch: AppError = { message: 'holder', status: 422, code: 'PIX_KEY_HOLDER_MISMATCH' };
    givenReauth((_body, options) => options.onError?.(mismatch));
    givenDestination(null);
    render(<PixPayoutDestinationCard orgId="org-1" />);
    await openForm(user);
    await fillKey(user, '12.345.678/0001-95');
    await user.type(await screen.findByLabelText('payoutReauthPasswordLabel'), 'senha-correta');
    await user.click(screen.getByRole('button', { name: 'payoutContinue' }));
    await user.type(await screen.findByLabelText('payoutReauthCodeLabel'), '482913');
    await user.click(screen.getByRole('button', { name: 'payoutReauthConfirm' }));

    expect(await screen.findByText('payoutErrorPixKeyHolderMismatch')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'payoutKeyValueLabel' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('closes the re-authentication once the key is saved', async () => {
    const user = userEvent.setup();
    givenReauth((_body, options) =>
      options.onSuccess?.({ ...VERIFIED, status: 'FIRST_PAYOUT_REVIEW' }),
    );
    givenDestination(null);
    render(<PixPayoutDestinationCard orgId="org-1" />);
    await openForm(user);
    await fillKey(user, '12.345.678/0001-95');
    await user.type(await screen.findByLabelText('payoutReauthPasswordLabel'), 'senha-correta');
    await user.click(screen.getByRole('button', { name: 'payoutContinue' }));
    await user.type(await screen.findByLabelText('payoutReauthCodeLabel'), '482913');
    await user.click(screen.getByRole('button', { name: 'payoutReauthConfirm' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
