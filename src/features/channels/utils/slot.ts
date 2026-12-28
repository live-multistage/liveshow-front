import type { ScheduledSlot } from '../types/channel.types';

export function slotTime(slot: ScheduledSlot, timezone: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: timezone,
  }).format(new Date(slot.startsAt));
}

/** The date, when the slot is not today where the channel is. */
export function slotDay(slot: ScheduledSlot, timezone: string, locale: string, now: Date): string | null {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: timezone });
  const startsAt = new Date(slot.startsAt);
  if (day.format(startsAt) === day.format(now)) return null;
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: timezone })
    .format(startsAt)
    .replace(/ de /g, ' ')
    .replace(/\.$/, '');
}

export function slotProgress(slot: ScheduledSlot, now: Date): number {
  const start = new Date(slot.startsAt).getTime();
  const end = new Date(slot.endsAt).getTime();
  if (end <= start) return 0;
  return Math.min(100, Math.max(0, Math.round(((now.getTime() - start) / (end - start)) * 100)));
}
