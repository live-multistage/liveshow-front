'use client';

import { useTranslations } from 'next-intl';
import { AlertTriangle, Layers } from 'lucide-react';
import { Chip } from '@live-show/design-system';
import type { LadderRule, TranscodeJobResponse } from '../types/stream.types';
import type { IngestModeStatus as Status } from '../utils/ingest-mode-status';
import { TranscodeModeNotice } from './TranscodeModeNotice';
import styles from './IngestSetupPanel.module.scss';

export const RULE_KEYS: Record<LadderRule, string> = {
  tracks: 'ruleTracks',
  codec: 'ruleCodec',
  profile: 'ruleProfile',
  height: 'ruleHeight',
  step: 'ruleStep',
  aspect: 'ruleAspect',
  fps: 'ruleFps',
  'gop-jitter': 'ruleGopJitter',
  gop: 'ruleGop',
  'keyframes-unmeasured': 'ruleKeyframesUnmeasured',
  'keyframes-misaligned': 'ruleKeyframesMisaligned',
  bitrate: 'ruleBitrate',
  'bitrate-total': 'ruleBitrateTotal',
  'rung-stalled': 'ruleRungStalled',
};

interface Props {
  status: Status;
  job: TranscodeJobResponse | null | undefined;
}

// The camera's "detected mode" line (edge-ladder, SDD §6.2). The encoder-fix
// notice from phase 1 (T3) still rides along when the server converts.
export function IngestModeStatus({ status, job }: Props) {
  const t = useTranslations('ingestSetup');

  if (status.kind === 'rejected' || status.kind === 'fallback') {
    const rejected = status.kind === 'rejected';
    return (
      <div className={`${styles.status} ${styles.statusWarn}`} role="status" aria-live="polite">
        <div className={styles.statusRow}>
          <span className={styles.statusLabel}>{t('modeDetected')}</span>
          <span className={`${styles.mode} ${styles.modeWarn}`}>
            <AlertTriangle size={12} aria-hidden /> {t(rejected ? 'modeRejected' : 'modeFallback')}
          </span>
        </div>
        <p className={styles.statusText}>
          <strong>{t(RULE_KEYS[status.rule] ?? 'ruleRungStalled')}</strong>{' '}
          {t(rejected ? 'modeRejectedFooter' : 'modeFallbackFooter')}
        </p>
      </div>
    );
  }

  if (status.kind === 'waiting') {
    return (
      <div className={styles.status} role="status" aria-live="polite">
        <div className={styles.statusRow}>
          <span className={styles.statusLabel}>{t('modeDetected')}</span>
          <span className={`${styles.mode} ${styles.modeNeutral}`}>{t('modeWaiting')}</span>
        </div>
        <p className={styles.statusText}>{t('modeWaitingText')}</p>
      </div>
    );
  }

  // kind is a union literal inside each variant, so === alone does not narrow.
  if (!('rungs' in status)) return null;
  const ladder = status.kind === 'ladder';
  const [title, text] = {
    ladder: ['modeLadder', 'modeLadderText'],
    converting: ['modeConverting', 'modeConvertingText'],
    single: ['modeSingle', 'modeSingleText'],
  }[status.kind];

  return (
    <div className={`${styles.status} ${ladder ? styles.statusOk : ''}`} role="status" aria-live="polite">
      <div className={styles.statusRow}>
        <span className={styles.statusLabel}>{t('modeDetected')}</span>
        <span className={`${styles.mode} ${ladder ? styles.modeOk : styles.modeNeutral}`}>
          {ladder && <Layers size={12} aria-hidden />} {t(title)}
        </span>
        {status.rungs.map((rung) => (
          <Chip key={rung} variant="tag" asChild>
            <span>{rung}</span>
          </Chip>
        ))}
      </div>
      <p className={styles.statusText}>{t(text)}</p>
      {job && <TranscodeModeNotice mode={job.mode} modeReason={job.modeReason} />}
    </div>
  );
}
