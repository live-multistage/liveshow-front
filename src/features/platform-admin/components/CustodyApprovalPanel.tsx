'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@live-show/design-system';
import type { AdminPayoutQueueItem } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';
import { usePayoutQueueQuery } from '../queries/get-payout-queue';
import { useApproveCustodyPayout } from '../mutations/custody-payout.mutations';
import { moneyExact } from '../utils/format';
import { adminPayoutErrorKey, formatQueueDate } from '../utils/payout-admin';
import { RejectPayoutDialog } from './RejectPayoutDialog';
import styles from './PlatformTable.module.scss';

// "Aprovar" tab: first-time Pix withdrawals waiting for an admin decision.
export function CustodyApprovalPanel() {
  const t = useTranslations('platformPayouts');
  const locale = useLocale();
  const { data, isLoading, isError } = usePayoutQueueQuery('approval');
  const approve = useApproveCustodyPayout();
  const [rejectTarget, setRejectTarget] = useState<AdminPayoutQueueItem | null>(null);
  // Per-row in-flight set: one shared mutation cannot track several approvals, so each row tracks its own.
  const [approvingIds, setApprovingIds] = useState<ReadonlySet<string>>(() => new Set());

  if (isLoading) return <p className={styles.empty}>{t('loading')}</p>;
  if (isError) return <p className={styles.empty}>{t('loadError')}</p>;
  if (!data?.length) return <p className={styles.empty}>{t('approveEmpty')}</p>;

  const handleApprove = (item: AdminPayoutQueueItem) => {
    const payoutId = item.payout.id;
    setApprovingIds((ids) => new Set(ids).add(payoutId));
    void approve
      .mutateAsync(payoutId)
      .then(
        () => toast.success(t('approveSuccess')),
        (error: AppError) => toast.error(t(adminPayoutErrorKey(error))),
      )
      .finally(() =>
        setApprovingIds((ids) => {
          const next = new Set(ids);
          next.delete(payoutId);
          return next;
        }),
      );
  };

  return (
    <>
      <div className={styles.card}>
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.headRow}>
                <th>{t('colOrganization')}</th>
                <th>{t('colDocument')}</th>
                <th>{t('colPixKey')}</th>
                <th>{t('colHolder')}</th>
                <th>{t('colAmount')}</th>
                <th>{t('colRequestedAt')}</th>
                <th className={styles.right}>{t('colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((item) => (
                <tr key={item.payout.id} className={styles.bodyRow}>
                  <td className={styles.primary}>{item.organizationName}</td>
                  <td className={styles.mono}>{item.taxDocumentMasked ?? '—'}</td>
                  <td className={styles.mono}>{item.payout.destinationMasked ?? '—'}</td>
                  <td className={styles.mono}>{item.holderNameFromAsaas ?? '—'}</td>
                  <td className={styles.mono}>{moneyExact(item.payout.amount)}</td>
                  <td className={styles.mono}>{formatQueueDate(item.payout.createdAt, locale)}</td>
                  <td>
                    <div className={styles.actions}>
                      <Button
                        size="sm"
                        disabled={approvingIds.has(item.payout.id)}
                        aria-busy={approvingIds.has(item.payout.id) || undefined}
                        onClick={() => handleApprove(item)}
                      >
                        {approvingIds.has(item.payout.id) ? t('approvingAction') : t('approveAction')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={approvingIds.has(item.payout.id)}
                        onClick={() => setRejectTarget(item)}
                      >
                        {t('rejectAction')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <RejectPayoutDialog target={rejectTarget} onClose={() => setRejectTarget(null)} />
    </>
  );
}
