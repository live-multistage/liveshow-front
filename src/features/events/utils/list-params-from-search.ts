import type { ReadonlyURLSearchParams } from 'next/navigation';
import { EVENT_CATEGORIES } from '../types/event.types';
import type { EventCategory, ListEventsFilter, ListEventsParams, ListEventsSort, ListEventsWhen } from '../types/event.types';

const FILTERS: ListEventsFilter[] = ['upcoming', 'live', 'finished', 'all'];
const WHEN_VALUES: ListEventsWhen[] = ['today', 'weekend'];
const SORTS: ListEventsSort[] = ['date-desc', 'name-asc', 'name-desc'];
const MAX_LENGTH = 120;

function trimmedParam(value: string | null): string | undefined {
  const v = value?.trim();
  if (!v || v.length > MAX_LENGTH) return undefined;
  return v;
}

// Reads the /events URL filters into the shape GET /events expects.
// Unknown/invalid values are dropped rather than forwarded to the API.
export function parseListParams(
  sp: URLSearchParams | ReadonlyURLSearchParams,
  pageSize: number,
): ListEventsParams {
  const filterRaw = sp.get('filter');
  const filter: ListEventsFilter = (FILTERS as string[]).includes(filterRaw ?? '')
    ? (filterRaw as ListEventsFilter)
    : 'all';

  const categoryRaw = sp.get('category');
  const category = (EVENT_CATEGORIES as string[]).includes(categoryRaw ?? '')
    ? (categoryRaw as EventCategory)
    : undefined;

  const whenRaw = sp.get('when');
  const when = (WHEN_VALUES as string[]).includes(whenRaw ?? '')
    ? (whenRaw as ListEventsWhen)
    : undefined;

  const subtype = trimmedParam(sp.get('subtype'));
  const tag = trimmedParam(sp.get('tag'));
  const city = trimmedParam(sp.get('city'));
  const q = trimmedParam(sp.get('q'));

  const freeRaw = sp.get('free');
  const free = freeRaw === '1' || freeRaw === 'true' ? true : undefined;

  const sortRaw = sp.get('sort');
  const sort = (SORTS as string[]).includes(sortRaw ?? '') ? (sortRaw as ListEventsSort) : undefined;

  const rawPage = Number(sp.get('page'));
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const params: ListEventsParams = { filter, page, pageSize };
  if (when) params.when = when;
  if (category) params.category = category;
  if (subtype) params.subtype = subtype;
  if (tag) params.tag = tag;
  if (city) params.city = city;
  if (q) params.q = q;
  if (free) params.free = free;
  if (sort) params.sort = sort;
  return params;
}

// Builds an /events href for `page`, preserving every other current param.
// page=1 omits the param entirely (canonical, no `?page=1` in links).
export function hrefForPage(sp: URLSearchParams | ReadonlyURLSearchParams, page: number): string {
  const next = new URLSearchParams(sp.toString());
  if (page <= 1) {
    next.delete('page');
  } else {
    next.set('page', String(page));
  }
  const qs = next.toString();
  return qs ? `/events?${qs}` : '/events';
}

// Href for a new search term: resets page, keeps chip and URL filters.
// A blank term removes the param.
export function hrefForSearch(sp: URLSearchParams | ReadonlyURLSearchParams, term: string): string {
  const next = new URLSearchParams(sp.toString());
  next.delete('page');
  const q = term.trim();
  if (q) {
    next.set('q', q);
  } else {
    next.delete('q');
  }
  const qs = next.toString();
  return qs ? `/events?${qs}` : '/events';
}

// Href for a sort choice: resets page, keeps every filter. Undefined is the
// default order and leaves the URL clean.
export function hrefForSort(
  sp: URLSearchParams | ReadonlyURLSearchParams,
  sort: ListEventsSort | undefined,
): string {
  const next = new URLSearchParams(sp.toString());
  next.delete('page');
  if (sort) {
    next.set('sort', sort);
  } else {
    next.delete('sort');
  }
  const qs = next.toString();
  return qs ? `/events?${qs}` : '/events';
}

export type ChipId = 'all' | 'live' | 'replay' | 'today' | 'weekend' | 'free';

// The chip row is a view over the URL: each chip maps to exactly one param.
export function chipFromParams(params: ListEventsParams): ChipId {
  if (params.filter === 'live') return 'live';
  if (params.filter === 'finished') return 'replay';
  if (params.when) return params.when;
  if (params.free) return 'free';
  return 'all';
}

const CHIP_PARAM: Partial<Record<ChipId, [string, string]>> = {
  live: ['filter', 'live'],
  replay: ['filter', 'finished'],
  today: ['when', 'today'],
  weekend: ['when', 'weekend'],
  free: ['free', '1'],
};

// Href for selecting `chip`: swaps the chip param, resets page, keeps
// category/subtype/tag/city/q.
export function hrefForChip(sp: URLSearchParams | ReadonlyURLSearchParams, chip: ChipId): string {
  const next = new URLSearchParams(sp.toString());
  for (const key of ['filter', 'when', 'free', 'page']) next.delete(key);
  const entry = CHIP_PARAM[chip];
  if (entry) next.set(entry[0], entry[1]);
  const qs = next.toString();
  return qs ? `/events?${qs}` : '/events';
}

// Empty-state reset: drops the search and the chip, keeps category/subtype/tag/city.
export function hrefForClearedSearch(sp: URLSearchParams | ReadonlyURLSearchParams): string {
  const next = new URLSearchParams(sp.toString());
  next.delete('q');
  return hrefForChip(next, 'all');
}
