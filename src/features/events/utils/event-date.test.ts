import { describe, expect, it } from 'vitest';
import { dateNumeral, monthHeading, toEventDate, whenLabel } from './event-date';

describe('event dates', () => {
  it('uses the day in the event zone, not in UTC', () => {
    expect(toEventDate('2027-01-31T00:00:00.000Z')).toEqual({ date: '2027-01-30', time: '21:00' });
  });

  it('writes the day in the reader language', () => {
    expect(whenLabel('2027-01-23', '20:00', 'pt-BR')).toBe('sáb., 23 jan, 20:00');
    expect(whenLabel('2026-12-11', '20:00', 'pt-BR', true)).toBe('sex., 11 dez. 2026, 20:00');
    expect(dateNumeral('2027-03-05', 'pt-BR')).toEqual({ day: '5', month: 'mar' });
    expect(monthHeading('2027-03-05', 'pt-BR')).toEqual({ month: 'Março', year: '2027' });
    expect(monthHeading('2027-03-05', 'en-US')).toEqual({ month: 'March', year: '2027' });
  });
});
