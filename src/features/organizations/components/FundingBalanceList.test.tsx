import { describe, it, expect, vi } from 'vitest';
vi.mock('next-intl', () => ({ useLocale: () => 'pt-BR', useTranslations: () => (key: string) => key }));
vi.mock('./AsaasFundingRow', () => ({ AsaasFundingRow: () => null }));

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { LedgerFundingBalance } from '@live-show/api-contracts';
import { FundingBalanceList } from './FundingBalanceList';

function stripeRow(overrides: Partial<LedgerFundingBalance>): LedgerFundingBalance {
  return {
    currency: 'BRL',
    funding: 'STRIPE',
    balance: 100,
    available: 100,
    pending: 0,
    nextReleaseAt: null,
    reserved: 0,
    inDebt: false,
    payoutInProgress: false,
    ...overrides,
  };
}

function renderList(rows: LedgerFundingBalance[], onWithdrawStripe = vi.fn()) {
  render(
    <FundingBalanceList
      orgId="org-1"
      rows={rows}
      stripeReady
      withdrawingCurrency={null}
      isWithdrawing={false}
      onWithdrawStripe={onWithdrawStripe}
    />,
  );
  return onWithdrawStripe;
}

describe('FundingBalanceList Stripe rows', () => {
  it('renders one Stripe row per currency, not just the first', () => {
    renderList([stripeRow({ currency: 'BRL' }), stripeRow({ currency: 'USD', balance: 40, available: 40 })]);

    expect(screen.getAllByText('ledgerFundingStripeName')).toHaveLength(2);
  });

  it('withdraws the currency of the row whose button was clicked', async () => {
    const onWithdrawStripe = renderList([
      stripeRow({ currency: 'BRL' }),
      stripeRow({ currency: 'USD', balance: 40, available: 40 }),
    ]);
    const usdRow = screen.getAllByText('ledgerFundingStripeName')[1].closest('div')!.parentElement!;

    await userEvent.click(within(usdRow).getByRole('button', { name: 'withdrawButton' }));

    expect(onWithdrawStripe).toHaveBeenCalledWith('USD');
  });

  it('marks the withdraw button of the pending row busy and disabled', () => {
    render(
      <FundingBalanceList
        orgId="org-1"
        rows={[stripeRow({ currency: 'BRL' })]}
        stripeReady
        withdrawingCurrency="BRL"
        isWithdrawing
        onWithdrawStripe={vi.fn()}
      />,
    );

    const pending = screen.getByRole('button', { name: 'withdrawing' });
    expect(pending).toHaveAttribute('aria-busy', 'true');
    expect(pending).toBeDisabled();
  });
});
