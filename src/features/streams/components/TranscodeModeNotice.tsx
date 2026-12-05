'use client';

import { useTranslations } from 'next-intl';
import { AlertTriangle } from 'lucide-react';
import type { TranscodeMode, TranscodeModeReason } from '../types/stream.types';
import styles from './StreamBuilder.module.scss';

// Ladder reasons the organizer can fix in their encoder, mapped to the
// instruction. Config-side reasons (passthrough disabled, probe failure) are
// not theirs to act on, so they get no notice.
const FIXABLE_REASON_KEYS: Partial<Record<TranscodeModeReason, string>> = {
  gop: 'ladderReasonGop',
  'gop-jitter': 'ladderReasonGopJitter',
  profile: 'ladderReasonProfile',
  codec: 'ladderReasonCodec',
  height: 'ladderReasonHeight',
  bitrate: 'ladderReasonBitrate',
};

interface Props {
  mode: TranscodeMode | undefined;
  modeReason: TranscodeModeReason | null | undefined;
}

// A camera whose source cannot be stream-copied costs a full re-encode;
// tells the organizer which encoder setting brings it back to the cheap path.
export function TranscodeModeNotice({ mode, modeReason }: Props) {
  const t = useTranslations('controlRoom');
  if (mode !== 'ladder' || !modeReason) return null;
  const reasonKey = FIXABLE_REASON_KEYS[modeReason];
  if (!reasonKey) return null;
  return (
    <div className={styles.transcodeNotice} role="status">
      <AlertTriangle size={14} />
      <p>
        <strong>{t('ladderNoticeTitle')}</strong> {t(reasonKey)}
      </p>
    </div>
  );
}
