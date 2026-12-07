import { describe, expect, it } from 'vitest';
import { addHours, durationHours } from './event-duration';

describe('addHours', () => {
  it('adds hours to a datetime-local value', () => {
    expect(addHours('2027-01-20T20:00', 2)).toBe('2027-01-20T22:00');
  });

  it('crosses midnight', () => {
    expect(addHours('2027-01-20T23:00', 2)).toBe('2027-01-21T01:00');
  });
});

describe('durationHours', () => {
  it('returns the whole-hour shortcut that matches', () => {
    expect(durationHours('2027-01-20T20:00', '2027-01-20T23:00')).toBe(3);
  });

  it('returns null when no shortcut matches exactly', () => {
    expect(durationHours('2027-01-20T20:00', '2027-01-20T22:30')).toBeNull();
    expect(durationHours('2027-01-20T20:00', '2027-01-21T02:00')).toBeNull();
    expect(durationHours('', '2027-01-20T22:00')).toBeNull();
  });
});
