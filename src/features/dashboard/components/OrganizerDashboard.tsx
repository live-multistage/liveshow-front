'use client';

import Link from 'next/link';
import { useMemo, type CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import { PlusIcon } from 'lucide-react';
import { Button, Skeleton } from '@live-show/design-system';
import { useNavigate } from '@/shared/hooks/use-navigate';
import { EventDashboardCard } from '@/features/events';
import { useMyOrganizationsQuery } from '@/features/organizations/queries/get-my-organizations';
import { canManageOrg } from '@/features/organizations/types/organization.types';
import { useDashboardStats } from '../hooks/use-dashboard-stats';
import { useRevenueSummary, formatRevenue } from '../hooks/use-revenue-summary';
import { DashboardCharts } from './DashboardCharts';
import { UpdatedIndicator } from './UpdatedIndicator';
import { MonetizationCard } from './MonetizationCard';
import styles from './RoleDashboard.module.scss';

interface Props {
  revenueShareEnabled?: boolean;
}

export function OrganizerDashboard({ revenueShareEnabled = true }: Props) {
  const t = useTranslations('dashboard.overview');
  const navigate = useNavigate();
  const { totalEvents, liveNow, upcoming, drafts, finished, events, recentEvents, isLoading, dataUpdatedAt, isFetching, refetch } =
    useDashboardStats();
  const revenue = useRevenueSummary();
  const revenueLabel = formatRevenue(revenue.total, revenue.currency);

  // Ad partnerships are requested per-org — same "first org I can manage"
  // pick CouponsDashboard uses, since this overview isn't scoped to one org.
  const { data: allOrgs = [] } = useMyOrganizationsQuery();
  const manageableOrgId = useMemo(
    () => allOrgs.find((o) => canManageOrg(o.role))?.id,
    [allOrgs],
  );

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <div className={styles.titles}>
          <span className={styles.upperSubTitle}>VISÃO GERAL</span>
          <h1 className={styles.heading}>{t('organizer.heading')}</h1>
        </div>
        <div className={styles.headerRight}>
          <UpdatedIndicator updatedAt={dataUpdatedAt} isFetching={isFetching} onRefresh={refetch} />
          <Button size="lg" onClick={() => navigate.push('/dashboard/events/new')}>
            <PlusIcon />
            Novo evento
          </Button>
        </div>
      </div>

      <div className={styles.grid}>
        <div className={styles.card}>
          {isLoading ? <Skeleton className={styles.valueSkeleton} /> : <p className={styles.cardValue}>{totalEvents}</p>}
          <p className={styles.cardLabel}>{t('total')}</p>
          <p className={styles.cardHint}>{t('organizer.totalHint')}</p>
        </div>

        <div className={styles.card}>
          {isLoading ? <Skeleton className={styles.valueSkeleton} /> : (
            <p className={`${styles.cardValue} ${liveNow > 0 ? styles.cardValueLive : ''}`}>{liveNow}</p>
          )}
          <p className={styles.cardLabel}>{t('liveNow')}</p>
          <p className={styles.cardHint}>{t('organizer.liveHint')}</p>
        </div>

        <div className={styles.card}>
          {isLoading ? <Skeleton className={styles.valueSkeleton} /> : <p className={styles.cardValue}>{upcoming}</p>}
          <p className={styles.cardLabel}>{t('upcoming')}</p>
          <p className={styles.cardHint}>{t('organizer.upcomingHint')}</p>
        </div>

        <div className={styles.card}>
          {isLoading ? <Skeleton className={styles.valueSkeleton} /> : <p className={styles.cardValue}>{drafts}</p>}
          <p className={styles.cardLabel}>{t('drafts')}</p>
          <p className={styles.cardHint}>{t('organizer.draftsHint')}</p>
        </div>

        <div className={styles.card}>
          {isLoading ? <Skeleton className={styles.valueSkeleton} /> : <p className={styles.cardValue}>{finished}</p>}
          <p className={styles.cardLabel}>{t('finished')}</p>
          <p className={styles.cardHint}>{t('organizer.finishedHint')}</p>
        </div>

        <div className={styles.card}>
          {revenue.isLoading
            ? <Skeleton className={styles.valueSkeleton} />
            : (
              <p
                className={`${styles.cardValue} ${styles.cardValueFit}`}
                style={{ '--chars': revenueLabel.length } as CSSProperties}
              >
                {revenueLabel}
              </p>
            )}
          <p className={styles.cardLabel}>{t('revenue')}</p>
          <p className={styles.cardHint}>{t('organizer.revenueHint')}</p>
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{t('stats')}</h2>
        </div>
        <DashboardCharts events={events} />
      </div>

      {manageableOrgId && (
        <div className={styles.section}>
          <MonetizationCard organizationId={manageableOrgId} revenueShareEnabled={revenueShareEnabled} />
        </div>
      )}

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{t('recentEvents')}</h2>
          <Link href="/dashboard/events" className={styles.viewAll}>{t('viewAll')}</Link>
        </div>

        {isLoading && (
          <div className={styles.eventsSkeletonList}>
            {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className={styles.eventSkeleton} />)}
          </div>
        )}
        {!isLoading && recentEvents.length === 0 && <p className={styles.eventsEmpty}>{t('emptyEvents')}</p>}
        {!isLoading && recentEvents.length > 0 && (
          <div className={styles.eventsGrid}>
            {recentEvents.map((event) => <EventDashboardCard key={event.id} event={event} />)}
          </div>
        )}
      </div>
    </div>
  );
}
