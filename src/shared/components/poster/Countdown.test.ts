import { describe, expect, it } from 'vitest';
import { countdownParts } from './Countdown';

const NOW = Date.parse('2027-01-01T00:00:00.000Z');

describe('countdownParts', () => {
  it('splits days from the clock', () => {
    expect(countdownParts(Date.parse('2027-01-03T07:04:09.000Z'), NOW)).toEqual({ days: 2, clock: '07:04:09' });
  });

  it('keeps counting through the last second, then stops', () => {
    expect(countdownParts(NOW + 1000, NOW)).toEqual({ days: 0, clock: '00:00:01' });
    expect(countdownParts(NOW, NOW)).toBeNull();
    expect(countdownParts(NOW - 5000, NOW)).toBeNull();
  });
});
