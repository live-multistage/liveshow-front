import { describe, it, expect } from 'vitest';
import { countdownParts, watchedSummary } from './format';

describe('countdownParts', () => {
  const now = new Date('2026-08-17T12:00:00.000Z');

  it('counts in days when the event is days away, apart from the small word', () => {
    expect(countdownParts('2026-09-04T12:00:00.000Z', 'pt-BR', now)).toEqual({ lead: 'em', value: '18 dias' });
  });

  it('falls back to hours within the same day', () => {
    expect(countdownParts('2026-08-17T15:00:00.000Z', 'pt-BR', now)).toEqual({ lead: 'em', value: '3 horas' });
  });

  it('has nothing to set apart when there is no number', () => {
    expect(countdownParts('2026-08-18T12:00:00.000Z', 'pt-BR', now)).toEqual({ lead: '', value: 'amanhã' });
  });

  it('follows the requested locale', () => {
    expect(countdownParts('2026-09-04T12:00:00.000Z', 'en-US', now)).toEqual({ lead: 'in', value: '18 days' });
  });
});

describe('watchedSummary', () => {
  it('reports what is left and how much was seen', () => {
    expect(watchedSummary(3780, 6000)).toEqual({ remaining: '37min', percent: 63 });
  });

  it('spells hours out once there is more than one left', () => {
    expect(watchedSummary(1200, 6000)).toEqual({ remaining: '1h 20min', percent: 20 });
  });

  /** Anunciar 100% a quem ainda tem trecho pela frente é pior que anunciar 99%. */
  it('never rounds up to a finished-looking number', () => {
    expect(watchedSummary(5999, 6000)?.percent).toBe(99);
  });

  it('returns null when the runtime is unknown', () => {
    expect(watchedSummary(120, 0)).toBeNull();
  });
});
