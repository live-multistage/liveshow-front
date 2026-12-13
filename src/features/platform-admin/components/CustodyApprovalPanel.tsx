'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@live-show/design-system';
import type { AdminPayoutQueueItem } from '@live-show/api-contracts';
import { usePayoutQueueQuery } from '../queries/get-payout-queue';
import { useApproveCustodyPayout } from '../mutations/custody-payout.mutations';
import { moneyExact } from '../utils/format';
import { adminPayoutErrorKey, formatQueueDate } from '../utils/payout-admin';
import { RejectPayoutDialog } from './RejectPayoutDialog';
import styles from './PlatformTable.module.scss';

// "Aprovar" tab: first-time Pix withdrawals waiting for an admin decision.
export function CustodyApprovalPanel() {
  const t = useTranslations('platformPayouts');
  const { data, isLoading, isError } = usePayoutQueueQuery('approval');
  const approve = useApproveCustodyPayout();
  const [rejectTarget, setRejectTarget] = useState<AdminPayoutQueueItem | null>(null);
  // Only the row being approved shows loading; the mutation variable is the payout id.
  const approvingId = approve.isPending ? approve.variables : undefined;

  if (isLoading) return <p className={styles.empty}>{t('loading')}</p>;
  if (isError) return <p className={styles.empty}>{t('loadError')}</p>;
  if (!data?.length) return <p className={styles.empty}>{t('approveEmpty')}</p>;

  const handleApprove = (item: AdminPayoutQueueItem) => {
    approve.mutate(item.payout.id, {
      onSuccess: () => toast.success(t('approveSuccess')),
      onError: (error) => toast.error(t(adminPayoutErrorKey(error))),
    });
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
                  <td className={styles.mono}>{formatQueueDate(item.payout.createdAt)}</td>
                  <td>
                    <div className={styles.actions}>
                      <Button
                        size="sm"
                        disabled={approvingId === item.payout.id}
                        aria-busy={approvingId === item.payout.id || undefined}
                        onClick={() => handleApprove(item)}
                      >
                        {approvingId === item.payout.id ? t('approvingAction') : t('approveAction')}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setRejectTarget(item)}>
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
