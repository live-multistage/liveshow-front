'use client';

import { useLocale, useTranslations } from 'next-intl';
import { History } from 'lucide-react';
import type { PayoutView } from '@live-show/api-contracts';
import { formatPrice } from '@/features/events/utils/event-formatters';
import { useOrganizationPayouts } from '../hooks/use-organization-payouts';
import { formatPayoutDateTime } from '../utils/payout-dates';
import { payoutStatusDisplay, visibleHistoryPayouts } from '../utils/payout-history';
import { PAYOUT_UNEXPECTED_ERROR_KEY } from '../utils/payout-error-keys';
import { PayoutAlert, PayoutCardFrame, PayoutStatusPill } from './PayoutCardFrame';
import cardStyles from './PayoutCard.module.scss';
import styles from './PayoutHistoryList.module.scss';

interface Props {
  orgId: string;
}

// Polling lives in useOrganizationPayouts: it refetches while a payout is in flight and stops at a terminal status.
export function PayoutHistoryList({ orgId }: Props) {
  const t = useTranslations('organizations');
  const { data, isLoading, isError } = useOrganizationPayouts(orgId);
  const rows = visibleHistoryPayouts(data ?? []);

  return (
    <PayoutCardFrame icon={<History size={18} aria-hidden />} title={t('payoutHistoryTitle')}>
      <HistoryBody isLoading={isLoading} isError={isError} rows={rows} />
    </PayoutCardFrame>
  );
}

interface BodyProps {
  isLoading: boolean;
  isError: boolean;
  rows: PayoutView[];
}

function HistoryBody({ isLoading, isError, rows }: BodyProps) {
  const t = useTranslations('organizations');

  if (isLoading) return <div className={cardStyles.skeleton} aria-busy="true" />;
  if (isError) return <PayoutAlert>{t(PAYOUT_UNEXPECTED_ERROR_KEY)}</PayoutAlert>;
  if (rows.length === 0) return <p className={cardStyles.empty}>{t('payoutHistoryEmpty')}</p>;

  return (
    <ul className={styles.list}>
      {rows.map((payout) => (
        <HistoryRow key={payout.id} payout={payout} />
      ))}
    </ul>
  );
}

function HistoryRow({ payout }: { payout: PayoutView }) {
  const t = useTranslations('organizations');
  const locale = useLocale();
  const display = payoutStatusDisplay(payout.status);
  if (!display) return null;

  const notes: string[] = [];
  if (payout.failureReason) notes.push(payout.failureReason);
  if (payout.balanceRestored) notes.push(t('payoutHistoryReturned'));

  return (
    <li className={styles.row}>
      <div className={styles.main}>
        <strong className={styles.date}>{formatPayoutDateTime(payout.createdAt, locale)}</strong>
        {payout.destinationMasked && (
          <small className={styles.muted}>
            {t('payoutHistoryDestination', { maskedKey: payout.destinationMasked })}
          </small>
        )}
      </div>
      <div className={styles.amount}>
        <strong>{formatPrice(payout.amount, payout.currency)}</strong>
        {notes.map((note) => (
          <small key={note} className={styles.muted}>
            {note}
          </small>
        ))}
      </div>
      <PayoutStatusPill tone={display.tone} label={t(display.labelKey)} />
    </li>
  );
}
