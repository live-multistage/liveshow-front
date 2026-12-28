import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import type { AdminPayoutQueueItem } from '@live-show/api-contracts';
import { CustodyApprovalPanel } from './CustodyApprovalPanel';
import { usePayoutQueueQuery } from '../queries/get-payout-queue';
import { useApproveCustodyPayout, useRejectCustodyPayout } from '../mutations/custody-payout.mutations';
import { formatQueueDate } from '../utils/payout-admin';
import { toast } from 'sonner';

// The platform-admin suite runs on a loaded machine; RTL queries alone can pass 5s.
vi.setConfig({ testTimeout: 15_000 });

vi.mock('next-intl', () => ({ useLocale: () => 'pt-BR', useTranslations: () => (key: string) => key }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../queries/get-payout-queue', () => ({ usePayoutQueueQuery: vi.fn() }));
vi.mock('../mutations/custody-payout.mutations', () => ({
  useApproveCustodyPayout: vi.fn(),
  useRejectCustodyPayout: vi.fn(),
}));

const requestedAt = new Date(2026, 11, 12, 14, 30).toISOString();

function makeItem(overrides: Partial<AdminPayoutQueueItem> = {}): AdminPayoutQueueItem {
  return {
    payout: {
      id: 'p1',
      rail: 'ASAAS_PIX',
      funding: 'ASAAS',
      status: 'RESERVED',
      amount: 640,
      currency: 'BRL',
      destinationMasked: '12.***.***/0001-**',
      createdAt: requestedAt,
      updatedAt: requestedAt,
      failureReason: null,
      balanceRestored: false,
    },
    organizationId: 'o1',
    organizationName: 'Rock Fest Produções',
    taxDocumentMasked: '12.345.678/0001-95',
    holderNameFromAsaas: 'ROCK FEST PRODUCOES LTDA',
    lastAsaasStatus: null,
    ageMinutes: 30,
    pendingResolution: null,
    ...overrides,
  };
}

function givenQueue(items: AdminPayoutQueueItem[], state: { isError?: boolean } = {}) {
  vi.mocked(usePayoutQueueQuery).mockReturnValue({
    data: items,
    isLoading: false,
    isError: state.isError ?? false,
  } as never);
}

describe('CustodyApprovalPanel', () => {
  const approve = vi.fn();
  const reject = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    approve.mockReset().mockResolvedValue(undefined);
    vi.mocked(useApproveCustodyPayout).mockReturnValue({ mutateAsync: approve, isPending: false } as never);
    vi.mocked(useRejectCustodyPayout).mockReturnValue({ mutate: reject, isPending: false } as never);
  });

  it('lists each withdrawal awaiting approval with document, Pix key, holder, amount and request time', () => {
    givenQueue([makeItem()]);

    render(<CustodyApprovalPanel />);

    const row = screen.getByRole('row', { name: /Rock Fest Produções/ });
    expect(within(row).getByText('12.345.678/0001-95')).toBeInTheDocument();
    expect(within(row).getByText('12.***.***/0001-**')).toBeInTheDocument();
    expect(within(row).getByText('ROCK FEST PRODUCOES LTDA')).toBeInTheDocument();
    expect(within(row).getByText('R$ 640,00')).toBeInTheDocument();
    expect(within(row).getByText(formatQueueDate(requestedAt, 'pt-BR'))).toBeInTheDocument();
  });

  it('shows a dash when Asaas did not return the holder name', () => {
    givenQueue([makeItem({ holderNameFromAsaas: null })]);

    render(<CustodyApprovalPanel />);

    expect(within(screen.getByRole('row', { name: /Rock Fest/ })).getByText('—')).toBeInTheDocument();
  });

  it('approves the withdrawal by its payout id', () => {
    givenQueue([makeItem()]);

    render(<CustodyApprovalPanel />);
    fireEvent.click(within(screen.getByRole('row', { name: /Rock Fest/ })).getByRole('button', { name: 'approveAction' }));

    expect(approve).toHaveBeenCalledWith('p1');
  });

  it('keeps two rows in flight busy independently and settles each one on its own', async () => {
    const settle: Array<{ resolve: () => void; reject: (error: unknown) => void }> = [];
    approve.mockImplementation(
      () =>
        new Promise<undefined>((resolve, reject) =>
          settle.push({ resolve: () => resolve(undefined), reject }),
        ),
    );
    const other = makeItem({ organizationName: 'Clube Vila Norte', payout: { ...makeItem().payout, id: 'p2' } });
    givenQueue([makeItem(), other]);

    render(<CustodyApprovalPanel />);
    const rowA = screen.getByRole('row', { name: /Rock Fest/ });
    const rowB = screen.getByRole('row', { name: /Clube Vila Norte/ });
    fireEvent.click(within(rowA).getByRole('button', { name: 'approveAction' }));
    fireEvent.click(within(rowB).getByRole('button', { name: 'approveAction' }));

    expect(within(rowA).getByRole('button', { name: 'approvingAction' })).toBeDisabled();
    expect(within(rowB).getByRole('button', { name: 'approvingAction' })).toBeDisabled();

    settle[0].resolve();

    await waitFor(() =>
      expect(within(rowA).getByRole('button', { name: 'approveAction' })).toBeEnabled(),
    );
    expect(within(rowB).getByRole('button', { name: 'approvingAction' })).toBeDisabled();
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it('disables Rejeitar on a row while its approval is in flight', () => {
    approve.mockReturnValue(new Promise(() => {}));
    givenQueue([makeItem()]);

    render(<CustodyApprovalPanel />);
    const row = screen.getByRole('row', { name: /Rock Fest/ });
    fireEvent.click(within(row).getByRole('button', { name: 'approveAction' }));

    expect(within(row).getByRole('button', { name: 'approvingAction' })).toBeDisabled();
    expect(within(row).getByRole('button', { name: 'rejectAction' })).toBeDisabled();
  });

  it('returns the row to its approve action and shows the error when the approval fails', async () => {
    approve.mockRejectedValue({ code: 'SAME_ADMIN' });
    givenQueue([makeItem()]);

    render(<CustodyApprovalPanel />);
    fireEvent.click(within(screen.getByRole('row', { name: /Rock Fest/ })).getByRole('button', { name: 'approveAction' }));

    await waitFor(() =>
      expect(within(screen.getByRole('row', { name: /Rock Fest/ })).getByRole('button', { name: 'approveAction' })).toBeEnabled(),
    );
    expect(toast.error).toHaveBeenCalledWith('errorSameAdmin');
  });

  it('requires a reason before rejecting, then rejects with the trimmed reason', async () => {
    givenQueue([makeItem()]);

    render(<CustodyApprovalPanel />);
    fireEvent.click(within(screen.getByRole('row', { name: /Rock Fest/ })).getByRole('button', { name: 'rejectAction' }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'rejectConfirm' }));

    expect(await within(dialog).findByText('reasonRequired')).toBeInTheDocument();
    expect(reject).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText('rejectReasonLabel'), {
      target: { value: '  Titular não confere  ' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'rejectConfirm' }));

    await waitFor(() =>
      expect(reject).toHaveBeenCalledWith({ payoutId: 'p1', reason: 'Titular não confere' }, expect.anything()),
    );
  });

  it('shows the empty state when no withdrawal awaits approval', () => {
    givenQueue([]);

    render(<CustodyApprovalPanel />);

    expect(screen.getByText('approveEmpty')).toBeInTheDocument();
  });

  it('shows a load error instead of the empty state when the queue fails', () => {
    givenQueue([], { isError: true });

    render(<CustodyApprovalPanel />);

    expect(screen.getByText('loadError')).toBeInTheDocument();
    expect(screen.queryByText('approveEmpty')).not.toBeInTheDocument();
  });
});
