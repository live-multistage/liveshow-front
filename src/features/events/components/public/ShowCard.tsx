'use client';

import { watchPath } from '@/features/streaming/utils/watch-route';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@live-show/design-system';
import { useTranslations, useLocale } from 'next-intl';
import type { Show } from '../../types/show';
import { formatPriceRange } from '../../utils/event-formatters';
import { eventHref } from '../../utils/slug';
import { WishlistButton } from '@/features/wishlist/components/WishlistButton';
import { useTrackImpression } from '../../hooks/use-track-impression';
import { useAnalytics } from '@/lib/analytics/tracking';
import styles from './ShowCard.module.scss';

const LOCALE_CODE: Record<string, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };

interface ShowCardProps {
  show: Show;
  purchased?: boolean;
  layout?: 'vertical' | 'horizontal';
  // 'compact' = the dense 6-per-row poster card of the Programação grid:
  // 3/4 image, tighter type, no tag chips, full-width CTA. Default is the
  // wider card used by the home rails, artist page and my-list.
  size?: 'default' | 'compact';
  // "Continue assistindo" watch progress. Renders a progress bar + remaining
  // time chip over the cover. Omitted or a non-positive duration renders nothing.
  progress?: { positionSeconds: number; durationSeconds: number };
  // Which listing this card renders in and its position within it — feeds
  // event_impression/event_clicked. Every current surface (home rails,
  // tickets, my-list, wishlist, recommended overlay, artist page, events
  // list) passes it; optional only for call sites that don't exist yet.
  list?: string;
  position?: number;
  // Above-the-fold cards (first of a grid) are the page LCP: load eagerly.
  priority?: boolean;
}

export function ShowCard({ show, purchased = false, layout = 'vertical', size = 'default', progress, list, position, priority = false }: ShowCardProps) {
  const t = useTranslations('showCard');
  const locale = useLocale();
  const localeCode = LOCALE_CODE[locale] ?? 'pt-BR';
  const impressionRef = useTrackImpression<HTMLDivElement>(show.id, list, position);
  const analytics = useAnalytics();
  const handleCardClick = () => {
    if (!list) return;
    analytics.track('event_clicked', { eventId: show.id, list, position });
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString(localeCode, { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatPrice = (price: number) =>
    price.toLocaleString(localeCode, { style: 'currency', currency: 'BRL' });

  const isFree = show.priceRange ? show.priceRange.min === 0 && show.priceRange.max === 0 : show.price === 0;
  const priceLabel = purchased ? '—' : formatPriceRange(show.priceRange, show.price);
  const cta = purchased ? t('watch') : show.isLive ? t('watch') : t('details');

  const cardHref = eventHref(show);
  const ctaHref = purchased || show.isLive ? watchPath(show.id) : eventHref(show);

  const hasProgress = !!progress && progress.durationSeconds > 0;
  const progressPct = hasProgress
    ? Math.min(100, Math.max(0, Math.round((progress!.positionSeconds / progress!.durationSeconds) * 100)))
    : 0;
  const remainingMinutes = hasProgress
    ? Math.max(1, Math.round((progress!.durationSeconds - progress!.positionSeconds) / 60))
    : 0;

  return (
    <div
      ref={impressionRef}
      // Wishlist button stops propagation, so this only fires for clicks that
      // actually navigate (card body or CTA link), never the heart icon.
      onClick={handleCardClick}
      className={[
        styles.card,
        layout === 'horizontal' ? styles.cardHorizontal : '',
        size === 'compact' ? styles.cardCompact : '',
      ].join(' ')}
    >
      <Link href={cardHref} className={styles.cardLink}>
        <div className={styles.imageWrapper}>
          <Image
            src={show.image}
            alt={show.title}
            fill
            priority={priority}
            // Compact cards sit two-up on phones (see .recommendedItem); full
            // cards span the viewport minus the 20px page gutters.
            sizes={size === 'compact' ? '(max-width: 640px) 50vw, 320px' : '(max-width: 640px) calc(100vw - 40px), 320px'}
            className={styles.image}
          />
          <div className={styles.imageScrim} />

          {show.isLive ? (
            <div className={styles.liveBadge}>
              <span className={styles.liveDot} />
              {t('live')}
            </div>
          ) : show.hasReplay ? (
            <div className={styles.replayBadge}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M3 12a9 9 0 1 1 3 6.7M3 21v-5h5" />
              </svg>
              {t('replay')}
            </div>
          ) : null}

          {purchased && !show.isLive && !show.hasReplay && (
            <div className={styles.purchasedBadge}>{t('purchased')}</div>
          )}

          <span className={styles.cameraChip}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M23 7l-7 5 7 5V7Z" /><rect x="1" y="5" width="15" height="14" rx="2" />
            </svg>
            {show.cameras.length}
          </span>

          {!hasProgress && show.category && show.categoryKey !== 'OTHER' && (
            <span className={styles.genreLabel}>{show.category}</span>
          )}

          <WishlistButton eventId={show.id} variant="overlay" className={styles.wishlistButton} />

          {hasProgress && (
            <>
              <div
                className={styles.progressTrack}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPct}
                aria-label={t('remaining', { minutes: remainingMinutes })}
              >
                <div
                  className={styles.progressFill}
                  // ponytail: width is data-driven, not a token
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className={styles.remaining}>{t('remaining', { minutes: remainingMinutes })}</span>
            </>
          )}
        </div>

        <div className={styles.content}>
          <div className={styles.contentHeader}>
            <h3 className={styles.cardTitle}>{show.title}</h3>
            <span className={styles.cardPrice}>{priceLabel}</span>
          </div>

          <div className={styles.metaList}>
            {[show.venue, show.city].filter(Boolean).join(' · ') && (
              <span className={styles.metaItem}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={styles.metaIcon}>
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="2.6" />
                </svg>
                <span className={styles.metaItemTruncate}>
                  {[show.venue, show.city].filter(Boolean).join(' · ')}
                </span>
              </span>
            )}
            <span className={styles.metaItem}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={styles.metaIcon}>
                <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" />
              </svg>
              {formatDate(show.date)} · {show.time}
            </span>
          </div>
        </div>
      </Link>

      <div className={styles.cardFooter}>
        <div className={styles.footerChips}>
          {show.tags.length > 0
            ? show.tags.slice(0, 2).map((tag) => (
                <span key={tag} className={styles.chipTag}>{tag}</span>
              ))
            : (
              <>
                <span className={styles.chipTag}>{t('showTag')}</span>
                {show.hasReplay && <span className={styles.chipTagReplay}>{t('replay')}</span>}
              </>
            )
          }
        </div>
        <Button asChild className={styles.btnCta}>
          <Link href={ctaHref}>
            {cta}
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
        </Button>
      </div>
    </div>
  );
}
