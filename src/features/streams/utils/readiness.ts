import type { StreamStatus } from '../types/stream.types';

// Readiness of a stream for the guided creation (option D), derived only from
// server state: the stream status, whether each camera ever sent a signal
// (firstSignalAt) and whether it is sending now (feed ingest `live`).
//
// "Envio configurado" counts on the first signal, and the server only accepts
// a signal after Preparar — so in a draft that step cannot move. It is a soft
// step that never blocks: the next step of a draft is always Preparar.

export interface ReadinessCamera {
  id: string;
  feedId?: string;
  label: string;
  stageLabel: string;
  // Sent a signal at least once (firstSignalAt, or receiving right now).
  ever: boolean;
  live: boolean;
}

export type ReadinessStepKey = 'created' | 'send' | 'prepared' | 'signal';

export interface ReadinessStep {
  key: ReadinessStepKey;
  done: boolean;
  soft: boolean;
  count?: { n: number; total: number };
}

export type NextStep =
  | { kind: 'prepare' }
  | { kind: 'waiting' }
  | { kind: 'configure'; camera: ReadinessCamera }
  | { kind: 'waitingPartial'; live: number; total: number }
  | { kind: 'start' };

export interface Readiness {
  steps: ReadinessStep[];
  doneCount: number;
  next: NextStep;
  currentStep: ReadinessStepKey;
  canUndo: boolean;
  everCount: number;
  liveCount: number;
  total: number;
}

const STEP_OF: Record<NextStep['kind'], ReadinessStepKey> = {
  prepare: 'prepared',
  waiting: 'signal',
  configure: 'send',
  waitingPartial: 'signal',
  start: 'signal',
};

function nextStep(status: StreamStatus, cameras: ReadinessCamera[], liveCount: number): NextStep {
  if (status === 'DRAFT') return { kind: 'prepare' };
  const total = cameras.length;
  if (total === 0 || liveCount === 0) return { kind: 'waiting' };
  if (liveCount === total) return { kind: 'start' };
  const pending = cameras.find((c) => !c.ever && !c.live);
  if (pending) return { kind: 'configure', camera: pending };
  return { kind: 'waitingPartial', live: liveCount, total };
}

export function deriveReadiness(status: StreamStatus, cameras: ReadinessCamera[]): Readiness {
  const total = cameras.length;
  const everCount = cameras.filter((c) => c.ever || c.live).length;
  const liveCount = cameras.filter((c) => c.live).length;
  const steps: ReadinessStep[] = [
    { key: 'created', done: true, soft: false },
    { key: 'send', done: total > 0 && everCount === total, soft: status === 'DRAFT', count: { n: everCount, total } },
    { key: 'prepared', done: status !== 'DRAFT', soft: false },
    { key: 'signal', done: total > 0 && liveCount === total, soft: false, count: { n: liveCount, total } },
  ];
  const next = nextStep(status, cameras, liveCount);
  return {
    steps,
    doneCount: steps.filter((s) => s.done).length,
    next,
    currentStep: STEP_OF[next.kind],
    canUndo: status === 'DRAFT' && everCount === 0,
    everCount,
    liveCount,
    total,
  };
}

export type CameraBadge = 'notConfigured' | 'notConfiguredWarn' | 'waiting' | 'receiving' | 'onAir';

// anyEver: another camera of the stream already sent a signal — a camera that
// never did then turns yellow instead of neutral.
export function cameraBadge(
  status: StreamStatus,
  cam: { ever: boolean; live: boolean; onAir?: boolean },
  anyEver: boolean,
): CameraBadge {
  if (status === 'LIVE' && cam.onAir) return 'onAir';
  if (cam.live) return 'receiving';
  if (cam.ever) return 'waiting';
  return status !== 'DRAFT' && anyEver ? 'notConfiguredWarn' : 'notConfigured';
}
