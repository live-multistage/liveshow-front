'use client';

import { useState } from 'react';
import { AlertTriangle, ChevronDown, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Popover, PopoverContent, PopoverTrigger, Switch } from '@live-show/design-system';
import { useQuickCreateStreamMutation } from '../../mutations/guided.mutations';
import { QUICK_CREATE_LIMITS, type QuickCreateStreamResponse } from '../../types/stream.types';
import { Counter, Spinner } from './parts';
import styles from './Guided.module.scss';

interface Props {
  eventId: string;
  onCreated: (tree: QuickCreateStreamResponse, cameraCount: number) => void;
}

// Empty state of an event without a stream: one click creates Transmissão
// principal › Palco principal (or Palco 1…N) › Principal › Câmera 1…N in one
// atomic call. Failure means nothing was saved, so the button just retries.
export function QuickCreatePanel({ eventId, onCreated }: Props) {
  const t = useTranslations('streamsGuided');
  const [cameras, setCameras] = useState(1);
  const [multiStage, setMultiStage] = useState(false);
  const [stages, setStages] = useState(2);
  const create = useQuickCreateStreamMutation(eventId);

  const stageCount = multiStage ? stages : 1;
  const total = cameras * stageCount;
  const countLabel = t('cameras', { count: total });
  const hint = multiStage
    ? t('hintStages', { stages, n: cameras })
    : cameras > 1 ? t('hintMany', { n: cameras }) : t('hintOne');

  const submit = () =>
    create.mutate(
      { stages: stageCount, camerasPerStage: cameras },
      { onSuccess: (tree) => onCreated(tree, total) },
    );

  return (
    <section className={`${styles.card} ${styles.empty}`} aria-labelledby="quick-create-title">
      <div className={styles.emptyIcon}><Zap size={26} aria-hidden /></div>
      <h2 id="quick-create-title" className={styles.emptyTitle}>{t('emptyTitle')}</h2>
      <p className={styles.emptyText}>{t('emptyText', { count: total })}</p>
      {create.isError && (
        <div className={`${styles.alert} ${styles.aErr}`} role="alert">
          <AlertTriangle size={16} aria-hidden />
          <span>{t('createError')}</span>
        </div>
      )}
      {create.isPending ? (
        <button type="button" className={`${styles.btn} ${styles.btnP} ${styles.btnLg}`} disabled aria-busy="true">
          <Spinner /> {t('creating')}
        </button>
      ) : (
        <div className={styles.splitBtn}>
          <button type="button" className={`${styles.btn} ${styles.btnP} ${styles.btnLg}`} onClick={submit}>
            <Zap size={16} aria-hidden /> {create.isError ? t('retry') : t('createReady')}
          </button>
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" className={`${styles.btn} ${styles.btnP} ${styles.btnLg}`} aria-label={t('howManyAria', { label: countLabel })}>
                {countLabel} <ChevronDown size={14} aria-hidden />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className={styles.pop} aria-label={t('popTitle')}>
              <div className={styles.popRow}>
                <span className={styles.lbl}>{multiStage ? t('popCamerasPerStage') : t('popCameras')}</span>
                <Counter
                  value={cameras}
                  onChange={setCameras}
                  max={QUICK_CREATE_LIMITS.camerasPerStage}
                  label={t('popCameras')}
                  lessLabel={t('less', { what: t('popCameras').toLowerCase() })}
                  moreLabel={t('more', { what: t('popCameras').toLowerCase() })}
                />
              </div>
              <label className={styles.popRow}>
                <span>{t('popMultiStage')}</span>
                <Switch checked={multiStage} onCheckedChange={setMultiStage} />
              </label>
              {multiStage && (
                <div className={styles.popRow}>
                  <span className={styles.lbl}>{t('popStages')}</span>
                  <Counter
                    value={stages}
                    onChange={setStages}
                    min={2}
                    max={QUICK_CREATE_LIMITS.stages}
                    label={t('popStages')}
                    lessLabel={t('less', { what: t('popStages').toLowerCase() })}
                    moreLabel={t('more', { what: t('popStages').toLowerCase() })}
                  />
                </div>
              )}
              <span className={styles.note}>{t('popNote')}</span>
            </PopoverContent>
          </Popover>
        </div>
      )}
      <span className={styles.hint}>{hint}</span>
    </section>
  );
}
