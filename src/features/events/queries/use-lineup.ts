'use client';

import { useMemo } from 'react';
import type { PaginatedEventsResponse } from '../types/event.types';
import type { Show } from '../types/show';
import { eventToShow } from '../utils/event-adapter';
import { LINEUP_PARAMS } from '../utils/lineup';
import { useListEventsPageQuery } from './use-list-events';

/** What is live and what comes next, for the wall of posters. Live comes first. */
export function useLineup(initial?: { live: PaginatedEventsResponse; upcoming: PaginatedEventsResponse }): Show[] {
  const { data: live } = useListEventsPageQuery(LINEUP_PARAMS.live, initial?.live);
  const { data: upcoming } = useListEventsPageQuery(LINEUP_PARAMS.upcoming, initial?.upcoming);

  return useMemo(
    () => [...(live?.items ?? []), ...(upcoming?.items ?? [])].slice(0, LINEUP_PARAMS.upcoming.pageSize).map(eventToShow),
    [live, upcoming],
  );
}
