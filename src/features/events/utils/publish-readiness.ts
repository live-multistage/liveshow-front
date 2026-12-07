import type { CreateEventPageValues } from '../schemas/create-event-page.schema';
import type {
  PublishItem,
  PublishItemKey,
  PublishReadiness,
} from '../components/dashboard/create-event/types';
import { isTicketRowComplete } from './ticket-rows';

export interface PublishReadinessInput {
  values: Pick<CreateEventPageValues, 'title' | 'category' | 'startsAt' | 'endsAt' | 'description' | 'tickets' | 'publiclyFunded'>;
  hasCover: boolean;
  streamReady: boolean;
  librasPublishable: boolean;
  showErrors: boolean;
}

const MIN_TITLE = 3;
const MIN_DESCRIPTION = 10;

function hasValidDates(startsAt: string, endsAt: string): boolean {
  if (!startsAt || !endsAt) return false;
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  return Number.isFinite(start) && Number.isFinite(end) && end > start;
}

export function derivePublishReadiness({
  values,
  hasCover,
  streamReady,
  librasPublishable,
  showErrors,
}: PublishReadinessInput): PublishReadiness {
  const requiredDone: [PublishItemKey, boolean][] = [
    // The title item stands for the whole name block: title and category (both required to save).
    ['title', values.title.trim().length >= MIN_TITLE && !!values.category],
    ['date', hasValidDates(values.startsAt, values.endsAt)],
    ['ticket', values.tickets.some(isTicketRowComplete)],
    ['description', values.description.trim().length >= MIN_DESCRIPTION],
  ];
  const pendingState = showErrors ? 'error' : 'todo';

  const items: PublishItem[] = [
    ...requiredDone.map(([key, done]): PublishItem => ({
      key,
      state: done ? 'done' : pendingState,
      required: true,
    })),
    { key: 'cover', state: hasCover ? 'softDone' : 'soft', required: false },
    { key: 'stream', state: streamReady ? 'softDone' : 'soft', required: false },
  ];

  const missing = requiredDone.filter(([, done]) => !done).map(([key]) => key);
  const blockedByLibras = values.publiclyFunded && !librasPublishable;

  return {
    items,
    doneRequired: requiredDone.length - missing.length,
    totalRequired: 4,
    missing,
    blockedByLibras,
    canPublish: missing.length === 0 && !blockedByLibras,
  };
}
