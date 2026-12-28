import type { EventResponse } from '@/features/events';
import type { EventSignal } from '@/features/streams';

export type StepKey = 'name' | 'description' | 'date' | 'tickets' | 'cover' | 'stream' | 'cameras';

export interface Step {
  key: StepKey;
  done: boolean;
}

const MIN_TITLE = 3;
const MIN_DESCRIPTION = 10;

/** What still blocks a draft from being published. Same limits as the creation page. */
export function draftSteps(event: EventResponse, ticketCount: number, now: number = Date.now()): Step[] {
  return [
    { key: 'name', done: event.title.trim().length >= MIN_TITLE && !!event.category },
    { key: 'description', done: event.description.trim().length >= MIN_DESCRIPTION },
    { key: 'date', done: new Date(event.startsAt).getTime() > now },
    { key: 'tickets', done: ticketCount > 0 },
  ];
}

/** What a published event still needs before going live. */
export function publishedSteps(event: EventResponse, ticketCount: number, signal: EventSignal | undefined): Step[] {
  const steps: Step[] = [
    { key: 'tickets', done: event.isFree || ticketCount > 0 },
    { key: 'cover', done: !!(event.bannerUrl ?? event.thumbnailUrl) },
  ];
  // An on-demand event has no transmission; an unknown signal is not a pending one.
  if (event.format === 'VOD' || !signal) return steps;
  return [
    ...steps,
    { key: 'stream', done: signal.stream === 'ready' },
    { key: 'cameras', done: signal.cameras.length > 0 && signal.cameras.every((c) => c.ever) },
  ];
}

/** The next thing to do. The cover never blocks the broadcast, so it comes last. */
export function firstPending(steps: Step[]): StepKey | null {
  const pending = steps.filter((s) => !s.done);
  return (pending.find((s) => s.key !== 'cover') ?? pending[0])?.key ?? null;
}
