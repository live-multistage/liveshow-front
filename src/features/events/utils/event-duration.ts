import {
  fromDateTimeLocal,
  toDateTimeLocal,
} from '@/shared/components/DateTimePicker/date-time-input.utils';

export const DURATION_SHORTCUTS = [1, 2, 3, 4] as const;
export const DEFAULT_DURATION_HOURS = 2;

function toDate(value: string): Date | null {
  const { date, time } = fromDateTimeLocal(value);
  if (!date || !time) return null;
  const [hh, mm] = time.split(':').map(Number);
  date.setHours(hh, mm);
  return date;
}

/** datetime-local in, datetime-local out; local wall time, so it crosses midnight naturally. */
export function addHours(startsAtLocal: string, hours: number): string {
  const start = toDate(startsAtLocal);
  if (!start) return '';
  start.setHours(start.getHours() + hours);
  return toDateTimeLocal(start);
}

/** The shortcut (1–4 h) the range matches exactly, or null when edited by hand. */
export function durationHours(startsAt: string, endsAt: string): number | null {
  const start = toDate(startsAt);
  const end = toDate(endsAt);
  if (!start || !end) return null;
  const hours = (end.getTime() - start.getTime()) / 3_600_000;
  return (DURATION_SHORTCUTS as readonly number[]).includes(hours) ? hours : null;
}
