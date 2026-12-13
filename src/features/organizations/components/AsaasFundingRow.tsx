'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@live-show/design-system';
import type { LedgerFundingBalance } from '@live-show/api-contracts';
import { formatPrice } from '@/features/events/utils/event-formatters';
import { usePayoutDestination } from '../hooks/use-payout-destination';
import {
  PIX_WITHDRAW_MINIMUM_BRL,
  resolvePixWithdrawBlock,
  type PixWithdrawBlock,
} from '../utils/pix-withdraw-availability';
import { formatPayoutDateTime } from '../utils/payout-dates';
import { FundingBalanceRow } from './FundingBalanceRow';

interface Props {
  orgId: string;
  row: LedgerFundingBalance;
}

interface BlockMessage {
  key: string;
  values?: Record<string, string>;
}

function blockMessage(block: PixWithdrawBlock, row: LedgerFundingBalance): BlockMessage {
  switch (block.kind) {
    case 'debt':
      return { key: 'ledgerFundingReasonDebt' };
    case 'inProgress':
      return { key: 'ledgerFundingReasonInProgress' };
    case 'noKey':
      return { key: 'ledgerFundingReasonNoKey' };
    case 'cooldown':
      return { key: 'ledgerFundingReasonCooldown', values: { date: formatPayoutDateTime(block.until) } };
    case 'belowMinimum':
      return {
        key: 'ledgerFundingReasonMinimum',
        values: { amount: formatPrice(PIX_WITHDRAW_MINIMUM_BRL, row.currency) },
      };
  }
}

// The Pix withdraw is not wired yet: the button stays disabled and shows why.
export function AsaasFundingRow({ orgId, row }: Props) {
  const t = useTranslations('organizations');
  const destination = usePayoutDestination(orgId);
  const block = resolvePixWithdrawBlock(row, destination.data);
  const hint = block ? blockMessage(block, row) : null;

  return (
    <FundingBalanceRow
      row={row}
      hint={hint ? t(hint.key, hint.values) : null}
      action={
        <Button variant="outline" size="sm" disabled>
          {row.payoutInProgress ? t('ledgerFundingWithdrawInProgress') : t('withdrawButton')}
        </Button>
      }
    />
  );
}
