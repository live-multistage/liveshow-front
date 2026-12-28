'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@live-show/design-system';
import type { EventResponse } from '@/features/events';
import type { EventSalesRow } from '@/features/analytics/types/sales.types';
import { formatRevenue } from '../hooks/use-revenue-summary';
import type { EventGroup, OrganizerEvents } from '../utils/organizer-events';
import { eventWhen } from '../utils/event-when';
import home from './OrganizerDashboard.module.scss';
import styles from './OtherEvents.module.scss';

const GROUPS: EventGroup[] = ['next', 'draft', 'past'];
const MAX_ROWS = 5;

function EventRow({ event, group, sales }: { event: EventResponse; group: EventGroup; sales: EventSalesRow[] }) {
  const t = useTranslations('dashboard.organizerHome');
  const tCard = useTranslations('eventCard');
  const { shortDate, time } = eventWhen(event.startsAt, useLocale());
  const cover = event.thumbnailUrl ?? event.bannerUrl;
  const place = [event.venue, event.city].filter(Boolean).join(', ');
  const orders = sales.reduce((sum, s) => sum + s.totalOrders, 0);
  // The sales window is 12 months: an older event with no row may have sold before it.
  const note =
    group === 'draft' ? t('others.unpublished')
    : event.status === 'CANCELLED' || event.status === 'LIVE' ? tCard(`status.${event.status}`)
    : group === 'next' && orders === 0 ? t('others.noSales')
    : null;

  return (
    <li className={styles.row}>
      <span className={styles.thumb}>{cover && <Image src={cover} alt="" fill sizes="84px" className={styles.image} />}</span>
      <div className={styles.name}>
        <h3><Link href={`/dashboard/events/${event.id}`}>{event.title}</Link></h3>
        {place && <p>{place}</p>}
      </div>
      <p className={styles.when}>{shortDate}, {time}</p>
      <p className={styles.sales}>
        {orders > 0 && (
          <>
            <b>{sales.map((s) => formatRevenue(s.totalRevenue, s.currency)).join(' + ')}</b>{' '}
            <span>{t('sales.count', { count: orders })}</span>
          </>
        )}{' '}
        {note && <span>{note}</span>}
      </p>
    </li>
  );
}

interface Props {
  others: OrganizerEvents['others'];
  sales: EventSalesRow[];
  hasFeatured: boolean;
}

/** Every event but the featured one, by situation. A group with no event has no button. */
export function OtherEvents({ others, sales, hasFeatured }: Props) {
  const t = useTranslations('dashboard.organizerHome');
  const [picked, setPicked] = useState<EventGroup | null>(null);
  const groups = GROUPS.filter((g) => others[g].length > 0);
  // The picked group may empty out after a refresh.
  const group = picked && groups.includes(picked) ? picked : groups[0];
  if (!group) return null;
  const hasLive = others.next.some((e) => e.status === 'LIVE');

  return (
    <section>
      <div className={home.sectionHeader}>
        <h2 className={home.sectionTitle}>{t(hasFeatured ? 'others.title' : 'others.titleAll')}</h2>
        <Link href="/dashboard/events" className={home.link}>{t('others.all')}</Link>
      </div>
      <div className={home.filters} role="group" aria-label={t('others.filter')}>
        {groups.map((g) => (
          <Button
            key={g}
            type="button"
            variant={g === group ? 'secondary' : 'ghost'}
            className={home.filter}
            aria-pressed={g === group}
            onClick={() => setPicked(g)}
          >
            {t(`others.${g === 'next' && hasLive ? 'nextLive' : g}`)} {others[g].length}
          </Button>
        ))}
      </div>
      <ul className={styles.rows}>
        {others[group].slice(0, MAX_ROWS).map((event) => (
          <EventRow key={event.id} event={event} group={group} sales={sales.filter((s) => s.eventId === event.id)} />
        ))}
      </ul>
    </section>
  );
}
