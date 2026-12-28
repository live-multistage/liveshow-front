'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { DateNumeral, PosterPhoto } from '@/shared/components/poster';
import { coverGradient, coverUrl, placeLabel } from '@/shared/utils/event-cover';
import { useLocaleCode } from '@/features/events/hooks/use-show-text';
import { dateNumeral, toEventDate, whenLabel } from '@/features/events/utils/event-date';
import { eventHref } from '@/features/events/utils/slug';
import { isVenueOnly } from '../utils/event-action';
import { countdownParts } from '../utils/format';
import type { AccessibleEvent } from '../types/my-list.types';
import styles from './PosterRow.module.scss';

export function UpcomingEventRow({ event }: { event: AccessibleEvent }) {
  const t = useTranslations('myList');
  const tCard = useTranslations('showCard');
  const locale = useLocale();
  const { date, time } = toEventDate(event.startsAt);
  const { day, month } = dateNumeral(date, useLocaleCode());
  const cover = coverUrl(event);
  const place = placeLabel(event);
  const cancelled = event.status === 'CANCELLED';
  const until = countdownParts(event.startsAt, locale);

  return (
    <article className={styles.row}>
      <div className={styles.photo} style={{ background: coverGradient(event.id) }}>
        {cover && <PosterPhoto src={cover} sizes="(max-width: 819px) 100vw, 66vw" />}
      </div>
      <DateNumeral day={day} note={`${month}, ${time}`} className={styles.day} />
      <div>
        <h3 className={styles.title}>
          <Link href={eventHref(event)} className={styles.link}>
            {event.title}
          </Link>
        </h3>
        {place && <p className={styles.place}>{place}</p>}
        {/* Without this line the missing "Assistir" reads as a page defect,
            not as what it is: a ticket that does not cover the broadcast. */}
        {isVenueOnly(event) && <p className={styles.note}>{t('venueOnly')}</p>}
      </div>
      <div className={styles.until}>
        {cancelled ? (
          t('cancelled')
        ) : event.status === 'LIVE' ? (
          tCard('live')
        ) : (
          <>
            {until.lead && <small>{until.lead} </small>}
            {until.value}
          </>
        )}
      </div>
    </article>
  );
}

export function PastEventRow({ event }: { event: AccessibleEvent }) {
  const t = useTranslations('myList');
  const { date, time } = toEventDate(event.startsAt);
  const localeCode = useLocaleCode();
  const cover = coverUrl(event);
  const place = placeLabel(event);

  return (
    <article className={styles.past}>
      <div className={styles.thumb} style={{ background: coverGradient(event.id) }}>
        {cover && <PosterPhoto src={cover} sizes="168px" />}
      </div>
      <div>
        <p className={styles.note}>{whenLabel(date, time, localeCode, true)}</p>
        <h3 className={styles.title}>
          <Link href={eventHref(event)} className={styles.link}>
            {event.title}
          </Link>
        </h3>
        {place && <p className={styles.place}>{place}</p>}
        <p className={styles.note}>
          {event.status === 'CANCELLED' ? t('cancelled') : isVenueOnly(event) ? t('venueOnly') : t('noReplay')}
        </p>
      </div>
    </article>
  );
}
