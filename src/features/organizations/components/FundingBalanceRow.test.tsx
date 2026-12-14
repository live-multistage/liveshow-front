import { describe, it, expect, vi } from 'vitest';
vi.mock('next-intl', () => ({
  useLocale: () => 'pt-BR',
  useTranslations: () => (key: string, values?: Record<string, string | number>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

import { render, screen } from '@testing-library/react';
import type { LedgerFundingBalance } from '@live-show/api-contracts';
import { FundingBalanceRow } from './FundingBalanceRow';

const ROW: LedgerFundingBalance = {
  currency: 'BRL',
  funding: 'ASAAS',
  balance: 1200,
  available: 1100,
  pending: 0,
  nextReleaseAt: null,
  reserved: 0,
  inDebt: false,
  payoutInProgress: false,
};

describe('FundingBalanceRow reserved amount', () => {
  it('shows the amount held in the rotating reserve of a new organization', () => {
    render(<FundingBalanceRow row={{ ...ROW, reserved: 96.8 }} action={null} />);

    expect(screen.getByText(/ledgerFundingReserved.*96,80/)).toBeInTheDocument();
  });

  it('shows no held line when nothing is reserved', () => {
    render(<FundingBalanceRow row={ROW} action={null} />);

    expect(screen.queryByText(/ledgerFundingReserved/)).not.toBeInTheDocument();
  });
});
