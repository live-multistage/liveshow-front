'use client';

import { useTranslations } from 'next-intl';
import { PosterCta, PosterMosaic, PosterTile, type MosaicCell } from '@/shared/components/poster';
import { WishlistButton } from '@/features/wishlist/components/WishlistButton';
import { watchPath } from '@/features/streaming/utils/watch-route';
import { useAnalytics } from '@/lib/analytics/tracking';
import { useShowText } from '../../hooks/use-show-text';
import { useTrackImpression } from '../../hooks/use-track-impression';
import type { Show } from '../../types/show';
import { eventHref } from '../../utils/slug';

interface Props {
  shows: Show[];
  /** Analytics name of the listing, and where this group starts in it. */
  list: string;
  offset?: number;
  priority?: boolean;
}

/** Events in cards of different sizes. */
export function EventMosaic({ shows, list, offset = 0, priority = false }: Props) {
  return (
    <PosterMosaic items={shows}>
      {(show, cell, index) => (
        <EventCard
          key={show.id}
          show={show}
          cell={cell}
          list={list}
          position={offset + index}
          priority={priority && index === 0}
        />
      )}
    </PosterMosaic>
  );
}

interface CardProps {
  show: Show;
  cell: MosaicCell;
  list: string;
  position: number;
  priority: boolean;
}

function EventCard({ show, cell, list, position, priority }: CardProps) {
  const t = useTranslations('showCard');
  const text = useShowText()(show);
  const analytics = useAnalytics();
  const ref = useTrackImpression<HTMLElement>(show.id, list, position);

  return (
    <PosterTile
      tileRef={ref}
      cell={cell}
      href={eventHref(show)}
      title={show.title}
      image={show.image}
      when={text.when}
      place={text.place}
      note={show.isLive ? undefined : text.price}
      noteMuted={text.soon}
      live={show.isLive ? t('live') : undefined}
      tag={show.hasReplay ? t('replay') : undefined}
      priority={priority}
      action={
        show.isLive && (
          <PosterCta href={watchPath(show.id)} aria-label={`${t('watch')}: ${show.title}`}>
            {t('watch')}
          </PosterCta>
        )
      }
      corner={<WishlistButton eventId={show.id} variant="overlay" />}
      // The wishlist button stops propagation, so only navigation counts.
      onClick={() => analytics.track('event_clicked', { eventId: show.id, list, position })}
    />
  );
}
