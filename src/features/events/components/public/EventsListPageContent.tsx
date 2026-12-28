'use client';

import { useMemo, useRef, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import {
  Button,
  CustomSelect,
  CustomSelectContent,
  CustomSelectItem,
  CustomSelectTrigger,
  CustomSelectValue,
  Pagination,
  Skeleton,
} from '@live-show/design-system';
import { TrackFeature } from '@live-show/analytics-sdk/react';
import { useListEventsPageQuery, useEventCountsQuery, eventToShow } from '@/features/events';
import type { PaginatedEventsResponse, EventFacetCounts } from '@/features/events';
import { EVENT_CATEGORY_LABELS } from '../../types/event.types';
import type { ListEventsSort } from '../../types/event.types';
import { AdBanner } from '@/features/advertisements';
import {
  PosterBar,
  PosterFilters,
  PosterMonth,
  PosterPage,
  PosterSearch,
  type PosterFilter,
} from '@/shared/components/poster';
import { parseListParams, hrefForPage, hrefForChip, hrefForSearch, hrefForSort, hrefForClearedSearch, chipFromParams } from '../../utils/list-params-from-search';
import { useLocaleCode } from '../../hooks/use-show-text';
import { useUrlSearchInput } from '../../hooks/use-url-search-input';
import { useLineup } from '../../queries/use-lineup';
import type { ChipId } from '../../utils/list-params-from-search';
import { monthHeading } from '../../utils/event-date';
import { groupListing } from '../../utils/listing-groups';
import { useAnalytics } from '@/lib/analytics/tracking';
import { EventMosaic } from './EventMosaic';
import { LineupStage } from './LineupStage';
import styles from './EventsListPageContent.module.scss';
import { formatCount } from '@/shared/utils/format-count';

const MAX_SEARCH_LENGTH = 120;

const CHIPS: ChipId[] = ['all', 'live', 'today', 'weekend', 'free', 'replay'];

const SORT_OPTIONS = [
  { id: 'date-asc',   labelKey: 'dateAsc' },
  { id: 'date-desc',  labelKey: 'dateDesc' },
  { id: 'name-asc',   labelKey: 'nameAsc' },
  { id: 'name-desc',  labelKey: 'nameDesc' },
] as const;

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function EventsListPageContent({
  initialPage,
  initialCounts,
  lineup,
  pageSize,
}: {
  initialPage: PaginatedEventsResponse;
  initialCounts?: EventFacetCounts | null;
  /** Live and upcoming events for the wall, whatever the filters are. */
  lineup?: Parameters<typeof useLineup>[0];
  pageSize: number;
}) {
  const t = useTranslations('events.list');
  const tPage = useTranslations('events.list.page');
  const tFilter = useTranslations('events.activeFilter');
  const locale = useLocale();
  const localeCode = useLocaleCode();
  const router = useRouter();
  const searchParams = useSearchParams();
  const resultsRef = useRef<HTMLDivElement>(null);
  const analytics = useAnalytics();

  // The URL is the source of truth: filters/page are re-derived on every
  // render, so browser back/forward (or a hand-edited URL) always renders
  // the right thing.
  const urlParams = parseListParams(searchParams, pageSize);
  // Clamp against the SSR-seeded total — matches page.tsx's own clamp rule.
  // The catalog size rarely changes between page navigations in a session,
  // so this stays accurate without a pre-flight fetch just to learn pageCount.
  const clampPageCount = Math.max(1, Math.ceil(initialPage.total / pageSize));
  const page = Math.min(urlParams.page ?? 1, clampPageCount);
  const params = { ...urlParams, page };

  const { data, isError, refetch } = useListEventsPageQuery(
    params,
    page === initialPage.page ? initialPage : undefined,
  );
  const isLoading = !data && !isError;
  const events = data?.items ?? [];
  const total = data?.total ?? initialPage.total;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const shows = useMemo(() => events.map(eventToShow), [events]);
  const wall = useLineup(lineup);

  const { category, subtype, tag, city, q } = params;
  const { data: counts } = useEventCountsQuery({ category, subtype, tag, city, q }, initialCounts ?? undefined);
  const chip = chipFromParams(params);

  const goToPage = (target: number) => {
    router.push(hrefForPage(searchParams, target), { scroll: false });
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Category/subtype/tag/city come from the URL only — no chip toggles them,
  // so a single value (the first one present) is shown as an active filter.
  const activeFilterLabel = params.category
    ? EVENT_CATEGORY_LABELS[params.category]
    : params.subtype
    ? capitalize(params.subtype)
    : params.tag
    ? capitalize(params.tag)
    : params.city
    ? capitalize(params.city)
    : null;

  // replace, not push: Back should leave the search, not undo it keystroke by keystroke.
  const [search, setSearch] = useUrlSearchInput(q ?? '', (term) => {
    router.replace(hrefForSearch(searchParams, term), { scroll: false });
  });
  const filters: PosterFilter<ChipId>[] = CHIPS.map((id) => ({
    id,
    label: tPage(`chips.${id}`),
    count: counts?.[id],
    countLabel: counts ? formatCount(counts[id], locale) : undefined,
  }));

  // Month headings only make sense over the whole calendar in date order.
  const byDate = !params.sort || params.sort === 'date-desc';
  const groups = byDate && chip === 'all' && !q ? groupListing(shows, !params.sort) : null;

  // The URL term and its results commit together, so `total` here is this search's.
  useEffect(() => {
    if (!q) return;
    analytics.track('search_performed', { query: q.slice(0, 100), resultCount: total });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one event per committed term, not per refetch
  }, [q]);

  const handleChipChange = (nextChip: ChipId) => {
    analytics.track('events_filtered', { filter: 'chip', value: nextChip, resultCount: counts?.[nextChip] });
    router.push(hrefForChip(searchParams, nextChip), { scroll: false });
  };

  const handleSortChange = (nextSort: string) => {
    const isDefault = nextSort === 'date-asc';
    router.push(hrefForSort(searchParams, isDefault ? undefined : (nextSort as ListEventsSort)), { scroll: false });
    analytics.track('events_filtered', { filter: 'sort', value: nextSort, resultCount: total });
  };

  return (
    <TrackFeature name="search">
      <PosterPage>
        <LineupStage title={t('title')} shows={wall} list="events_wall" />

        <PosterBar>
          <PosterSearch
            value={search}
            onChange={setSearch}
            placeholder={t('searchPlaceholder')}
            clearLabel={tPage('clearSearch')}
            maxLength={MAX_SEARCH_LENGTH}
          >
            <div className={styles.sort}>
              <CustomSelect value={params.sort ?? 'date-asc'} onValueChange={handleSortChange}>
                <CustomSelectTrigger aria-label={tPage('sortAria')}>
                  <CustomSelectValue />
                </CustomSelectTrigger>
                <CustomSelectContent align="end">
                  {SORT_OPTIONS.map((opt) => (
                    <CustomSelectItem key={opt.id} value={opt.id}>{tPage(`sort.${opt.labelKey}`)}</CustomSelectItem>
                  ))}
                </CustomSelectContent>
              </CustomSelect>
            </div>
          </PosterSearch>
          <PosterFilters
            label={tPage('filterAria')}
            filters={filters}
            allId="all"
            value={chip}
            onChange={handleChipChange}
          />
        </PosterBar>

        {/* Category/subtype/tag/city come from links elsewhere; the filters
            above don't toggle them, so say which one is on and how to leave. */}
        {activeFilterLabel && (
          <p className={styles.active}>
            <span>{activeFilterLabel}</span>
            <Link href="/events">{tFilter('clear')}</Link>
          </p>
        )}

        <div ref={resultsRef} className={styles.results}>
          {isLoading && (
            <div className={styles.skeletons} aria-busy="true">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className={styles.skeleton} />
              ))}
            </div>
          )}

          {isError && (
            <div className={styles.empty} role="alert">
              <p>{t('error')}</p>
              <Button variant="outline" size="lg" onClick={() => refetch()}>
                {tPage('retry')}
              </Button>
            </div>
          )}

          {!isLoading && !isError && shows.length === 0 && (
            <div className={styles.empty}>
              <h2>{q ? t('noResultsFor', { query: q }) : t('noResults')}</h2>
              <p>{tPage('emptySubtitle')}</p>
              <Button
                variant="outline"
                size="lg"
                onClick={() => router.push(hrefForClearedSearch(searchParams), { scroll: false })}
              >
                {t('clearFilters')}
              </Button>
            </div>
          )}

          {groups?.map((group) => (
            <section key={group.key}>
              {group.kind === 'month' ? (
                <PosterMonth {...monthHeading(group.shows[0].date, localeCode)} />
              ) : (
                <PosterMonth month={tPage(`chips.${group.kind}`)} />
              )}
              <EventMosaic
                shows={group.shows}
                list="events_list"
                offset={(page - 1) * pageSize + shows.indexOf(group.shows[0])}
              />
            </section>
          ))}

          {!groups && shows.length > 0 && (
            <>
              <h2 className={styles.count}>{t('count', { count: total })}</h2>
              <EventMosaic shows={shows} list="events_list" offset={(page - 1) * pageSize} />
            </>
          )}
        </div>

        <AdBanner placement="FEED" className={styles.ad} />

        {!isLoading && !isError && total > 0 && (
          <div className={styles.pagination}>
            <span>
              {t('pagination.range', {
                from: (page - 1) * pageSize + 1,
                to: Math.min(page * pageSize, total),
                total,
              })}
            </span>
            {pageCount > 1 && (
              <Pagination
                page={page}
                pageCount={pageCount}
                onPageChange={goToPage}
                hrefFor={(n) => hrefForPage(searchParams, n)}
                labels={{
                  prev: t('pagination.prev'),
                  next: t('pagination.next'),
                  nav: t('pagination.nav'),
                  prevAria: t('pagination.prevAria'),
                  nextAria: t('pagination.nextAria'),
                }}
              />
            )}
          </div>
        )}
      </PosterPage>
    </TrackFeature>
  );
}
