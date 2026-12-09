'use client';

import { useTranslations } from 'next-intl';
import type { TranscodeMode, TranscodeStatus } from '../types/stream.types';
import styles from './StreamBuilder.module.scss';

interface Props {
  live: boolean;                 // ingest session present (publisher pushing)
  jobStatus?: TranscodeStatus;   // transcode job state, if any
  jobMode?: TranscodeMode;
}

export function SignalBadge({ live, jobStatus, jobMode }: Props) {
  const t = useTranslations('controlRoom');
  // Transcode failure is the loudest signal — show it first.
  if (jobStatus === 'FAILED') {
    return <span className={`${styles.signal} ${styles.signalError}`}>{t('transcodeFailed')}</span>;
  }
  if (!live) {
    return <span className={`${styles.signal} ${styles.signalIdle}`}>{t('noSignal')}</span>;
  }
  // edge-ladder copies every rung the encoder sends: nothing is transcoded.
  const label = () => {
    if (!jobStatus) return t('receivingSignal');
    if (jobStatus === 'RUNNING' && jobMode === 'edge-ladder') return t('jobRunningEdgeLadder');
    return t(`job${jobStatus}`);
  };
  return (
    <span className={`${styles.signal} ${styles.signalLive}`}>
      <span className={styles.signalDot} />
      {label()}
    </span>
  );
}
