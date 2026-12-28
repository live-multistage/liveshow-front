// Shared (server-renderable) presentation for the editorial home. No 'use
// client', no hooks — these render on the server when called from a server
// component, and ride into the client bundle where a client island (the hero
// carousel) imports the helpers. Cards are ShowCard (size="compact"), the
// same one the Programação grid uses.
import { watchPath } from '@/features/streaming/utils/watch-route';
import type { Show } from '@/features/events/types/show';
import { formatPriceRange } from '@/features/events/utils/event-formatters';
import { eventHref } from '@/features/events/utils/slug';

export const LOCALE_CODE: Record<string, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };

export function fmtPrice(show: Show) {
  return formatPriceRange(show.priceRange, show.price);
}

/** "sáb., 23 de jan. de 2027 · 20:00" — the day is parsed as local so it never shifts. */
export function fmtWhen(show: Show, localeCode: string) {
  const day = new Date(`${show.date}T00:00:00`).toLocaleDateString(localeCode, {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  });
  return `${day} · ${show.time}`;
}

export function playHref(show: Show) {
  return show.isLive ? watchPath(show.id) : eventHref(show);
}

export function infoHref(show: Show) {
  return eventHref(show);
}
