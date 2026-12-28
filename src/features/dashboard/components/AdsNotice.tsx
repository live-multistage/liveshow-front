'use client';

import { useTranslations } from 'next-intl';
import { useAdPartnershipQuery } from '@/features/ad-partner/queries/use-ad-partnership';
import { MonetizationCard } from './MonetizationCard';
import styles from './AdsNotice.module.scss';

interface Props {
  organizationId: string;
  revenueShareEnabled?: boolean;
}

/**
 * Until the organization can apply, the ad partnership is one line. From there
 * on there is something to do or to follow (apply, review, earnings): full card.
 */
export function AdsNotice({ organizationId, revenueShareEnabled = true }: Props) {
  const t = useTranslations('dashboard.organizerHome.ads');
  const { data } = useAdPartnershipQuery(organizationId);
  if (!data) return null;

  const card = <MonetizationCard organizationId={organizationId} revenueShareEnabled={revenueShareEnabled} />;
  const buyers = Math.max(0, data.thresholds.minPayingBuyers - data.payingBuyers);
  const views = Math.max(0, data.thresholds.minLiveViews - data.liveViews);
  if (data.status !== 'NOT_ELIGIBLE' || (buyers === 0 && views === 0)) return card;
  // The program is closed: nothing to work towards yet.
  if (!revenueShareEnabled) return null;

  return (
    <section className={styles.notice}>
      <h2>{t('title')}</h2>
      <p>{t('missing', { buyers, views, both: String(buyers > 0 && views > 0), days: data.windowDays })}</p>
      <details>
        <summary>{t('details')}</summary>
        {card}
      </details>
    </section>
  );
}
