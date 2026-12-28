import { EVENT_TIME_ZONE } from './event-adapter';

// Dates here are the event-zone calendar day (YYYY-MM-DD, as in Show.date), read
// at local midnight so no second zone conversion can move them a day.
const at = (date: string) => new Date(`${date}T00:00:00`);

const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: EVENT_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});
const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: EVENT_TIME_ZONE });

/** An instant as the day and time people see on the poster. */
export function toEventDate(iso: string): { date: string; time: string } {
  const instant = new Date(iso);
  return { date: dayFormatter.format(instant), time: timeFormatter.format(instant) };
}

/** "sáb., 23 jan, 20:00" */
export function whenLabel(date: string, time: string, locale: string, withYear = false): string {
  const day = at(date)
    .toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      ...(withYear ? { year: 'numeric' } : {}),
    })
    .replace(/ de /g, ' ')
    .replace(/\.$/, '');
  return `${day}, ${time}`;
}

/** The big day of a poster and the short month beside it. */
export function dateNumeral(date: string, locale: string): { day: string; month: string } {
  return {
    day: String(at(date).getDate()),
    month: at(date).toLocaleDateString(locale, { month: 'short' }).replace('.', ''),
  };
}

export function monthHeading(date: string, locale: string): { month: string; year: string } {
  const month = at(date).toLocaleDateString(locale, { month: 'long' });
  return { month: month.charAt(0).toUpperCase() + month.slice(1), year: date.slice(0, 4) };
}
