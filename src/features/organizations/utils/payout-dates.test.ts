import { describe, it, expect } from 'vitest';
import { formatPayoutDate, formatPayoutDateTime } from './payout-dates';

// Built from local parts so the expectations hold in any timezone.
const NINE_OH_FIVE_ON_14_DEC = new Date(2026, 11, 14, 9, 5).toISOString();

describe('payout dates', () => {
  it('formats the day and short month in the active locale', () => {
    expect(formatPayoutDate(NINE_OH_FIVE_ON_14_DEC, 'en-US')).toBe('Dec 14');
    expect(formatPayoutDate(NINE_OH_FIVE_ON_14_DEC, 'pt-BR')).toMatch(/14 de dez/);
  });

  it('formats the day, short month and time in the active locale', () => {
    expect(formatPayoutDateTime(NINE_OH_FIVE_ON_14_DEC, 'pt-BR')).toMatch(/14 de dez.*09:05/);
    expect(formatPayoutDateTime(NINE_OH_FIVE_ON_14_DEC, 'en-US')).toMatch(/Dec 14.*09:05/);
  });
});
