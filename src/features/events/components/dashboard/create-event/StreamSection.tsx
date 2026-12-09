'use client';

import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useWatch } from 'react-hook-form';
import { EventStreamSetup } from '@/features/streams';
import { VodUploadCard } from '../../VodUploadCard/VodUploadCard';
import type { StreamSectionProps } from './types';
import styles from './StreamSection.module.scss';

type LatencyMode = 'STANDARD' | 'LOW';

const DELAY_OPTIONS: Array<{ value: LatencyMode; label: string; hint: string }> = [
  { value: 'STANDARD', label: 'delayStandard', hint: 'delayStandardHint' },
  { value: 'LOW', label: 'delayLow', hint: 'delayLowHint' },
];

// Streams and the VOD upload hang off a saved event, so the section stays
// locked until the first "Salvar rascunho".
export function StreamSection({
  savedEvent, format, lowLatencyEnabled, control, setValue, onLatencyChange, onReadyChange,
}: StreamSectionProps) {
  const t = useTranslations('createEventPage.stream');
  const latencyMode = useWatch({ control, name: 'latencyMode' });
  const isVod = format === 'VOD';

  if (!savedEvent) {
    return (
      <div className={styles.locked}>
        <Lock size={18} aria-hidden className={styles.lockIcon} />
        <div>
          <p className={styles.lockedTitle}>{isVod ? t('lockedVod') : t('locked')}</p>
          {!isVod && <p className={styles.hint}>{t('lockedNote')}</p>}
        </div>
      </div>
    );
  }

  if (isVod) {
    return (
      <div className={styles.section}>
        <div>
          <p className={styles.title}>{t('vodTitle')}</p>
          <p className={styles.hint}>{t('vodHint')}</p>
        </div>
        <VodUploadCard eventId={savedEvent.id} />
      </div>
    );
  }

  const chooseLatency = (mode: LatencyMode) => {
    setValue('latencyMode', mode, { shouldDirty: true });
    onLatencyChange(mode);
  };
  const activeHint = DELAY_OPTIONS.find((o) => o.value === latencyMode)?.hint;

  return (
    <div className={styles.section}>
      {lowLatencyEnabled && (
        <div className={styles.delay}>
          <span id="stream-delay-label" className={styles.label}>{t('delay')}</span>
          <div role="radiogroup" aria-labelledby="stream-delay-label" className={styles.segmented}>
            {DELAY_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={latencyMode === option.value}
                className={styles.segment}
                onClick={() => chooseLatency(option.value)}
              >
                {t(option.label)}
              </button>
            ))}
          </div>
          {activeHint && <p className={styles.hint}>{t(activeHint)}</p>}
        </div>
      )}
      <EventStreamSetup
        eventId={savedEvent.id}
        organizationId={savedEvent.organizationId}
        eventTitle={savedEvent.title}
        onReadyChange={onReadyChange}
      />
    </div>
  );
}
