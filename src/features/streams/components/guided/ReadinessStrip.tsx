'use client';

import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, Check, ChevronDown, ChevronRight, Play, Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { StreamStatus } from '../../types/stream.types';
import type { NextStep, Readiness, ReadinessStep, ReadinessStepKey } from '../../utils/readiness';
import type { TreeCamera } from '../../queries/stream-tree.queries';
import { Spinner, StatusPill } from './parts';
import styles from './Guided.module.scss';

const NO_SIGNAL_HELP_MS = 30_000;

// True once `active` has held for `ms` (resets when it goes false).
function useHeldFor(active: boolean, ms: number) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    setHeld(false);
    if (!active) return;
    const id = setTimeout(() => setHeld(true), ms);
    return () => clearTimeout(id);
  }, [active, ms]);
  return held;
}

export interface ReadinessActions {
  prepare: () => void;
  preparing: boolean;
  start: () => void;
  starting: boolean;
  configure: (cameraId: string) => void;
  undo: () => void;
  undoing: boolean;
}

interface Props {
  status: StreamStatus;
  readiness: Readiness;
  cameras: TreeCamera[];
  multiStage: boolean;
  summary: string;
  mobile: boolean;
  actions: ReadinessActions;
  preview: ReactNode;
}

export function ReadinessStrip({ status, readiness, cameras, multiStage, summary, mobile, actions, preview }: Props) {
  const t = useTranslations('streamsGuided');
  const [openStep, setOpenStep] = useState<ReadinessStepKey | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { next, steps, currentStep, doneCount } = readiness;
  const ready = next.kind === 'start';
  const showNoSignalHelp = useHeldFor(status === 'READY' && readiness.liveCount === 0 && readiness.total > 0, NO_SIGNAL_HELP_MS);

  const camName = (c: { label: string; stageLabel: string }) => (multiStage ? `${c.label} · ${c.stageLabel}` : c.label);
  const stepTitle = (s: ReadinessStep) => t(`step${s.key}`);
  const curIdx = steps.findIndex((s) => s.key === currentStep);
  const cur = steps[curIdx];

  const stepButton = (s: ReadinessStep, i: number) => {
    const soft = s.soft && !s.done;
    const cls = [styles.rdyStep, s.done ? styles.stepDone : s.key === currentStep ? styles.stepCur : '', soft ? styles.stepSoft : '']
      .filter(Boolean).join(' ');
    return (
      <button
        type="button"
        className={cls}
        aria-expanded={openStep === s.key}
        aria-current={s.key === currentStep ? 'step' : undefined}
        title={soft ? t('softHint') : undefined}
        onClick={() => setOpenStep(openStep === s.key ? null : s.key)}
      >
        <span className={styles.mk} aria-hidden>{s.done ? <Check size={11} /> : i + 1}</span>
        {stepTitle(s)}
        {s.count && <span className={styles.ct}>{s.count.n}/{s.count.total}</span>}
        {soft && <span className={styles.srOnly}>{t('softHint')}</span>}
      </button>
    );
  };

  const nextButton = (full: boolean) => <NextButton next={next} full={full} camName={camName} actions={actions} />;

  return (
    <>
      {mobile ? (
        <div className={`${styles.rdy} ${styles.rdyM} ${ready ? styles.rdyOk : ''}`}>
          <button type="button" className={styles.rdyTop} aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)}>
            <span className={styles.rdyTopText}>
              <span className={styles.lbl}>{ready ? t('allReady') : t('mobileStep', { k: curIdx + 1 })}</span>
              <b>{ready ? t('readyToStream') : `${stepTitle(cur)}${cur.count ? ` ${cur.count.n}/${cur.count.total}` : ''}`}</b>
            </span>
            {mobileOpen ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
          </button>
          <div className={`${styles.bar} ${ready ? styles.barOk : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={doneCount} aria-label={t('readinessAria')}>
            <i style={{ width: `${(doneCount / 4) * 100}%` }} />
          </div>
          {mobileOpen && (
            <ol className={styles.rdyList}>
              {steps.map((s, i) => <li key={s.key}>{stepButton(s, i)}</li>)}
            </ol>
          )}
        </div>
      ) : (
        <div className={`${styles.rdy} ${ready ? styles.rdyOk : ''}`}>
          <ol className={styles.rdySteps} aria-label={t('readinessAria')}>
            {steps.map((s, i) => (
              <Fragment key={s.key}>
                {i > 0 && <li className={styles.rdySep} aria-hidden>›</li>}
                <li>{stepButton(s, i)}</li>
              </Fragment>
            ))}
          </ol>
          <div className={styles.rdyEnd}>
            {ready && <b className={styles.rdyOkText}>{t('readyToStream')}</b>}
            {nextButton(false)}
          </div>
        </div>
      )}
      {!mobile && next.kind === 'prepare' && <p className={styles.rdyHint}>{t('prepareHint')}</p>}
      {openStep && (
        <div className={styles.rdyPanel}>
          <StepPanel
            step={openStep}
            status={status}
            readiness={readiness}
            cameras={cameras}
            camName={camName}
            summary={summary}
            actions={actions}
            preview={preview}
            showNoSignalHelp={showNoSignalHelp}
          />
        </div>
      )}
      {!openStep && showNoSignalHelp && (
        <div className={`${styles.alert} ${styles.aWarn}`} role="status">
          <AlertTriangle size={16} aria-hidden />
          <span>{t('noSignalHelp')}</span>
        </div>
      )}
      {mobile && <div className={styles.dock}>{nextButton(true)}</div>}
    </>
  );
}

function NextButton({ next, full, camName, actions }: {
  next: NextStep;
  full: boolean;
  camName: (c: { label: string; stageLabel: string }) => string;
  actions: ReadinessActions;
}) {
  const t = useTranslations('streamsGuided');
  const size = full ? `${styles.btnLg} ${styles.wFull}` : '';
  if (next.kind === 'waiting' || next.kind === 'waitingPartial') {
    return (
      <button type="button" className={`${styles.btn} ${styles.btnG} ${size}`} disabled aria-live="polite">
        <Spinner />
        {next.kind === 'waiting' ? t('nextWaiting') : t('nextWaitingPartial', { n: next.live, total: next.total })}
      </button>
    );
  }
  if (next.kind === 'prepare') {
    return (
      <button type="button" className={`${styles.btn} ${styles.btnP} ${size}`} onClick={actions.prepare} disabled={actions.preparing} aria-busy={actions.preparing}>
        {actions.preparing && <Spinner />} {t('nextPrepare')}
      </button>
    );
  }
  if (next.kind === 'configure') {
    return (
      <button type="button" className={`${styles.btn} ${styles.btnP} ${size}`} onClick={() => actions.configure(next.camera.id)}>
        <Send size={13} aria-hidden /> {t('nextConfigure', { camera: camName(next.camera) })}
      </button>
    );
  }
  return (
    <button type="button" className={`${styles.btn} ${styles.btnP} ${size}`} onClick={actions.start} disabled={actions.starting} aria-busy={actions.starting}>
      {actions.starting ? <Spinner /> : <Play size={13} aria-hidden />} {t('nextStart')}
    </button>
  );
}

function StepPanel({ step, status, readiness, cameras, camName, summary, actions, preview, showNoSignalHelp }: {
  step: ReadinessStepKey;
  status: StreamStatus;
  readiness: Readiness;
  cameras: TreeCamera[];
  camName: (c: TreeCamera) => string;
  summary: string;
  actions: ReadinessActions;
  preview: ReactNode;
  showNoSignalHelp: boolean;
}) {
  const t = useTranslations('streamsGuided');
  const dot = (c: TreeCamera) => <span className={`${styles.camDot} ${c.live ? styles.camDotOn : ''}`} aria-hidden />;

  if (step === 'created') {
    return (
      <>
        <h4 className={styles.rdyPanelTitle}>{t('createdTitle')}</h4>
        <span className={styles.note}>{t('createdText', { summary })}</span>
        {readiness.canUndo ? (
          <>
            <button type="button" className={`${styles.btn} ${styles.btnG} ${styles.btnSm}`} onClick={actions.undo} disabled={actions.undoing} aria-busy={actions.undoing}>
              {actions.undoing && <Spinner />} {t('undoCreation')}
            </button>
            <span className={styles.note}>{t('undoCreationHint')}</span>
          </>
        ) : (
          <span className={styles.note}>{t('undoGone')}</span>
        )}
      </>
    );
  }

  if (step === 'send') {
    return (
      <>
        <h4 className={styles.rdyPanelTitle}>{t('sendTitle', { n: readiness.everCount, total: readiness.total })}</h4>
        <span className={styles.note}>
          {t('sendText')}{status === 'DRAFT' ? ` ${t('sendDraft')}` : ''}
        </span>
        <ul className={styles.ckCamList}>
          {cameras.map((c) => (
            <li key={c.camera.id} className={styles.ckCam}>
              {dot(c)}
              <span>{camName(c)}</span>
              {c.ever ? (
                <StatusPill kind="ok">{t('configured')}</StatusPill>
              ) : (
                <button type="button" className={`${styles.btn} ${styles.btnG} ${styles.btnSm}`} onClick={() => actions.configure(c.camera.id)}>
                  <Send size={12} aria-hidden /> {t('configureSend')}
                </button>
              )}
            </li>
          ))}
        </ul>
      </>
    );
  }

  if (step === 'prepared') {
    return status === 'DRAFT' ? (
      <>
        <h4 className={styles.rdyPanelTitle}>{t('prepTitle')}</h4>
        <span className={styles.note}>{t('prepText')}</span>
        <button type="button" className={`${styles.btn} ${styles.btnP} ${styles.btnSm}`} onClick={actions.prepare} disabled={actions.preparing} aria-busy={actions.preparing}>
          {actions.preparing && <Spinner />} {t('nextPrepare')}
        </button>
      </>
    ) : (
      <div className={`${styles.alert} ${styles.aOk}`}>
        <Check size={14} aria-hidden />
        <span>{t('preparedOk')}</span>
      </div>
    );
  }

  return (
    <>
      <h4 className={styles.rdyPanelTitle}>{t('signalTitle', { n: readiness.liveCount, total: readiness.total })}</h4>
      {status === 'DRAFT' ? (
        <span className={styles.note}>{t('signalDraft')}</span>
      ) : (
        <>
          {preview}
          {showNoSignalHelp && (
            <div className={`${styles.alert} ${styles.aWarn}`} role="status">
              <AlertTriangle size={16} aria-hidden />
              <span>{t('noSignalHelp')}</span>
            </div>
          )}
          <ul className={styles.ckCamList}>
            {cameras.map((c) => (
              <li key={c.camera.id} className={styles.ckCam}>
                {dot(c)}
                <span>{camName(c)}</span>
                {c.live ? <StatusPill kind="ok">{t('chipReceiving')}</StatusPill> : <StatusPill kind="draft">{t('chipWaiting')}</StatusPill>}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
