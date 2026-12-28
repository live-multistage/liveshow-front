import { describe, expect, it } from 'vitest';
import { slotDay, slotProgress, slotTime } from './slot';

const TZ = 'America/Sao_Paulo';
const slot = { programId: 'p', name: 'Jazz', startsAt: '2027-01-31T00:00:00.000Z', endsAt: '2027-01-31T02:00:00.000Z' };

describe('channel slots', () => {
  it('reads the day where the channel is, not in UTC', () => {
    expect(slotTime(slot, TZ)).toBe('21:00');
    expect(slotDay(slot, TZ, 'pt-BR', new Date('2027-01-30T15:00:00.000Z'))).toBeNull();
    expect(slotDay(slot, TZ, 'pt-BR', new Date('2027-01-29T15:00:00.000Z'))).toBe('30 jan');
  });

  it('keeps progress between 0 and 100', () => {
    expect(slotProgress(slot, new Date('2027-01-31T01:00:00.000Z'))).toBe(50);
    expect(slotProgress(slot, new Date('2027-01-30T00:00:00.000Z'))).toBe(0);
    expect(slotProgress(slot, new Date('2027-02-01T00:00:00.000Z'))).toBe(100);
  });
});
