'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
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
} from '@live-show/design-system';
import { TrackFeature } from '@live-show/analytics-sdk/react';
import { useListEventsPageQuery, useEventCountsQuery, eventToShow } from '@/features/events';
import type { PaginatedEventsResponse, EventFacetCounts } from '@/features/events';
import { EVENT_CATEGORY_LABELS } from '../../types/event.types';
import { AdBanner } from '@/features/advertisements';
import { parseListParams, hrefForPage, hrefForChip, hrefForSearch, hrefForClearedSearch, chipFromParams } from '../../utils/list-params-from-search';
import { useUrlSearchInput } from '../../hooks/use-url-search-input';
import type { ChipId } from '../../utils/list-params-from-search';
import { useAnalytics } from '@/lib/analytics/tracking';
import { EventTile } from './EventTile';
import { ShowCard } from './ShowCard';
import styles from '../../../../app/(public)/events/page.module.scss';
import { formatCount } from '@/shared/utils/format-count';

const MAX_SEARCH_LENGTH = 120;

type ViewMode = 'grid' | 'list';

const SORT_OPTIONS = [
  { id: 'date-asc',   labelKey: 'dateAsc' },
  { id: 'date-desc',  labelKey: 'dateDesc' },
  { id: 'name-asc',   labelKey: 'nameAsc' },
  { id: 'name-desc',  labelKey: 'nameDesc' },
  { id: 'live-first', labelKey: 'liveFirst' },
] as const;

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function EventsListPageContent({
  initialPage,
  initialCounts,
  pageSize,
}: {
  initialPage: PaginatedEventsResponse;
  initialCounts?: EventFacetCounts | null;
  pageSize: number;
}) {
  const t = useTranslations('events.list');
  const tPage = useTranslations('events.list.page');
  const tFilter = useTranslations('events.activeFilter');
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const gridTopRef = useRef<HTMLDivElement>(null);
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
  // NOTE: chips and text search are server-driven (URL → backend); only the
  // sort below is page-local, applied over this page's items.
  const SHOWS = useMemo(() => events.map(eventToShow), [events]);

  const { category, subtype, tag, city, q } = params;
  const { data: counts } = useEventCountsQuery({ category, subtype, tag, city, q }, initialCounts ?? undefined);
  const chip = chipFromParams(params);

  const goToPage = (target: number) => {
    router.push(hrefForPage(searchParams, target), { scroll: false });
    gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
  const [sort, setSort]     = useState('date-asc');
  const [view, setView]     = useState<ViewMode>('grid');

  const CHIPS: { id: ChipId; label: string; icon: React.ReactNode }[] = [
    {
      id: 'all', label: tPage('chips.all'),
      icon: (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      id: 'live', label: tPage('chips.live'),
      icon: <span className={styles.chipLiveDot} />,
    },
    {
      id: 'replay', label: tPage('chips.replay'),
      icon: (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 12a9 9 0 1 1 3 6.7M3 21v-5h5" />
        </svg>
      ),
    },
    {
      id: 'today', label: tPage('chips.today'),
      icon: (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" />
        </svg>
      ),
    },
    {
      id: 'weekend', label: tPage('chips.weekend'),
      icon: (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 12h14M12 5v14" />
        </svg>
      ),
    },
    {
      id: 'free', label: tPage('chips.free'),
      icon: (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" /><path d="M12 7v10M9 10h6M9 14h6" />
        </svg>
      ),
    },
  ];

  const sortedShows = [...SHOWS].sort((a, b) => {
    if (sort === 'date-asc')   return new Date(a.date).getTime() - new Date(b.date).getTime();
    if (sort === 'date-desc')  return new Date(b.date).getTime() - new Date(a.date).getTime();
    if (sort === 'name-asc')   return a.title.localeCompare(b.title, locale);
    if (sort === 'name-desc')  return b.title.localeCompare(a.title, locale);
    if (sort === 'live-first') return (b.isLive ? 1 : 0) - (a.isLive ? 1 : 0);
    return 0;
  });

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
    setSort(nextSort);
    analytics.track('events_filtered', { filter: 'sort', value: nextSort, resultCount: total });
  };

  return (
    <TrackFeature name="search">
    <div className={styles.page}>
      <div className={styles.inner}>

        {/* Header */}
        <div className={styles.header}>
          <div>
            <div className={styles.eyebrow}>{tPage('eyebrow')}</div>
            <h1 className={styles.title}>{t('title')}</h1>
            <p className={styles.subtitle}>{t('subtitle')}</p>
          </div>

          {!isLoading && (
            <div className={styles.statsRow}>
              <div className={`${styles.statCard} ${styles.statCardLive}`}>
                <div className={styles.statCardGlow} />
                <div className={`${styles.statLabel} ${styles.statLabelLive}`}>
                  <span className={styles.statLiveDot} />
                  {tPage('liveNow')}
                </div>
                <div className={styles.statValue}>
                  <span className={styles.statNumber}>{counts?.live ?? '—'}</span>
                  <span className={styles.statUnit}>{tPage('eventsUnit')}</span>
                </div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statLabel}>{tPage('eyebrow')}</div>
                <div className={styles.statValue}>
                  <span className={styles.statNumber} title={total.toLocaleString(locale)}>
                    {formatCount(total, locale)}
                  </span>
                  <span className={styles.statUnit}>{tPage('totalUnit')}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Search + Sort */}
        <div className={styles.searchRow}>
          <div className={styles.searchBox}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7d7d85" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" />
            </svg>
            <input
              type="text"
              value={search}
              maxLength={MAX_SEARCH_LENGTH}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className={styles.searchInput}
            />
            {search && (
              <button onClick={() => setSearch('')} className={styles.searchClear} aria-label={tPage('clearSearch')}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 5l14 14M19 5L5 19" />
                </svg>
              </button>
            )}
          </div>

          <div className={styles.sort}>
            <CustomSelect value={sort} onValueChange={handleSortChange}>
              <CustomSelectTrigger
                aria-label={tPage('sortAria')}
                leadingIcon={
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M3 6h18M6 12h12M10 18h4" />
                  </svg>
                }
              >
                <CustomSelectValue />
              </CustomSelectTrigger>
              <CustomSelectContent align="end">
                {SORT_OPTIONS.map((opt) => (
                  <CustomSelectItem key={opt.id} value={opt.id}>{tPage(`sort.${opt.labelKey}`)}</CustomSelectItem>
                ))}
              </CustomSelectContent>
            </CustomSelect>
          </div>
        </div>

        {/* Category chips */}
        <div className={styles.chips}>
          {CHIPS.map((c) => {
            const isActive = chip === c.id;
            return (
              <button
                key={c.id}
                onClick={() => handleChipChange(c.id)}
                className={`${styles.chip} ${isActive ? styles.chipActive : styles.chipInactive}`}
              >
                {c.icon}
                {c.label}
                <span
                  className={isActive ? styles.chipBadgeActive : styles.chipBadgeInactive}
                  title={counts ? counts[c.id].toLocaleString(locale) : undefined}
                >
                  {counts ? formatCount(counts[c.id], locale) : '—'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active URL filter (category/subtype/tag/city) — chips above don't
            toggle these, so surface whichever one is set with a way to clear. */}
        {activeFilterLabel && (
          <div className={styles.activeFilterRow}>
            <span className={`${styles.chip} ${styles.chipActive}`}>{activeFilterLabel}</span>
            <Link href="/events" className={styles.activeFilterClear}>
              × {tFilter('clear')}
            </Link>
          </div>
        )}

        <div ref={gridTopRef} />

        {/* Count + view toggle */}
        <div className={styles.countRow}>
          <h2 className={styles.countLabel}>
            <span className={styles.countNum}>{isLoading ? '—' : total}</span>
            {` ${tPage('found')}`}
          </h2>
          <div className={styles.viewToggle}>
            <button
              className={`${styles.viewBtn} ${view === 'grid' ? styles.viewBtnActive : ''}`}
              onClick={() => setView('grid')}
              aria-label={tPage('gridView')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
              </svg>
            </button>
            <button
              className={`${styles.viewBtn} ${view === 'list' ? styles.viewBtnActive : ''}`}
              onClick={() => setView('list')}
              aria-label={tPage('listView')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 6h18M3 12h18M3 18h18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Error */}
        {isError && (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>{t('error')}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()} className={styles.clearBtn}>
              {tPage('retry')}
            </Button>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !isError && sortedShows.length === 0 && (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>{t('noResults')}</p>
            <p className={styles.emptySubtitle}>{tPage('emptySubtitle')}</p>
            <Button variant="outline" size="sm" onClick={() => router.push(hrefForClearedSearch(searchParams), { scroll: false })} className={styles.clearBtn}>
              {t('clearFilters')}
            </Button>
          </div>
        )}

        {/* Ad banner — FEED placement */}
        <AdBanner placement="FEED" className={styles.feedAd} />

        {/* Grid */}
        {!isLoading && !isError && sortedShows.length > 0 && (
          <div className={view === 'grid' ? styles.cardGrid : styles.cardList}>
            {sortedShows.map((show, index) => {
              const card = {
                show,
                list: 'events_list',
                position: (page - 1) * pageSize + index,
                priority: index < 2,
              };
              return view === 'grid' ? (
                <EventTile key={show.id} {...card} />
              ) : (
                <ShowCard key={show.id} {...card} layout="horizontal" />
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!isLoading && !isError && total > 0 && (
          <div className={styles.paginationRow}>
            <span className={styles.paginationRange}>
              {t('pagination.range', {
                from: (page - 1) * pageSize + 1,
                to: Math.min(page * pageSize, total),
                total,
              })}
            </span>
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
          </div>
        )}

      </div>
    </div>
    </TrackFeature>
  );
}
