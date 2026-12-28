import { EVENT_TIME_ZONE, eventDay } from '@/features/events/utils/event-adapter';

const LOCALE_CODE: Record<string, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };
const DAY_MS = 86_400_000;

export const localeCode = (locale: string): string => LOCALE_CODE[locale] ?? 'pt-BR';

/** Day and time of an event in the event's zone, and how near it is. */
export function eventWhen(startsAt: string, locale: string, now: number = Date.now()) {
  const at = new Date(startsAt);
  const code = localeCode(locale);
  const day = eventDay(at);
  const near = day === eventDay(new Date(now)) ? 'today' : day === eventDay(new Date(now + DAY_MS)) ? 'tomorrow' : 'other';
  const sameYear = day.slice(0, 4) === eventDay(new Date(now)).slice(0, 4);
  const year = sameYear ? {} : ({ year: 'numeric' } as const);
  return {
    near: near as 'today' | 'tomorrow' | 'other',
    date: at.toLocaleDateString(code, { timeZone: EVENT_TIME_ZONE, day: 'numeric', month: 'long', ...year }),
    shortDate: at
      .toLocaleDateString(code, { timeZone: EVENT_TIME_ZONE, day: 'numeric', month: 'short', ...year })
      .replace(/ de /g, ' ')
      .replace(/\./g, ''),
    time: at.toLocaleTimeString(code, { timeZone: EVENT_TIME_ZONE, hour: '2-digit', minute: '2-digit' }),
  };
}
