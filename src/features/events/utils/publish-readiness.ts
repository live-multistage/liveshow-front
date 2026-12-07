import type { CreateEventPageValues } from '../schemas/create-event-page.schema';
import type { PublishReadiness } from '../components/dashboard/create-event/types';

export interface PublishReadinessInput {
  values: Pick<CreateEventPageValues, 'title' | 'startsAt' | 'endsAt' | 'description' | 'tickets' | 'publiclyFunded'>;
  hasCover: boolean;
  streamReady: boolean;
  librasPublishable: boolean;
  showErrors: boolean;
}

// ponytail: contract stub from Task 0; track C (C1) implements it with this signature.
export function derivePublishReadiness(_input: PublishReadinessInput): PublishReadiness {
  return {
    items: [
      { key: 'title', state: 'todo', required: true },
      { key: 'date', state: 'todo', required: true },
      { key: 'ticket', state: 'todo', required: true },
      { key: 'description', state: 'todo', required: true },
      { key: 'cover', state: 'soft', required: false },
      { key: 'stream', state: 'soft', required: false },
    ],
    doneRequired: 0,
    totalRequired: 4,
    missing: ['title', 'date', 'ticket', 'description'],
    blockedByLibras: false,
    canPublish: false,
  };
}
