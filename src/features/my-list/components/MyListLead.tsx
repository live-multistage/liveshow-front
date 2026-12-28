'use client';

import { useTranslations } from 'next-intl';
import { Countdown, PosterCta, PosterLead } from '@/shared/components/poster';
import { coverGradient, coverUrl, placeLabel } from '@/shared/utils/event-cover';
import { toEventDate } from '@/features/events/utils/event-date';
import { eventHref } from '@/features/events/utils/slug';
import { watchPath } from '@/features/streaming/utils/watch-route';
import type { AccessibleEvent } from '../types/my-list.types';
import type { LeadKind } from '../utils/pick-lead';
import styles from './MyListPageContent.module.scss';

/** The event that matters now: on air, about to come, or the last one to watch again. */
export function MyListLead({ event, kind }: { event: AccessibleEvent; kind: LeadKind }) {
  const t = useTranslations('myList');
  const tCard = useTranslations('showCard');
  const place = placeLabel(event);
  const started = t('startedAt', { time: toEventDate(event.startsAt).time });

  return (
    <PosterLead
      title={event.title}
      image={coverUrl(event)}
      fallback={coverGradient(event.id)}
      live={kind === 'live' ? tCard('live') : undefined}
    >
      {kind === 'upcoming' && <Countdown startsAt={event.startsAt} className={styles.countdown} />}
      <p>{kind === 'live' ? [started, place].filter(Boolean).join('. ') : place}</p>
      {kind === 'upcoming' ? (
        <PosterCta href={eventHref(event)} outline>
          {t('details')}
        </PosterCta>
      ) : (
        <PosterCta href={watchPath(event.id)}>{kind === 'live' ? t('watchLive') : t('watchReplay')}</PosterCta>
      )}
    </PosterLead>
  );
}
