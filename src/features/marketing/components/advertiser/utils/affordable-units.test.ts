import { describe, it, expect } from 'vitest';
import { affordableUnits } from './affordable-units';

// Money is in centavos: R$ 200 is 20000.
describe('affordableUnits', () => {
  it('counts whole clicks: R$ 200 at R$ 0,70 a click pays for 285', () => {
    expect(affordableUnits({ balanceCents: 20000, bidCents: 70, model: 'CPC' })).toBe(285);
  });

  it('counts views per thousand: R$ 200 at R$ 14 CPM pays for 14.285 views', () => {
    expect(affordableUnits({ balanceCents: 20000, bidCents: 1400, model: 'CPM' })).toBe(14285);
  });

  it('counts views per thousand on a bigger balance: R$ 500 at R$ 14 CPM pays for 35.714 views', () => {
    expect(affordableUnits({ balanceCents: 50000, bidCents: 1400, model: 'CPM' })).toBe(35714);
  });

  it('counts clicks at the lowest bid: R$ 50 at R$ 0,40 pays for 125', () => {
    expect(affordableUnits({ balanceCents: 5000, bidCents: 40, model: 'CPC' })).toBe(125);
  });

  it('keeps every unit at the top of the range: R$ 2000 at R$ 0,10 pays for 20.000 clicks', () => {
    expect(affordableUnits({ balanceCents: 200000, bidCents: 10, model: 'CPC' })).toBe(20000);
  });

  it('returns zero when the balance is empty', () => {
    expect(affordableUnits({ balanceCents: 0, bidCents: 70, model: 'CPC' })).toBe(0);
  });
});
