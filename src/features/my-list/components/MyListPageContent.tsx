'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Skeleton } from '@live-show/design-system';
import { useAuth } from '@/features/account/hooks/use-auth';
import { usePlaybackProgressQuery } from '@/features/playback-progress';
import { LineupStage, useLineup } from '@/features/events';
import { useLocaleCode } from '@/features/events/hooks/use-show-text';
import { toEventDate, whenLabel } from '@/features/events/utils/event-date';
import { FollowingList, useFollowListQuery } from '@/features/follows';
import { watchPath } from '@/features/streaming/utils/watch-route';
import {
  PosterBar,
  PosterCta,
  PosterFilters,
  PosterHeading,
  PosterMosaic,
  PosterNote,
  PosterPage,
  PosterSearch,
  PosterStage,
  PosterTile,
} from '@/shared/components/poster';
import { coverGradient, coverUrl, placeLabel } from '@/shared/utils/event-cover';
import { useAccessibleEventsQuery } from '../queries/get-accessible-events';
import { groupAccessibleEvents, isEmptyGroup, type GroupedEvents, type MyListFilter, type ProgressByEvent } from '../utils/group-events';
import { watchedSummary } from '../utils/format';
import { pickLead } from '../utils/pick-lead';
import type { AccessibleEvent } from '../types/my-list.types';
import { MyListLead } from './MyListLead';
import { PastEventRow, UpcomingEventRow } from './PosterRow';
import styles from './MyListPageContent.module.scss';

type View = MyListFilter | 'following';

const SECTIONS: (keyof GroupedEvents)[] = ['live', 'upcoming', 'continueWatching', 'replays', 'past'];

export function MyListPageContent() {
  const t = useTranslations('myList');
  const tCatalog = useTranslations('catalog');
  const tFollows = useTranslations('follows');
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const { data: events, isLoading: eventsLoading, isError, refetch } = useAccessibleEventsQuery();
  const { data: progressList } = usePlaybackProgressQuery({ enabled: isLoggedIn });
  const { data: artists } = useFollowListQuery('ARTIST', { enabled: isLoggedIn });
  const { data: organizations } = useFollowListQuery('ORGANIZATION', { enabled: isLoggedIn });

  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('all');

  const progress = useMemo(() => new Map((progressList ?? []).map((p) => [p.eventId, p])), [progressList]);
  const all = useMemo(() => groupAccessibleEvents(events ?? [], { progress }), [events, progress]);
  const shown = useMemo(
    () => groupAccessibleEvents(events ?? [], { query, filter: view === 'following' ? 'all' : view, progress }),
    [events, query, view, progress],
  );

  const followed = (artists?.length ?? 0) + (organizations?.length ?? 0);

  if (authLoading || eventsLoading || isError) {
    return (
      <PosterPage>
        <PosterStage title={t('title')}>
          {isError ? (
            // Not the empty state: that would tell someone with tickets that they have none.
            <div className={styles.error} role="alert">
              <p>{t('loadError')}</p>
              <Button variant="outline" size="lg" onClick={() => void refetch()}>
                {t('retry')}
              </Button>
            </div>
          ) : (
            <Skeleton className={styles.skeleton} aria-busy="true" />
          )}
        </PosterStage>
      </PosterPage>
    );
  }

  if (!events?.length) return <EmptyList followed={followed > 0} />;

  const lead = pickLead(all);
  // The lead is not repeated below it, unless the person went looking for it.
  const browsing = view === 'all' && !query.trim();
  const section = (key: keyof GroupedEvents) =>
    browsing ? shown[key].filter((event) => event.id !== lead?.event.id) : shown[key];

  return (
    <PosterPage>
      <PosterStage
        title={t('title')}
        ambient={lead ? [{ id: lead.event.id, url: coverUrl(lead.event) }] : []}
        activeId={lead?.event.id}
      >
        {lead && <MyListLead {...lead} />}
      </PosterStage>

      <PosterBar>
        <PosterSearch
          value={query}
          onChange={(value) => {
            setQuery(value);
            if (view === 'following') setView('all');
          }}
          placeholder={t('searchPlaceholder')}
          clearLabel={tCatalog('clearSearch')}
        />
        <PosterFilters<View>
          label={t('filtersLabel')}
          filters={[
            { id: 'all', label: t('filters.all'), count: events.length },
            ...SECTIONS.map((id) => ({ id, label: t(`filters.${id}`), count: all[id].length })),
            { id: 'following', label: tFollows('tab'), count: followed },
          ]}
          allId="all"
          value={view}
          onChange={setView}
        />
      </PosterBar>

      {view === 'following' ? (
        <div className={styles.results}>
          <FollowingList />
        </div>
      ) : isEmptyGroup(shown) ? (
        <div className={styles.noResults}>
          <h2>{t('noResults')}</h2>
          <p>{query.trim() ? t('noResultsQuery', { query: query.trim() }) : t('noResultsFilter')}</p>
        </div>
      ) : (
        <>
          <Section title={t('sections.live')} events={section('live')}>
            {(list) => <WatchMosaic events={list} live />}
          </Section>
          <Section title={t('sections.upcoming')} events={section('upcoming')}>
            {(list) => list.map((event) => <UpcomingEventRow key={event.id} event={event} />)}
          </Section>
          <Section title={t('sections.continueWatching')} events={section('continueWatching')}>
            {(list) => <WatchMosaic events={list} progress={progress} />}
          </Section>
          <Section title={t('sections.replays')} events={section('replays')}>
            {(list) => <WatchMosaic events={list} />}
          </Section>
          <Section title={t('sections.past')} events={section('past')}>
            {(list) => list.map((event) => <PastEventRow key={event.id} event={event} />)}
          </Section>
        </>
      )}
    </PosterPage>
  );
}

interface SectionProps {
  title: string;
  events: AccessibleEvent[];
  children: (events: AccessibleEvent[]) => React.ReactNode;
}

function Section({ title, events, children }: SectionProps) {
  if (events.length === 0) return null;
  return (
    <section>
      <PosterHeading>{title}</PosterHeading>
      {children(events)}
    </section>
  );
}

interface WatchMosaicProps {
  events: AccessibleEvent[];
  progress?: ProgressByEvent;
  live?: boolean;
}

/** Everything here opens the player, so every card carries the play mark. */
function WatchMosaic({ events, progress, live = false }: WatchMosaicProps) {
  const t = useTranslations('myList');
  const tCard = useTranslations('showCard');
  const localeCode = useLocaleCode();

  return (
    <PosterMosaic items={events}>
      {(event, cell) => {
        const entry = progress?.get(event.id);
        const watched = entry && watchedSummary(entry.positionSeconds, entry.durationSeconds);
        const { date, time } = toEventDate(event.startsAt);
        return (
          <PosterTile
            key={event.id}
            cell={cell}
            href={watchPath(event.id)}
            title={event.title}
            image={coverUrl(event)}
            fallback={coverGradient(event.id)}
            when={live ? t('startedAt', { time }) : whenLabel(date, time, localeCode, true)}
            place={placeLabel(event)}
            note={watched ? t('remaining', { time: watched.remaining }) : undefined}
            progress={watched?.percent}
            live={live ? tCard('live') : undefined}
            play
          />
        );
      }}
    </PosterMosaic>
  );
}

function EmptyList({ followed }: { followed: boolean }) {
  const t = useTranslations('myList');
  const tCatalog = useTranslations('catalog');
  const tFollows = useTranslations('follows');
  const lineup = useLineup();

  return (
    <PosterPage>
      <LineupStage title={t('title')} shows={lineup} list="my_list">
        <PosterNote title={t('empty.title')} text={t('empty.text')}>
          <PosterCta href="/events">{tCatalog('seeLineup')}</PosterCta>
        </PosterNote>
      </LineupStage>
      {followed && (
        <section>
          <PosterHeading>{tFollows('tab')}</PosterHeading>
          <FollowingList />
        </section>
      )}
    </PosterPage>
  );
}
