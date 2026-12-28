'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@live-show/design-system';
import type { LedgerFundingBalance } from '@live-show/api-contracts';
import { formatPrice } from '@/features/events/utils/event-formatters';
import { usePayoutDestination } from '../hooks/use-payout-destination';
import { useOrganizationPayouts } from '../hooks/use-organization-payouts';
import {
  PIX_WITHDRAW_MINIMUM_BRL,
  resolvePixWithdrawBlock,
  type PixWithdrawBlock,
} from '../utils/pix-withdraw-availability';
import { hasPayoutInFlight } from '../utils/payout-history';
import { formatPayoutDateTime } from '../utils/payout-dates';
import { FundingBalanceRow } from './FundingBalanceRow';
import { WithdrawDialog } from './WithdrawDialog';

interface Props {
  orgId: string;
  row: LedgerFundingBalance;
}

interface BlockMessage {
  key: string;
  values?: Record<string, string>;
}

function blockMessage(block: PixWithdrawBlock, row: LedgerFundingBalance, locale: string): BlockMessage {
  switch (block.kind) {
    case 'debt':
      return { key: 'ledgerFundingReasonDebt' };
    case 'inProgress':
      return { key: 'ledgerFundingReasonInProgress' };
    case 'noKey':
      return { key: 'ledgerFundingReasonNoKey' };
    case 'cooldown':
      return { key: 'ledgerFundingReasonCooldown', values: { date: formatPayoutDateTime(block.until, locale) } };
    case 'belowMinimum':
      return {
        key: 'ledgerFundingReasonMinimum',
        values: { amount: formatPrice(PIX_WITHDRAW_MINIMUM_BRL, row.currency) },
      };
  }
}

// Sacar stays disabled until the key is known; a failed key load says so instead of spinning forever.
export function AsaasFundingRow({ orgId, row }: Props) {
  const t = useTranslations('organizations');
  const locale = useLocale();
  const destination = usePayoutDestination(orgId);
  const payouts = useOrganizationPayouts(orgId);
  const [dialogOpen, setDialogOpen] = useState(false);

  const payoutInFlight = hasPayoutInFlight(payouts.data ?? []);
  const block = resolvePixWithdrawBlock(row, destination.data, payoutInFlight);
  const hint = block ? blockMessage(block, row, locale) : null;
  // A failed background refresh keeps the cached key: only a failed first load blocks the reason.
  const keyLoadFailed = destination.isError && destination.data === undefined;
  const disabled = destination.data === undefined || block !== null;
  const verifiedDestination = destination.data;

  return (
    <FundingBalanceRow
      row={row}
      hint={keyLoadFailed ? t('payoutSectionLoadError') : hint ? t(hint.key, hint.values) : null}
      action={
        <>
          <Button variant="outline" size="sm" disabled={disabled} onClick={() => setDialogOpen(true)}>
            {block?.kind === 'inProgress' ? t('ledgerFundingWithdrawInProgress') : t('withdrawButton')}
          </Button>
          {dialogOpen && verifiedDestination && (
            <WithdrawDialog
              orgId={orgId}
              available={row.available}
              destination={verifiedDestination}
              onClose={() => setDialogOpen(false)}
            />
          )}
        </>
      }
    />
  );
}
