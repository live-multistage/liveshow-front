import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import type { AdminPayoutQueueItem } from '@live-show/api-contracts';
import { CustodyResolvePanel } from './CustodyResolvePanel';
import { usePayoutQueueQuery } from '../queries/get-payout-queue';
import {
  useRegisterPayoutResolution,
  useConfirmPayoutResolution,
  useDiscardPayoutResolution,
} from '../mutations/custody-payout.mutations';
import { useAuth } from '@/features/account';

// The platform-admin suite runs on a loaded machine; RTL queries alone can pass 5s.
vi.setConfig({ testTimeout: 15_000 });

vi.mock('next-intl', () => ({ useLocale: () => 'pt-BR', useTranslations: () => (key: string) => key }));
vi.mock('../queries/get-payout-queue', () => ({ usePayoutQueueQuery: vi.fn() }));
vi.mock('../mutations/custody-payout.mutations', () => ({
  useRegisterPayoutResolution: vi.fn(),
  useConfirmPayoutResolution: vi.fn(),
  useDiscardPayoutResolution: vi.fn(),
}));
vi.mock('@/features/account', () => ({ useAuth: vi.fn() }));

const requestedAt = new Date(2026, 11, 9, 16, 20).toISOString();
const resolvedAt = new Date(2026, 11, 12, 13, 5).toISOString();

function makeItem(overrides: Partial<AdminPayoutQueueItem> = {}): AdminPayoutQueueItem {
  return {
    payout: {
      id: 'p2',
      rail: 'ASAAS_PIX',
      funding: 'ASAAS',
      status: 'SENT',
      amount: 3450,
      currency: 'BRL',
      destinationMasked: '98.***.***/0001-**',
      createdAt: requestedAt,
      updatedAt: requestedAt,
      failureReason: null,
      balanceRestored: false,
    },
    organizationId: 'o2',
    organizationName: 'Festival Sol Nascente',
    taxDocumentMasked: '98.765.432/0001-10',
    holderNameFromAsaas: null,
    lastAsaasStatus: 'PROCESSING',
    ageMinutes: 4320,
    pendingResolution: null,
    ...overrides,
  };
}

const pendingResolution = {
  outcome: 'SENT' as const,
  evidence: 'TRF_0192837',
  reason: 'Status pago confirmado no painel do Asaas',
  byAdminId: 'admin-2',
  at: resolvedAt,
};

describe('CustodyResolvePanel', () => {
  const register = vi.fn();
  const confirm = vi.fn();
  const discard = vi.fn();
  let queue: AdminPayoutQueueItem[];

  beforeEach(() => {
    vi.clearAllMocks();
    queue = [makeItem()];
    vi.mocked(usePayoutQueueQuery).mockImplementation(() => ({ data: queue, isLoading: false, isError: false }) as never);
    vi.mocked(useRegisterPayoutResolution).mockReturnValue({ mutate: register, isPending: false } as never);
    vi.mocked(useConfirmPayoutResolution).mockReturnValue({ mutate: confirm, isPending: false } as never);
    vi.mocked(useDiscardPayoutResolution).mockReturnValue({ mutate: discard, isPending: false } as never);
    vi.mocked(useAuth).mockReturnValue({ user: { id: 'admin-1' } } as never);
  });

  it('lists withdrawals with their age and last status read from Asaas', () => {
    render(<CustodyResolvePanel />);

    const row = screen.getByRole('row', { name: /Festival Sol Nascente/ });
    expect(within(row).getByText('R$ 3.450,00')).toBeInTheDocument();
    expect(within(row).getByText('ageDays')).toBeInTheDocument();
    expect(within(row).getByText('PROCESSING')).toBeInTheDocument();
  });

  it('opens the resolve drawer from the row', () => {
    render(<CustodyResolvePanel />);

    fireEvent.click(within(screen.getByRole('row', { name: /Festival/ })).getByRole('button', { name: 'resolveAction' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('evidenceLabel')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('reasonLabel')).toBeInTheDocument();
  });

  it('registers the resolution with the chosen outcome, evidence and reason', async () => {
    render(<CustodyResolvePanel />);
    fireEvent.click(within(screen.getByRole('row', { name: /Festival/ })).getByRole('button', { name: 'resolveAction' }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByLabelText('outcomeNotSent'));
    fireEvent.change(within(dialog).getByLabelText('evidenceLabel'), { target: { value: 'TRF_1' } });
    fireEvent.change(within(dialog).getByLabelText('reasonLabel'), { target: { value: 'Não caiu no Asaas' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'registerResolution' }));

    await waitFor(() =>
      expect(register).toHaveBeenCalledWith(
        { payoutId: 'p2', outcome: 'NOT_SENT', evidence: 'TRF_1', reason: 'Não caiu no Asaas' },
        expect.anything(),
      ),
    );
  });

  it('does not register a resolution without evidence and reason', async () => {
    render(<CustodyResolvePanel />);
    fireEvent.click(within(screen.getByRole('row', { name: /Festival/ })).getByRole('button', { name: 'resolveAction' }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'registerResolution' }));

    expect(await within(dialog).findAllByText('requiredField')).toHaveLength(2);
    expect(register).not.toHaveBeenCalled();
  });

  it('shows awaiting second admin in place of the resolve action once the resolution is registered', async () => {
    register.mockImplementation((_variables, options) => {
      queue = [makeItem({ pendingResolution })];
      options.onSuccess();
    });
    render(<CustodyResolvePanel />);
    fireEvent.click(within(screen.getByRole('row', { name: /Festival/ })).getByRole('button', { name: 'resolveAction' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('evidenceLabel'), { target: { value: 'TRF_0192837' } });
    fireEvent.change(within(dialog).getByLabelText('reasonLabel'), { target: { value: 'Status pago' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'registerResolution' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const row = screen.getByRole('row', { name: /Festival/ });
    expect(within(row).getByText('awaitingSecondAdmin')).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: 'resolveAction' })).not.toBeInTheDocument();
  });

  it('confirms a pending resolution from the drawer when another admin registered it', () => {
    queue = [makeItem({ pendingResolution })];
    render(<CustodyResolvePanel />);

    fireEvent.click(within(screen.getByRole('row', { name: /Festival/ })).getByRole('button', { name: 'viewResolution' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('awaitingSecondAdmin')).toBeInTheDocument();
    expect(within(dialog).getByText('TRF_0192837')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'confirmResolution' }));

    expect(confirm).toHaveBeenCalledWith('p2', expect.anything());
  });

  it('discards a pending resolution from the drawer when another admin registered it', () => {
    queue = [makeItem({ pendingResolution })];
    render(<CustodyResolvePanel />);

    fireEvent.click(within(screen.getByRole('row', { name: /Festival/ })).getByRole('button', { name: 'viewResolution' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'discardResolution' }));

    expect(discard).toHaveBeenCalledWith('p2', expect.anything());
  });

  it('disables discarding for the admin who registered the resolution', () => {
    queue = [makeItem({ pendingResolution })];
    vi.mocked(useAuth).mockReturnValue({ user: { id: 'admin-2' } } as never);
    render(<CustodyResolvePanel />);

    fireEvent.click(within(screen.getByRole('row', { name: /Festival/ })).getByRole('button', { name: 'viewResolution' }));

    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'discardResolution' })).toBeDisabled();
  });

  it('disables confirmation for the admin who registered the resolution', () => {
    queue = [makeItem({ pendingResolution })];
    vi.mocked(useAuth).mockReturnValue({ user: { id: 'admin-2' } } as never);
    render(<CustodyResolvePanel />);

    fireEvent.click(within(screen.getByRole('row', { name: /Festival/ })).getByRole('button', { name: 'viewResolution' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'confirmResolution' })).toBeDisabled();
    expect(within(dialog).getByRole('alert')).toHaveTextContent('errorSameAdmin');
  });

  it('shows the same-admin copy when the server rejects the confirmation with SAME_ADMIN', () => {
    queue = [makeItem({ pendingResolution })];
    confirm.mockImplementation((_payoutId, options) => options.onError({ code: 'SAME_ADMIN' }));
    render(<CustodyResolvePanel />);
    fireEvent.click(within(screen.getByRole('row', { name: /Festival/ })).getByRole('button', { name: 'viewResolution' }));

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'confirmResolution' }));

    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('errorSameAdmin');
  });

  it('shows the empty state when no withdrawal awaits confirmation', () => {
    queue = [];
    render(<CustodyResolvePanel />);

    expect(screen.getByText('resolveEmpty')).toBeInTheDocument();
  });
});
