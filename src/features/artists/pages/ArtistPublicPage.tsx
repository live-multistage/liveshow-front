'use client';

import type { CSSProperties } from 'react';
import { useTranslations } from 'next-intl';
import { Flame } from 'lucide-react';
import clsx from 'clsx';
import { Skeleton } from '@live-show/design-system';
import {
  Countdown,
  DateNumeral,
  LiveBadge,
  PosterCta,
  PosterHeading,
  PosterNote,
  PosterPage,
} from '@/shared/components/poster';
import { EventMosaic } from '@/features/events/components/public/EventMosaic';
import { useLocaleCode, useTicketLabel } from '@/features/events/hooks/use-show-text';
import type { EventResponse } from '@/features/events/types/event.types';
import { eventToShow } from '@/features/events/utils/event-adapter';
import { dateNumeral } from '@/features/events/utils/event-date';
import { eventHref } from '@/features/events/utils/slug';
import { FollowButton } from '@/features/follows';
import { watchPath } from '@/features/streaming/utils/watch-route';
import { useArtist, useArtistEvents } from '../hooks/use-artists';
import { useTrackArtistView } from '../hooks/use-track-artist-view';
import { splitArtistEvents } from '../utils/split-artist-events';
import styles from './ArtistPublicPage.module.scss';

interface Props {
  slugOrId: string;
}

const SOCIAL_LABEL_KEYS: Record<string, string> = {
  instagram: 'socials.instagram',
  youtube: 'socials.youtube',
  x: 'socials.x',
  twitter: 'socials.x',
  tiktok: 'socials.tiktok',
  site: 'socials.site',
  website: 'socials.site',
};

const POSTER_BIO_LENGTH = 120;

export function ArtistPublicPage({ slugOrId }: Props) {
  const t = useTranslations('artists');
  const tCatalog = useTranslations('catalog');

  const { data: artist, isLoading: artistLoading, isError } = useArtist(slugOrId);
  const { data: eventsPage, isLoading: eventsLoading } = useArtistEvents(slugOrId);

  useTrackArtistView(artist?.id);

  if (artistLoading || eventsLoading) {
    return (
      <PosterPage>
        <Skeleton className={styles.skeletonHero} />
        <Skeleton className={styles.skeletonNext} />
      </PosterPage>
    );
  }

  if (isError || !artist) {
    return (
      <PosterPage>
        <div className={styles.notFound}>
          <h1>{t('notFound.title')}</h1>
          <p>{t('notFound.description')}</p>
          <PosterCta href="/artists">{t('seeAll')}</PosterCta>
        </div>
      </PosterPage>
    );
  }

  const { next, upcoming, past } = splitArtistEvents(eventsPage?.items ?? []);
  const socials = (artist.socialLinks ?? []).filter(({ platform }) => SOCIAL_LABEL_KEYS[platform.toLowerCase()]);
  // A profile picture is a small square; the next event's cover fills the page better.
  const photo = artist.bannerUrl ?? next?.bannerUrl ?? next?.thumbnailUrl ?? artist.imageUrl;
  const credit =
    photo === artist.bannerUrl ? artist.bannerAttribution : photo === artist.imageUrl ? artist.imageAttribution : null;
  const list = `artist:${artist.id}`;

  return (
    <PosterPage>
      <div className={clsx(styles.hero, !photo && styles.bare)}>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element -- artist photos come from any host
          <img src={photo} alt="" fetchPriority="high" className={styles.photo} />
        )}
        <div className={styles.head}>
          <h1 className={styles.name} style={{ '--length': artist.name.length } as CSSProperties}>
            {artist.name}
          </h1>
          <div className={styles.actions}>
            <FollowButton targetType="ARTIST" targetId={artist.id} showCount className={styles.follow} />
            {artist.badges?.includes('TRENDING') && (
              <span className={styles.trending}>
                <Flame size={16} aria-hidden="true" />
                {t('badges.trending')}
              </span>
            )}
            {socials.map(({ platform, url }) => (
              <a key={platform} href={url} target="_blank" rel="noopener noreferrer nofollow">
                {t(SOCIAL_LABEL_KEYS[platform.toLowerCase()])}
              </a>
            ))}
          </div>
        </div>
        {credit && <span className={styles.credit}>{credit}</span>}
      </div>

      {next ? (
        <NextEvent event={next} />
      ) : (
        <div className={styles.none}>
          <PosterNote title={t('noEvents')} text={t('noEventsHint', { name: artist.name })}>
            <PosterCta href="/events" outline>
              {tCatalog('seeLineup')}
            </PosterCta>
          </PosterNote>
        </div>
      )}

      {artist.description && (
        <p className={clsx(styles.bio, artist.description.length > POSTER_BIO_LENGTH && styles.long)}>
          {artist.description}
        </p>
      )}
      {artist.genres && artist.genres.length > 0 && <p className={styles.genres}>{artist.genres.join(', ')}</p>}

      {upcoming.length > 0 && (
        <section>
          <PosterHeading>{t('alsoIn')}</PosterHeading>
          <EventMosaic shows={upcoming.map(eventToShow)} list={list} offset={1} />
        </section>
      )}
      {past.length > 0 && (
        <section>
          <PosterHeading>{t('pastEvents')}</PosterHeading>
          <EventMosaic shows={past.map(eventToShow)} list={list} offset={upcoming.length + (next ? 1 : 0)} />
        </section>
      )}
    </PosterPage>
  );
}

function NextEvent({ event }: { event: EventResponse }) {
  const t = useTranslations('artists');
  const tCard = useTranslations('showCard');
  const show = eventToShow(event);
  const { day, month } = dateNumeral(show.date, useLocaleCode());
  const ticketLabel = useTicketLabel();
  const place = [show.venue, show.city].filter(Boolean).join(', ');

  return (
    <section className={styles.next} aria-label={t('nextEvent')}>
      <DateNumeral day={day} note={`${month}, ${show.time}`} className={styles.day} />
      <div>
        <h2>{show.title}</h2>
        {place && <p>{place}</p>}
        {show.isLive ? (
          <LiveBadge>{tCard('live')}</LiveBadge>
        ) : (
          <Countdown startsAt={event.startsAt} className={styles.countdown} />
        )}
      </div>
      <PosterCta href={show.isLive ? watchPath(show.id) : eventHref(show)}>
        {ticketLabel(show)}
      </PosterCta>
    </section>
  );
}
