'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Copy, Info } from 'lucide-react';
import { Button, SimpleCustomSelect } from '@live-show/design-system';
import { useObsMultitrackConfigQuery } from '../queries/ingest.queries';
import { useCopyToClipboard } from '../hooks/use-copy-to-clipboard';
import { maskPublishSecret } from '../utils/mask-publish-secret';
import { buildFfmpegReferenceCommand } from '../utils/ffmpeg-reference-command';
import type { CameraIngestResponse, IngestConnection, ObsMultitrackEncoder } from '../types/stream.types';
import { CopyField } from './CopyField';
import styles from './IngestSetupPanel.module.scss';

function CopyButton({ text, label, primary, disabled }: { text: string; label: string; primary?: boolean; disabled?: boolean }) {
  const t = useTranslations('ingestSetup');
  const { copied, copy } = useCopyToClipboard();
  const variant = primary ? styles.btnPrimary : styles.btnGhost;
  return (
    <Button
      type="button"
      variant={primary ? 'default' : 'outline'}
      size="sm"
      className={`${variant} ${copied ? styles.btnDone : ''}`}
      disabled={disabled}
      onClick={() => copy(text)}
    >
      {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />} {copied ? t('copied') : label}
    </Button>
  );
}

// Organizers on a Mac get the Apple VideoToolbox config first; everyone else
// x264, which runs on any machine.
function defaultEncoder(): ObsMultitrackEncoder {
  return typeof navigator !== 'undefined' && /Mac/i.test(navigator.userAgent) ? 'apple' : 'x264';
}

export function ObsMultitrackTab({ cameraId, rtmps }: { cameraId: string; rtmps: IngestConnection['rtmps'] }) {
  const t = useTranslations('ingestSetup');
  const [encoder, setEncoder] = useState<ObsMultitrackEncoder>(defaultEncoder);
  const config = useObsMultitrackConfigQuery(cameraId, encoder, Boolean(rtmps));

  if (!rtmps) return <div className={styles.tabPanel}><p className={styles.hint}>{t('obsUnavailable')}</p></div>;

  const json = config.data ? JSON.stringify(config.data, null, 2) : '';
  const encoders: { value: ObsMultitrackEncoder; label: string }[] = [
    { value: 'x264', label: t('encoderX264') },
    { value: 'nvenc', label: t('encoderNvenc') },
    { value: 'apple', label: t('encoderApple') },
  ];

  return (
    <div className={styles.tabPanel}>
      <p className={styles.req}><Info size={14} aria-hidden /> {t('obsRequirement')}</p>
      {/* The URL carries the path and the publish credentials; OBS's key field stays empty. */}
      <CopyField label={t('serverRtmps')} value={rtmps.url} displayValue={maskPublishSecret(rtmps.url)} />
      <p className={styles.hint}>{t('obsKeyBlank')}</p>
      <div className={styles.encoderRow}>
        <label className={styles.encoderField}>
          <span className={styles.groupLabel}>{t('encoder')}</span>
          <SimpleCustomSelect value={encoder} onValueChange={(v) => setEncoder(v as ObsMultitrackEncoder)} options={encoders} />
        </label>
        <CopyButton text={json} label={config.isLoading ? t('jsonLoading') : t('copyJson')} primary disabled={!json} />
      </div>
      {config.isError && <p className={styles.error} role="alert">{t('jsonError')}</p>}
      {json && (
        <details className={styles.details}>
          <summary>{t('showJson')}</summary>
          <pre className={styles.code}>{json}</pre>
        </details>
      )}
      <ol className={styles.steps}>
        {(['obsStep1', 'obsStep2', 'obsStep3'] as const).map((key, i) => (
          <li key={key} className={styles.step}>
            <span className={styles.stepNumber}>{i + 1}</span>
            <p>{t.rich(key, { b: (chunks) => <b>{chunks}</b> })}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function SrtSingleTab({ ingest }: { ingest: CameraIngestResponse }) {
  const t = useTranslations('ingestSetup');
  return (
    <div className={styles.tabPanel}>
      <CopyField label={t('serverSrt')} value={ingest.ingest.url} displayValue={maskPublishSecret(ingest.ingest.url)} />
      <CopyField label={t('streamKey')} value={ingest.streamKey} secret />
      <div>
        <span className={styles.groupLabel}>{t('presetTitle')}</span>
        <dl className={styles.preset}>
          <div className={styles.presetKey}><dt>{t('presetKeyframe')}</dt><dd>2 s</dd></div>
          <div><dt>{t('presetRateControl')}</dt><dd>CBR</dd></div>
          <div><dt>{t('presetBitrate')}</dt><dd>4500–6000 Kbps</dd></div>
          <div><dt>{t('presetProfile')}</dt><dd>high</dd></div>
          <div><dt>{t('presetLatency')}</dt><dd>{ingest.ingest.latency} ms</dd></div>
        </dl>
      </div>
      <p className={styles.hint}>{t('presetHint')}</p>
    </div>
  );
}

const RULES = ['rule1', 'rule2', 'rule3', 'rule4', 'rule5', 'rule6', 'rule7'] as const;

export function IntegratorTab({ ingest }: { ingest: CameraIngestResponse }) {
  const t = useTranslations('ingestSetup');
  const url = ingest.ingest.url;
  return (
    <div className={styles.tabPanel}>
      <p className={styles.hint}>{t('integratorIntro')}</p>
      <ul className={styles.rules}>
        {RULES.map((key, i) => (
          <li key={key}><span className={styles.ruleNumber}>{String(i + 1).padStart(2, '0')}</span>{t(key)}</li>
        ))}
      </ul>
      <CopyField label={t('serverSrt')} value={url} displayValue={maskPublishSecret(url)} />
      <div>
        <div className={styles.codeHead}>
          <span className={styles.groupLabel}>{t('referenceCommand')}</span>
          <CopyButton text={buildFfmpegReferenceCommand(url)} label={t('copyCommand')} />
        </div>
        <pre className={styles.code}>{buildFfmpegReferenceCommand(maskPublishSecret(url))}</pre>
      </div>
    </div>
  );
}
