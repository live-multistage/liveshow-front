import { describe, expect, it } from 'vitest';
import type { AccessibleEvent } from '../types/my-list.types';
import type { GroupedEvents } from './group-events';
import { pickLead } from './pick-lead';

const event = (id: string, status = 'PUBLISHED') => ({ id, status }) as AccessibleEvent;
const groups = (over: Partial<GroupedEvents>): GroupedEvents => ({
  live: [],
  continueWatching: [],
  upcoming: [],
  replays: [],
  past: [],
  ...over,
});

describe('pickLead', () => {
  it('prefers what is on air, then what comes next, then a replay', () => {
    const all = groups({ live: [event('live')], upcoming: [event('soon')], replays: [event('replay')] });
    expect(pickLead(all)).toMatchObject({ kind: 'live', event: { id: 'live' } });
    expect(pickLead({ ...all, live: [] })).toMatchObject({ kind: 'upcoming', event: { id: 'soon' } });
    expect(pickLead({ ...all, live: [], upcoming: [] })).toMatchObject({ kind: 'replay', event: { id: 'replay' } });
  });

  it('does not count down to a cancelled event, nor to one already on air', () => {
    const upcoming = [event('off', 'CANCELLED'), event('uncovered', 'LIVE'), event('soon')];
    expect(pickLead(groups({ upcoming }))?.event.id).toBe('soon');
  });

  it('has no lead when everything is over', () => {
    expect(pickLead(groups({ past: [event('old', 'FINISHED')] }))).toBeNull();
  });
});
