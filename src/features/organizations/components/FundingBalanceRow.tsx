'use client';

import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Badge } from '@live-show/design-system';
import type { LedgerFundingBalance } from '@live-show/api-contracts';
import { formatPrice } from '@/features/events/utils/event-formatters';
import { formatPayoutDate } from '../utils/payout-dates';
import styles from './FundingBalanceRow.module.scss';

interface Props {
  row: LedgerFundingBalance;
  action: ReactNode;
  hint?: string | null;
}

export function FundingBalanceRow({ row, action, hint = null }: Props) {
  const t = useTranslations('organizations');
  const locale = useLocale();
  const isAsaas = row.funding === 'ASAAS';
  const shownAmount = row.inDebt ? row.balance : row.available;

  return (
    <div className={styles.row}>
      <div className={styles.origin}>
        <strong className={styles.name}>
          {t(isAsaas ? 'ledgerFundingAsaasName' : 'ledgerFundingStripeName')}
        </strong>
        <small className={styles.subtitle}>
          {t(isAsaas ? 'ledgerFundingAsaasSubtitle' : 'ledgerFundingStripeSubtitle')}
        </small>
        {row.inDebt && (
          <Badge variant="outline" className={styles.debtPill}>
            {t('ledgerFundingDebtPill')}
          </Badge>
        )}
      </div>

      <div className={styles.values}>
        <span className={styles.label}>{t('ledgerFundingAvailableLabel')}</span>
        <strong className={styles.amount} data-negative={row.inDebt || undefined}>
          {formatPrice(shownAmount, row.currency)}
        </strong>
        {row.pending > 0 && (
          <span className={styles.detail}>
            {row.nextReleaseAt
              ? t('ledgerFundingPending', {
                  amount: formatPrice(row.pending, row.currency),
                  date: formatPayoutDate(row.nextReleaseAt, locale),
                })
              : t('ledgerFundingPendingNoDate', { amount: formatPrice(row.pending, row.currency) })}
          </span>
        )}
        {row.reserved > 0 && (
          <span className={styles.detail}>
            {t('ledgerFundingReserved', { amount: formatPrice(row.reserved, row.currency) })}
          </span>
        )}
        {row.inDebt && <span className={styles.debtNotice}>{t('ledgerFundingDebtNotice')}</span>}
      </div>

      <div className={styles.action}>
        {action}
        {hint && <small className={styles.hint}>{hint}</small>}
      </div>
    </div>
  );
}
