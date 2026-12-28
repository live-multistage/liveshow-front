import type { ListEventsParams } from '../types/event.types';

const LINEUP_SIZE = 11;

// Shared by the server fetch and the client query, so the seed matches the key.
export const LINEUP_PARAMS = {
  live: { filter: 'live', page: 1, pageSize: LINEUP_SIZE },
  upcoming: { filter: 'upcoming', page: 1, pageSize: LINEUP_SIZE },
} satisfies Record<string, ListEventsParams>;
