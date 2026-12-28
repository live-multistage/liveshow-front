'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Skeleton } from '@live-show/design-system';
import { useAuth } from '@/features/account/hooks/use-auth';
import { LineupStage } from '@/features/events/components/public/LineupStage';
import { useLocaleCode } from '@/features/events/hooks/use-show-text';
import { useLineup } from '@/features/events/queries/use-lineup';
import { dateNumeral, toEventDate } from '@/features/events/utils/event-date';
import { formatPrice } from '@/features/events/utils/event-formatters';
import { eventHref } from '@/features/events/utils/slug';
import {
  PosterCta,
  PosterNote,
  PosterPage,
  PosterPanel,
  PosterPanels,
  PosterStage,
} from '@/shared/components/poster';
import { coverUrl, placeLabel } from '@/shared/utils/event-cover';
import { useWishlistQuery } from '../queries/get-wishlist';
import type { WishlistItem } from '../types/wishlist.types';
import { isOver, orderWishlist } from '../utils/wishlist-order';
import { WishlistButton } from './WishlistButton';
import styles from './WishlistPageContent.module.scss';

export function WishlistPageContent() {
  const t = useTranslations('wishlist');
  const tCard = useTranslations('showCard');
  const localeCode = useLocaleCode();
  const { isLoading: authLoading } = useAuth();
  const { data, isLoading, isError, refetch } = useWishlistQuery();
  const items = useMemo(() => orderWishlist(data ?? []), [data]);
  const [activeId, setActiveId] = useState<string | null>(null);

  if (authLoading || isLoading || isError) {
    return (
      <PosterPage>
        <PosterStage title={t('title')}>
          {isError ? (
            // Not the empty state: that would tell someone with favourites that they saved none.
            <div className={styles.error} role="alert">
              <p>{t('loadError')}</p>
              <Button variant="outline" size="lg" onClick={() => void refetch()}>
                {t('retry')}
              </Button>
            </div>
          ) : (
            <div className={styles.skeletons} aria-busy="true">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className={styles.skeleton} />
              ))}
            </div>
          )}
        </PosterStage>
      </PosterPage>
    );
  }

  if (items.length === 0) return <EmptyWishlist />;

  const priceLine = (item: WishlistItem): string => {
    const { priceFromCents: from, priceToCents: to } = item;
    if (from === undefined) return item.isFree ? tCard('free') : tCard('ticketsSoon');
    if (from === 0) return tCard('free');
    const price = formatPrice(from / 100);
    return to !== undefined && to > from ? tCard('priceFrom', { price }) : price;
  };

  // The photo under the pointer lights the page; a removed one can't.
  const active = items.find((item) => item.id === activeId) ?? items[0];
  const now = Date.now();

  return (
    <PosterPage>
      <PosterStage
        title={t('title')}
        ambient={items.map((item) => ({ id: item.id, url: coverUrl(item) }))}
        activeId={active.id}
      >
        <PosterPanels items={items} posters>
          {(item, span, index) => {
            const { date, time } = toEventDate(item.startsAt);
            const { day, month } = dateNumeral(date, localeCode);
            const live = item.status === 'LIVE';
            const over = isOver(item, now);
            const place = placeLabel(item);
            return (
              <PosterPanel
                key={item.id}
                href={eventHref(item)}
                title={item.title}
                image={coverUrl(item)}
                span={span}
                index={index}
                date={{ day, note: over ? `${month} ${date.slice(0, 4)}` : `${month}, ${time}` }}
                live={live ? tCard('live') : undefined}
                ended={over}
                lines={[
                  place,
                  item.status === 'CANCELLED' ? t('cancelled') : over ? t('over') : live ? t('onNow') : priceLine(item),
                ].filter(Boolean)}
                corner={<WishlistButton eventId={item.id} variant="overlay" />}
                onActive={() => setActiveId(item.id)}
              />
            );
          }}
        </PosterPanels>
      </PosterStage>
    </PosterPage>
  );
}

function EmptyWishlist() {
  const t = useTranslations('wishlist');
  const tCatalog = useTranslations('catalog');
  const lineup = useLineup();

  return (
    <PosterPage>
      <LineupStage title={t('title')} shows={lineup} list="wishlist">
        <PosterNote title={t('empty.title')} text={t('empty.text')}>
          <PosterCta href="/events">{tCatalog('seeLineup')}</PosterCta>
        </PosterNote>
      </LineupStage>
    </PosterPage>
  );
}
