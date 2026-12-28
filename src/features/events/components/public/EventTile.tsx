'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Video } from 'lucide-react';
import { Button } from '@live-show/design-system';
import { WishlistButton } from '@/features/wishlist/components/WishlistButton';
import { watchPath } from '@/features/streaming/utils/watch-route';
import { useAnalytics } from '@/lib/analytics/tracking';
import { useTrackImpression } from '../../hooks/use-track-impression';
import type { Show } from '../../types/show';
import { eventDay } from '../../utils/event-adapter';
import { formatPrice, formatPriceRange } from '../../utils/event-formatters';
import { eventHref } from '../../utils/slug';
import styles from './EventTile.module.scss';

const LOCALE_CODE: Record<string, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };

interface EventTileProps {
  show: Show;
  /** "Continue assistindo": progress bar and time left over the cover. */
  progress?: { positionSeconds: number; durationSeconds: number };
  /** Listing and position, for event_impression / event_clicked. */
  list?: string;
  position?: number;
  /** Above the fold: load the cover eagerly. */
  priority?: boolean;
}

/** "sáb., 23 jan, 20:00". A replay may be from another year, so it says which. */
function formatWhen(show: Show, localeCode: string): string {
  const day = new Date(`${show.date}T00:00:00`)
    .toLocaleDateString(localeCode, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      ...(show.hasReplay ? { year: 'numeric' } : {}),
    })
    .replace(/ de /g, ' ')
    .replace(/\.$/, '');
  return `${day}, ${show.time}`;
}

/**
 * The event as it appears in the home rails and in the Programação grid: no
 * frame, and the whole tile opens the event. Only a live event gets a button,
 * because watching now is a different destination.
 */
export function EventTile({ show, progress, list, position, priority = false }: EventTileProps) {
  const t = useTranslations('showCard');
  const tHome = useTranslations('home');
  const localeCode = LOCALE_CODE[useLocale()] ?? 'pt-BR';
  const impressionRef = useTrackImpression<HTMLElement>(show.id, list, position);
  const analytics = useAnalytics();

  const { priceRange } = show;
  const price =
    priceRange && priceRange.min > 0 && priceRange.max > priceRange.min
      ? t('priceFrom', { price: formatPrice(priceRange.min) })
      : show.price === undefined && !show.hasReplay
      ? t('ticketsSoon')
      : formatPriceRange(priceRange, show.price);
  const place = [show.venue, show.city].filter(Boolean).join(', ');
  const when =
    show.isLive && show.date === eventDay(new Date())
      ? t('startedAt', { time: show.time })
      : formatWhen(show, localeCode);

  const duration = progress?.durationSeconds ?? 0;
  const watched = progress?.positionSeconds ?? 0;
  const watchedPct = Math.min(100, Math.max(0, Math.round((watched / duration) * 100)));
  const remaining = t('remaining', { minutes: Math.max(1, Math.round((duration - watched) / 60)) });

  return (
    <article
      ref={impressionRef}
      className={styles.tile}
      // The wishlist button stops propagation, so only navigation counts.
      onClick={() => {
        if (list) analytics.track('event_clicked', { eventId: show.id, list, position });
      }}
    >
      <div className={styles.cover}>
        {/* Decorative: the title right below names the event. */}
        <Image
          src={show.image}
          alt=""
          fill
          priority={priority}
          sizes="(max-width: 559px) 90vw, (max-width: 820px) 45vw, 33vw"
          className={styles.image}
        />
        {show.isLive && <span className={styles.live}>{t('live')}</span>}
        {!show.isLive && show.hasReplay && <span className={styles.tag}>{t('replay')}</span>}
        {duration > 0 ? (
          <>
            <span className={`${styles.chip} ${styles.chipAboveBar}`}>{remaining}</span>
            <div
              className={styles.progress}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={watchedPct}
              aria-label={remaining}
            >
              <div className={styles.progressFill} style={{ width: `${watchedPct}%` }} />
            </div>
          </>
        ) : (
          show.cameras.length > 1 && (
            <span className={styles.chip}>
              <Video size={15} aria-hidden="true" />
              {tHome('cameras', { count: show.cameras.length })}
            </span>
          )
        )}
      </div>

      <p className={styles.when}>{when}</p>
      <h3 className={styles.title}>
        <Link href={eventHref(show)} className={styles.link}>
          {show.title}
        </Link>
      </h3>
      {place && <p className={styles.place}>{place}</p>}
      {show.isLive ? (
        <Button asChild className={styles.watch}>
          <Link href={watchPath(show.id)} aria-label={`${t('watch')}: ${show.title}`}>
            {t('watch')}
          </Link>
        </Button>
      ) : (
        price && <p className={styles.price}>{price}</p>
      )}
      <WishlistButton eventId={show.id} variant="overlay" className={styles.wishlist} />
    </article>
  );
}
