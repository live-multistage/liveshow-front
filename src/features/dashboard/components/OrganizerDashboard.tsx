'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { PlusIcon } from 'lucide-react';
import { Button, Skeleton } from '@live-show/design-system';
import { useMyEventsQuery } from '@/features/events';
import { useGetEventSalesQuery } from '@/features/analytics/hooks/use-event-sales';
import { useMyOrganizationsQuery } from '@/features/organizations/queries/get-my-organizations';
import { canManageOrg } from '@/features/organizations/types/organization.types';
import { organizeEvents } from '../utils/organizer-events';
import { AdsNotice } from './AdsNotice';
import { FeaturedEvent } from './FeaturedEvent';
import { OtherEvents } from './OtherEvents';
import { SalesPanel } from './SalesPanel';
import styles from './OrganizerDashboard.module.scss';

const NEW_EVENT = '/dashboard/events/new';

interface Props {
  revenueShareEnabled?: boolean;
}

export function OrganizerDashboard({ revenueShareEnabled = true }: Props) {
  const t = useTranslations('dashboard.organizerHome');
  const { data: events, isLoading, isError, refetch } = useMyEventsQuery();
  const { data: eventSales } = useGetEventSalesQuery('month');
  const { data: orgs = [] } = useMyOrganizationsQuery();

  const { featured, others } = useMemo(() => organizeEvents(events ?? []), [events]);
  const sales = eventSales?.events ?? [];
  // Ad partnerships are requested per organization; this page isn't scoped to
  // one, so it takes the first the person manages, like the coupons page.
  const manageableOrgId = orgs.find((o) => canManageOrg(o.role))?.id;
  const canManageFeatured =
    !!featured &&
    featured.collaborationRole !== 'COLLABORATOR' &&
    canManageOrg(orgs.find((o) => o.id === featured.organizationId)?.role);

  function content() {
    if (isLoading) {
      return (
        <div className={styles.loading} aria-busy="true">
          <Skeleton className={styles.skFeatured} />
          <Skeleton className={styles.skList} />
        </div>
      );
    }
    // A failed refresh keeps the events already on screen.
    if (isError && !events) {
      return (
        <div className={styles.message} role="alert">
          <p>{t('loadError')}</p>
          <Button type="button" variant="outline" onClick={() => void refetch()}>{t('retry')}</Button>
        </div>
      );
    }
    return (
      <>
        {featured ? (
          <FeaturedEvent
            key={featured.id}
            event={featured}
            canManage={canManageFeatured}
            orders={sales.filter((s) => s.eventId === featured.id).reduce((sum, s) => sum + s.totalOrders, 0)}
          />
        ) : (
          <section className={styles.empty}>
            <h2>{t(events?.length ? 'empty.nextTitle' : 'empty.firstTitle')}</h2>
            <p>{t('empty.text')}</p>
            <Button asChild size="lg" className={styles.cta}>
              <Link href={NEW_EVENT}><PlusIcon aria-hidden />{t('empty.cta')}</Link>
            </Button>
          </section>
        )}
        <OtherEvents others={others} sales={sales} hasFeatured={!!featured} />
        {!!events?.length && <SalesPanel hasSales={sales.length > 0} />}
        {!!events?.length && manageableOrgId && (
          <AdsNotice organizationId={manageableOrgId} revenueShareEnabled={revenueShareEnabled} />
        )}
      </>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>{t('heading')}</h1>
        {/* Without a featured event the button in the page's body is the one to press. */}
        {featured && (
          <Button asChild variant="outline" size="lg" className={styles.cta}>
            <Link href={NEW_EVENT}><PlusIcon aria-hidden />{t('newEvent')}</Link>
          </Button>
        )}
      </div>
      {content()}
    </div>
  );
}
