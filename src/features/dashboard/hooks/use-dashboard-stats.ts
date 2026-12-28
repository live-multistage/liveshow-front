'use client';

import { useMemo } from 'react';
import { useMyEventsQuery } from '@/features/events/queries/get-my-events';
import type { EventResponse } from '@/features/events/types/event.types';

export interface DashboardStats {
  totalEvents: number;
  liveNow: number;
  upcoming: number;
  drafts: number;
  finished: number;
  events: EventResponse[];
  recentEvents: EventResponse[];
  isLoading: boolean;
  isError: boolean;
  // Powers the "ATUALIZADO AGORA" indicator: when the query last resolved,
  // whether a (re)fetch is in flight, and a manual refetch trigger.
  dataUpdatedAt: number;
  isFetching: boolean;
  refetch: () => void;
}

export function useDashboardStats(): DashboardStats {
  const { data: events = [], isLoading, isError, dataUpdatedAt, isFetching, refetch } =
    useMyEventsQuery();

  const derived = useMemo(() => {
    const now = new Date();
    const recentEvents = [...events]
      .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime())
      .slice(0, 5);

    const liveNow = events.filter((e) => e.status === 'LIVE').length;
    const upcoming = events.filter(
      (e) => (e.status === 'PUBLISHED' || e.status === 'SCHEDULED') && new Date(e.endsAt) > now,
    ).length;
    const drafts = events.filter((e) => e.status === 'DRAFT').length;

    return {
      totalEvents: events.length,
      liveNow,
      upcoming,
      drafts,
      // Everything else is over: finished, cancelled, or published with a past
      // date. Taking the remainder keeps the cards adding up to the total.
      finished: events.length - liveNow - upcoming - drafts,
      events,
      recentEvents,
      isLoading,
      isError,
    };
  }, [events, isLoading, isError]);

  return { ...derived, dataUpdatedAt, isFetching, refetch: () => void refetch() };
}
