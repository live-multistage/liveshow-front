import { describe, it, expect } from 'vitest';
import { deriveReadiness, cameraBadge, type ReadinessCamera } from './readiness';

const cam = (id: string, ever: boolean, live: boolean, stageLabel = 'Palco principal'): ReadinessCamera =>
  ({ id, label: `Câmera ${id}`, stageLabel, ever, live });

describe('deriveReadiness', () => {
  it('a draft asks to prepare; the send step is soft and does not block', () => {
    const r = deriveReadiness('DRAFT', [cam('1', false, false), cam('2', false, false)]);
    expect(r.next).toEqual({ kind: 'prepare' });
    expect(r.currentStep).toBe('prepared');
    expect(r.steps.map((s) => [s.key, s.done])).toEqual([['created', true], ['send', false], ['prepared', false], ['signal', false]]);
    expect(r.steps.find((s) => s.key === 'send')).toMatchObject({ soft: true, count: { n: 0, total: 2 } });
    expect(r.doneCount).toBe(1);
    expect(r.canUndo).toBe(true);
  });

  it('prepared with no camera receiving waits for the signal', () => {
    const r = deriveReadiness('READY', [cam('1', false, false)]);
    expect(r.next).toEqual({ kind: 'waiting' });
    expect(r.currentStep).toBe('signal');
    expect(r.steps.find((s) => s.key === 'send')?.soft).toBe(false);
    expect(r.canUndo).toBe(false);
  });

  it('prepared, one receiving and others that never sent: configure the first pending one', () => {
    const cams = [cam('1', true, true), cam('2', false, false), cam('3', false, false), cam('4', false, false)];
    const r = deriveReadiness('READY', cams);
    expect(r.next).toEqual({ kind: 'configure', camera: cams[1] });
    expect(r.currentStep).toBe('send');
    expect(r.everCount).toBe(1);
    expect(r.liveCount).toBe(1);
  });

  it('all sent once but not all receiving now: waiting n/N', () => {
    const r = deriveReadiness('READY', [cam('1', true, true), cam('2', true, false)]);
    expect(r.next).toEqual({ kind: 'waitingPartial', live: 1, total: 2 });
    expect(r.steps.find((s) => s.key === 'send')?.done).toBe(true);
  });

  it('all receiving: ready to start, every step done', () => {
    const r = deriveReadiness('READY', [cam('1', true, true), cam('2', true, true)]);
    expect(r.next).toEqual({ kind: 'start' });
    expect(r.doneCount).toBe(4);
  });

  it('a camera receiving now counts as sent even before firstSignalAt lands', () => {
    const r = deriveReadiness('READY', [cam('1', false, true)]);
    expect(r.everCount).toBe(1);
    expect(r.next).toEqual({ kind: 'start' });
  });

  it('a draft with an old signal can no longer be undone', () => {
    expect(deriveReadiness('DRAFT', [cam('1', true, false)]).canUndo).toBe(false);
  });

  it('a stream without cameras never reads as ready', () => {
    const r = deriveReadiness('READY', []);
    expect(r.next).toEqual({ kind: 'waiting' });
    expect(r.doneCount).toBe(2);
  });
});

describe('cameraBadge', () => {
  it('reads the camera state for the organizer', () => {
    expect(cameraBadge('DRAFT', { ever: false, live: false }, false)).toBe('notConfigured');
    expect(cameraBadge('READY', { ever: false, live: false }, false)).toBe('notConfigured');
    expect(cameraBadge('READY', { ever: false, live: false }, true)).toBe('notConfiguredWarn');
    expect(cameraBadge('READY', { ever: true, live: false }, true)).toBe('waiting');
    expect(cameraBadge('READY', { ever: true, live: true }, true)).toBe('receiving');
    expect(cameraBadge('LIVE', { ever: true, live: true, onAir: true }, true)).toBe('onAir');
    expect(cameraBadge('LIVE', { ever: true, live: true, onAir: false }, true)).toBe('receiving');
  });
});
