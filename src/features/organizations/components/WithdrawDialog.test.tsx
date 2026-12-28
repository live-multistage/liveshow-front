import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('next-intl', () => ({
  useLocale: () => 'pt-BR',
  useTranslations: () => (key: string, values?: Record<string, string | number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));
vi.mock('../hooks/use-withdraw-ledger-balance', () => ({
  useWithdrawLedgerBalance: vi.fn(),
  isAsyncPayoutResult: (result: { rail?: string }) => 'rail' in result,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../hooks/use-organization-ledger', () => ({
  useOrganizationLedger: vi.fn(() => ({ refetch: vi.fn() })),
}));

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import type { PayoutDestinationView, PayoutView } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';
import { WithdrawDialog } from './WithdrawDialog';
import { useWithdrawLedgerBalance } from '../hooks/use-withdraw-ledger-balance';
import { useOrganizationLedger } from '../hooks/use-organization-ledger';
import { formatPayoutDateTime } from '../utils/payout-dates';

const mockedWithdraw = vi.mocked(useWithdrawLedgerBalance);

const VERIFIED: PayoutDestinationView = {
  pixKeyType: 'CNPJ',
  maskedKey: '12.***.***/0001-**',
  holderName: 'Rock Fest Produções Ltda',
  status: 'VERIFIED',
  cooldownUntil: null,
};

const COOLDOWN_UNTIL = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

const REQUESTED: PayoutView = {
  id: 'p-1',
  rail: 'ASAAS_PIX',
  funding: 'ASAAS',
  status: 'RESERVED',
  amount: 1284.5,
  currency: 'BRL',
  destinationMasked: '12.***.***/0001-**',
  createdAt: '2026-12-12T14:30:00.000Z',
  updatedAt: '2026-12-12T14:30:00.000Z',
  failureReason: null,
  balanceRestored: false,
};

function appError(code: string, message = 'refused'): AppError {
  return { status: 422, code, message };
}

function givenWithdraw(overrides: Partial<{ mutate: ReturnType<typeof vi.fn>; isPending: boolean }> = {}) {
  const mutate = overrides.mutate ?? vi.fn();
  mockedWithdraw.mockReturnValue({
    mutate,
    isPending: overrides.isPending ?? false,
  } as unknown as ReturnType<typeof useWithdrawLedgerBalance>);
  return mutate;
}

function renderDialog(props: Partial<Parameters<typeof WithdrawDialog>[0]> = {}) {
  const onClose = vi.fn();
  const view = render(
    <WithdrawDialog
      orgId="org-1"
      available={1284.5}
      destination={VERIFIED}
      onClose={onClose}
      {...props}
    />,
  );
  return { ...view, onClose };
}

beforeEach(() => {
  vi.clearAllMocks();
  givenWithdraw();
});

describe('WithdrawDialog', () => {
  it('shows the amount, the masked key and the holder', () => {
    renderDialog();

    expect(screen.getByRole('dialog')).toHaveTextContent('withdrawConfirmTitle');
    expect(screen.getByText(/R\$\s1\.284,50/)).toBeInTheDocument();
    expect(screen.getByText(/12\.\*\*\*\.\*\*\*\/0001-\*\*/)).toBeInTheDocument();
    expect(screen.getByText(/Rock Fest Produções Ltda/)).toBeInTheDocument();
    expect(screen.getByText('withdrawDialogDailyCap')).toBeInTheDocument();
  });

  it('shows the first-payout review note only when the key is under first-payout review', () => {
    const { unmount } = renderDialog();
    expect(screen.queryByText('withdrawDialogFirstPayoutReview')).not.toBeInTheDocument();
    unmount();

    renderDialog({ destination: { ...VERIFIED, status: 'FIRST_PAYOUT_REVIEW' } });
    expect(screen.getByText('withdrawDialogFirstPayoutReview')).toBeInTheDocument();
  });

  it('confirms the Pix withdraw of the ASAAS funding source', async () => {
    const user = userEvent.setup();
    const mutate = givenWithdraw();
    renderDialog();

    await user.click(screen.getByRole('button', { name: 'withdrawConfirmAction' }));

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate.mock.calls[0][0]).toEqual({ funding: 'ASAAS' });
  });

  it('disables both buttons and marks the dialog busy while the withdraw is sent', () => {
    givenWithdraw({ isPending: true });
    renderDialog();

    expect(screen.getByRole('dialog')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'payoutCancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'withdrawSending' })).toBeDisabled();
  });

  it('marks the confirm button busy while the withdraw is sent', () => {
    givenWithdraw({ isPending: true });
    renderDialog();

    expect(screen.getByRole('button', { name: 'withdrawSending' })).toHaveAttribute('aria-busy', 'true');
  });

  it('closes and shows the sending toast when the API answers APPROVED', async () => {
    const user = userEvent.setup();
    givenWithdraw({
      mutate: vi.fn((_variables: unknown, options: { onSuccess: (view: PayoutView) => void }) =>
        options.onSuccess({ ...REQUESTED, status: 'APPROVED' }),
      ),
    });
    const { onClose } = renderDialog();

    await user.click(screen.getByRole('button', { name: 'withdrawConfirmAction' }));

    expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/^withdrawRequestedToast /));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('tells the owner the withdraw awaits admin approval when the API answers RESERVED', async () => {
    const user = userEvent.setup();
    givenWithdraw({
      mutate: vi.fn((_variables: unknown, options: { onSuccess: (view: PayoutView) => void }) =>
        options.onSuccess(REQUESTED),
      ),
    });
    const { onClose } = renderDialog();

    await user.click(screen.getByRole('button', { name: 'withdrawConfirmAction' }));

    expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/^withdrawAwaitingApprovalToast /));
    expect(toast.success).not.toHaveBeenCalledWith(expect.stringMatching(/^withdrawRequestedToast /));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the dialog open and shows the minimum-amount error inline', async () => {
    const user = userEvent.setup();
    givenWithdraw({
      mutate: vi.fn((_variables: unknown, options: { onError: (error: AppError) => void }) =>
        options.onError(appError('BELOW_MINIMUM')),
      ),
    });
    const { onClose } = renderDialog();

    await user.click(screen.getByRole('button', { name: 'withdrawConfirmAction' }));

    expect(screen.getByRole('alert')).toHaveTextContent('payoutErrorBelowMinimum');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it.each(['ASAAS_CUSTODY_DISABLED', 'ORGANIZATION_ON_HOLD', 'PIX_PAYOUTS_DISABLED', 'TAX_DOCUMENT_REQUIRED'])(
    'disables Confirmar after the definitive refusal %s, since retrying cannot succeed',
    async (code) => {
      const user = userEvent.setup();
      givenWithdraw({
        mutate: vi.fn((_variables: unknown, options: { onError: (error: AppError) => void }) =>
          options.onError(appError(code)),
        ),
      });
      renderDialog();

      await user.click(screen.getByRole('button', { name: 'withdrawConfirmAction' }));

      expect(screen.getByRole('button', { name: 'withdrawConfirmAction' })).toBeDisabled();
    },
  );

  it('shows the cooldown error with the date the key becomes usable', async () => {
    const user = userEvent.setup();
    givenWithdraw({
      mutate: vi.fn((_variables: unknown, options: { onError: (error: AppError) => void }) =>
        options.onError(appError('DESTINATION_COOLDOWN', 'cooldown')),
      ),
    });
    renderDialog({ destination: { ...VERIFIED, status: 'COOLDOWN', cooldownUntil: COOLDOWN_UNTIL } });

    await user.click(screen.getByRole('button', { name: 'withdrawConfirmAction' }));

    expect(screen.getByRole('alert')).toHaveTextContent(formatPayoutDateTime(COOLDOWN_UNTIL, 'pt-BR'));
  });

  it('tells the owner the rest stays for tomorrow when the balance is above the daily cap', () => {
    renderDialog({ available: 6000 });

    expect(screen.getByText('withdrawDialogPartialNotice')).toBeInTheDocument();
  });

  it('does not mention the daily cap remainder when the balance is within the cap', () => {
    renderDialog({ available: 1284.5 });

    expect(screen.queryByText('withdrawDialogPartialNotice')).not.toBeInTheDocument();
  });

  it('announces the amount the API accepted when it is below the balance', async () => {
    const user = userEvent.setup();
    givenWithdraw({
      mutate: vi.fn((_variables: unknown, options: { onSuccess: (view: PayoutView) => void }) =>
        options.onSuccess({ ...REQUESTED, status: 'APPROVED', amount: 5000 }),
      ),
    });
    renderDialog({ available: 6000 });

    await user.click(screen.getByRole('button', { name: 'withdrawConfirmAction' }));

    expect(vi.mocked(toast.success).mock.calls[0][0]).toMatch(/^withdrawRequestedToast .*5\.000,00/);
  });

  it('refetches the ledger when it opens so the amount is current', () => {
    const refetch = vi.fn();
    vi.mocked(useOrganizationLedger).mockReturnValue({ refetch } as never);

    renderDialog();

    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the new amount when the available balance rises while the dialog is open', () => {
    const { rerender, onClose } = renderDialog({ available: 1284.5 });

    rerender(<WithdrawDialog orgId="org-1" available={2000} destination={VERIFIED} onClose={onClose} />);

    expect(screen.getByText(/2\.000,00/)).toBeInTheDocument();
    expect(screen.queryByText(/1\.284,50/)).not.toBeInTheDocument();
  });

  it('shows the balance-changed copy when the available balance drops below the amount it opened with', () => {
    const { rerender, onClose } = renderDialog({ available: 1284.5 });

    rerender(
      <WithdrawDialog orgId="org-1" available={100} destination={VERIFIED} onClose={onClose} />,
    );

    expect(within(screen.getByRole('alert')).getByText('payoutErrorBalanceChanged')).toBeInTheDocument();
  });
});
