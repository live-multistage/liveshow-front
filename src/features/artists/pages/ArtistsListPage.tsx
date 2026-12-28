'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Skeleton } from '@live-show/design-system';
import type { ArtistListItem } from '@live-show/api-contracts';
import {
  PosterCta,
  PosterPage,
  PosterPanel,
  PosterPanels,
  PosterSearch,
  PosterStage,
} from '@/shared/components/poster';
import { useLocaleCode } from '@/features/events/hooks/use-show-text';
import { toEventDate, whenLabel } from '@/features/events/utils/event-date';
import { useArtists } from '../hooks/use-artists';
import styles from './ArtistsListPage.module.scss';

// Fewer than this and the search has nothing to narrow.
const SEARCH_FROM = 4;

interface Props {
  initialArtists?: ArtistListItem[];
}

function matches(artist: ArtistListItem, query: string): boolean {
  return [artist.name, ...(artist.genres ?? [])].some((text) => text.toLowerCase().includes(query));
}

export function ArtistsListPage({ initialArtists }: Props) {
  const t = useTranslations('artists');
  const localeCode = useLocaleCode();
  const [query, setQuery] = useState('');
  const { data } = useArtists();

  const artists = data?.items ?? initialArtists;
  const found = artists?.filter((artist) => matches(artist, query.trim().toLowerCase())) ?? [];

  const nextLine = ({ nextEvent }: ArtistListItem): string => {
    if (!nextEvent) return t('noEvents');
    if (nextEvent.isLive) return t('liveIn', { event: nextEvent.title });
    const { date, time } = toEventDate(nextEvent.startsAt);
    return `${whenLabel(date, time, localeCode)}, ${nextEvent.title}`;
  };

  return (
    <PosterPage>
      <PosterStage title={t('listTitle')}>
        {artists && artists.length >= SEARCH_FROM && (
          <div className={styles.search}>
            <PosterSearch
              value={query}
              onChange={setQuery}
              placeholder={t('searchPlaceholder')}
              clearLabel={t('clearSearch')}
            />
          </div>
        )}

        {!artists && (
          <div className={styles.skeletons} aria-busy="true">
            <Skeleton className={styles.skeleton} />
            <Skeleton className={styles.skeleton} />
          </div>
        )}

        {artists && found.length === 0 && (
          <div className={styles.empty}>
            <h2>{t('noneFound')}</h2>
            <p>{artists.length > 0 ? t('noneFoundHint') : t('noneYet')}</p>
          </div>
        )}

        {found.length > 0 && (
          <PosterPanels items={found}>
            {(artist, span, index) => (
              <PosterPanel
                key={artist.id}
                href={`/artists/${artist.slug}`}
                title={artist.name}
                // No photo of the artist: the next event's cover stands in.
                image={artist.imageUrl ?? artist.nextEvent?.imageUrl ?? null}
                anyHost
                span={span}
                index={index}
                lines={[nextLine(artist)]}
              />
            )}
          </PosterPanels>
        )}
      </PosterStage>

      <section className={styles.join}>
        <h2>{t('applyTitle')}</h2>
        <PosterCta href="/artists/apply" outline>
          {t('applyCta')}
        </PosterCta>
      </section>
    </PosterPage>
  );
}
