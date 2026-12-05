'use client';

import { useTranslations } from 'next-intl';
import { useStreamLabels } from '@/features/streams/utils/stream-labels';
import styles from './TransmissionOfflineState.module.scss';

// Full-stage state for a granted transmission that is not on air yet.
export function TransmissionOfflineState({ title: rawTitle, position = 0 }: { title: string | null; position?: number }) {
  const t = useTranslations('player');
  const title = useStreamLabels().stream({ title: rawTitle, position });
  return (
    <div className={styles.root} role="status">
      <span className={styles.eyebrow}>{t('transmissionOffline')}</span>
      <h2 className={styles.title}>{t('transmissionNotStartedTitle')}</h2>
      <p className={styles.body}>{t('transmissionNotStartedBody', { title })}</p>
    </div>
  );
}
