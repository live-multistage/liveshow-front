'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@live-show/design-system';
import type { LedgerFundingBalance } from '@live-show/api-contracts';
import { AsaasFundingRow } from './AsaasFundingRow';
import { FundingBalanceRow } from './FundingBalanceRow';

const LEDGER_CURRENCY = 'BRL';

interface Props {
  orgId: string;
  rows: LedgerFundingBalance[];
  stripeReady: boolean;
  withdrawingCurrency: string | null;
  isWithdrawing: boolean;
  onWithdrawStripe: (currency: string) => void;
}

function hasStripeValue(row: LedgerFundingBalance): boolean {
  return row.balance !== 0 || row.available > 0 || row.pending > 0;
}

function zeroStripeRow(): LedgerFundingBalance {
  return {
    currency: LEDGER_CURRENCY,
    funding: 'STRIPE',
    balance: 0,
    available: 0,
    pending: 0,
    nextReleaseAt: null,
    reserved: 0,
    inDebt: false,
    payoutInProgress: false,
  };
}

// The Stripe rows stay hidden until they have money or the account is connected; one row per currency.
function visibleStripeRows(rows: LedgerFundingBalance[], stripeReady: boolean): LedgerFundingBalance[] {
  const stripeRows = rows.filter((row) => row.funding === 'STRIPE');
  if (stripeRows.length === 0) return stripeReady ? [zeroStripeRow()] : [];
  return stripeRows.filter((row) => stripeReady || hasStripeValue(row));
}

export function FundingBalanceList({
  orgId,
  rows,
  stripeReady,
  withdrawingCurrency,
  isWithdrawing,
  onWithdrawStripe,
}: Props) {
  const t = useTranslations('organizations');
  const asaasRow = rows.find((row) => row.funding === 'ASAAS');
  const stripeRows = visibleStripeRows(rows, stripeReady);

  return (
    <>
      {asaasRow && <AsaasFundingRow orgId={orgId} row={asaasRow} />}
      {stripeRows.map((stripeRow) => (
        <FundingBalanceRow
          key={stripeRow.currency}
          row={stripeRow}
          action={
            stripeRow.available > 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onWithdrawStripe(stripeRow.currency)}
                loading={withdrawingCurrency === stripeRow.currency}
                disabled={isWithdrawing}
              >
                {withdrawingCurrency === stripeRow.currency ? t('withdrawing') : t('withdrawButton')}
              </Button>
            ) : null
          }
        />
      ))}
    </>
  );
}
