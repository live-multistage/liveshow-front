'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@live-show/design-system';
import { usePayoutQueueQuery } from '../queries/get-payout-queue';
import { moneyExact } from '../utils/format';
import { formatQueueDate, payoutAgeParts } from '../utils/payout-admin';
import { CustodyResolveDrawer } from './CustodyResolveDrawer';
import styles from './PlatformTable.module.scss';

// "Resolver" tab: withdrawals whose Pix transfer outcome an admin has to record.
export function CustodyResolvePanel() {
  const t = useTranslations('platformPayouts');
  const locale = useLocale();
  const { data, isLoading, isError } = usePayoutQueueQuery('resolve');
  const [drawerPayoutId, setDrawerPayoutId] = useState<string | null>(null);

  if (isLoading) return <p className={styles.empty}>{t('loading')}</p>;
  if (isError) return <p className={styles.empty}>{t('loadError')}</p>;
  if (!data?.length) return <p className={styles.empty}>{t('resolveEmpty')}</p>;

  const drawerItem = data.find((item) => item.payout.id === drawerPayoutId) ?? null;

  return (
    <>
      <div className={styles.card}>
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.headRow}>
                <th>{t('colOrganization')}</th>
                <th>{t('colAmount')}</th>
                <th>{t('colRequestedAt')}</th>
                <th>{t('colAge')}</th>
                <th>{t('colLastStatus')}</th>
                <th className={styles.right}>{t('colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((item) => {
                const age = payoutAgeParts(item.ageMinutes);
                return (
                  <tr key={item.payout.id} className={styles.bodyRow}>
                    <td className={styles.primary}>{item.organizationName}</td>
                    <td className={styles.mono}>{moneyExact(item.payout.amount)}</td>
                    <td className={styles.mono}>{formatQueueDate(item.payout.createdAt, locale)}</td>
                    <td className={styles.mono}>{t(age.key, { count: age.count })}</td>
                    <td>
                      <span className={styles.badge}>{item.lastAsaasStatus ?? '—'}</span>
                    </td>
                    <td>
                      {item.pendingResolution ? (
                        <div className={styles.actions}>
                          <span className={styles.badgeAmber}>{t('awaitingSecondAdmin')}</span>
                          <Button variant="outline" size="sm" onClick={() => setDrawerPayoutId(item.payout.id)}>
                            {t('viewResolution')}
                          </Button>
                        </div>
                      ) : (
                        <div className={styles.actions}>
                          <Button size="sm" onClick={() => setDrawerPayoutId(item.payout.id)}>
                            {t('resolveAction')}
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {drawerItem && <CustodyResolveDrawer item={drawerItem} onClose={() => setDrawerPayoutId(null)} />}
    </>
  );
}
