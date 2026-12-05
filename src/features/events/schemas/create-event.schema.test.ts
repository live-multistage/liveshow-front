import { describe, it, expect } from 'vitest';
import { createEventSchema } from './create-event.schema';

const VALID = {
  organizationId: '00000000-0000-4000-8000-000000000001',
  title: 'Show',
  description: 'a long enough description',
  category: 'MUSIC',
  startsAt: '2027-01-20T20:00',
  endsAt: '2027-01-20T22:00',
};

function endsAtMessage(input: Record<string, unknown>) {
  const result = createEventSchema.safeParse(input);
  if (result.success) return undefined;
  return result.error.issues.find((issue) => issue.path[0] === 'endsAt')?.message;
}

// Messages are i18n keys (createEvent.location.errors.*), never zod's English default.
describe('createEventSchema date messages', () => {
  it('flags a missing end time with the "required" key', () => {
    expect(endsAtMessage({ ...VALID, endsAt: undefined })).toBe('required');
  });

  it('flags an empty end time with the "required" key', () => {
    expect(endsAtMessage({ ...VALID, endsAt: '' })).toBe('required');
  });

  it('flags an end before the start with the "endsBeforeStart" key', () => {
    expect(endsAtMessage({ ...VALID, endsAt: '2027-01-20T19:00' })).toBe('endsBeforeStart');
  });
});
