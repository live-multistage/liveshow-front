import { describe, it, expect } from 'vitest';
import { formatPayoutDate, formatPayoutDateTime } from './payout-dates';

// Built from local parts so the expectations hold in any timezone.
const NINE_OH_FIVE_ON_14_DEC = new Date(2026, 11, 14, 9, 5).toISOString();
const TWO_THIRTY_PM_ON_13_DEC = new Date(2026, 11, 13, 14, 30).toISOString();

describe('payout dates', () => {
  it('formats a day and short month, as in the prototype', () => {
    expect(formatPayoutDate(NINE_OH_FIVE_ON_14_DEC)).toBe('14 dez');
  });

  it('formats a day, short month and zero-padded time', () => {
    expect(formatPayoutDateTime(NINE_OH_FIVE_ON_14_DEC)).toBe('14 dez, 09:05');
    expect(formatPayoutDateTime(TWO_THIRTY_PM_ON_13_DEC)).toBe('13 dez, 14:30');
  });
});
