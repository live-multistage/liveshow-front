'use client';

import { useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Clock, KeyRound, Plus } from 'lucide-react';
import { Button, Skeleton } from '@live-show/design-system';
import type { PayoutDestinationView } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';
import { usePayoutDestination } from '../hooks/use-payout-destination';
import { payoutErrorKey } from '../utils/payout-error-keys';
import { formatPayoutDateTime } from '../utils/payout-dates';
import { PayoutAlert, PayoutCardFrame, PayoutStatusPill } from './PayoutCardFrame';
import { PIX_KEY_TYPE_LABEL_KEYS, PixPayoutKeyForm } from './PixPayoutKeyForm';
import { PayoutReauthDialog, type PixKeyDraft } from './PayoutReauthDialog';
import styles from './PayoutCard.module.scss';

interface Props {
  orgId: string;
}

interface StatusCopy {
  tone: 'pend' | 'ok';
  pillKey: string;
  pillValues?: Record<string, string>;
  noteKey?: string;
  noteValues?: Record<string, string>;
}

// Saved key, or the form to register/replace one. The re-authentication dialog runs on top of the form.
export function PixPayoutDestinationCard({ orgId }: Props) {
  const t = useTranslations('organizations');
  const locale = useLocale();
  const { data: destination, isLoading, isError } = usePayoutDestination(orgId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PixKeyDraft | null>(null);
  const [keyErrorKey, setKeyErrorKey] = useState<string | null>(null);

  const frame = (body: ReactNode, status?: ReactNode) => (
    <PayoutCardFrame icon={<KeyRound size={18} aria-hidden />} title={t('payoutKeyTitle')} status={status}>
      {body}
    </PayoutCardFrame>
  );

  if (isLoading) return frame(<Skeleton className={styles.skeleton} aria-busy="true" />);
  if (isError) return frame(<PayoutAlert>{t('payoutSectionLoadError')}</PayoutAlert>);

  const dialog = draft && (
    <PayoutReauthDialog
      orgId={orgId}
      draft={draft}
      onClose={() => setDraft(null)}
      onSaved={() => {
        setDraft(null);
        setEditing(false);
        setKeyErrorKey(null);
      }}
      onRejected={(error: AppError) => {
        setDraft(null);
        setKeyErrorKey(payoutErrorKey(error));
      }}
    />
  );

  if (!destination && !editing) {
    return frame(
      <div className={styles.empty}>
        <span className={styles.emptyIcon}>
          <KeyRound size={22} aria-hidden />
        </span>
        <p>{t('payoutKeyEmpty')}</p>
        <Button type="button" onClick={() => setEditing(true)}>
          <Plus size={16} aria-hidden />
          {t('payoutKeyCreate')}
        </Button>
      </div>,
    );
  }

  if (editing || !destination) {
    return frame(
      <>
        <PixPayoutKeyForm
          serverErrorKey={keyErrorKey}
          onCancel={() => {
            setEditing(false);
            setKeyErrorKey(null);
          }}
          onContinue={(next) => {
            setKeyErrorKey(null);
            setDraft(next);
          }}
        />
        {dialog}
      </>,
    );
  }

  const copy = statusCopy(destination, locale);
  return frame(
    <>
      <dl className={styles.facts}>
        <div>
          <dt>{t('payoutKeyFactType')}</dt>
          <dd>{t(PIX_KEY_TYPE_LABEL_KEYS[destination.pixKeyType])}</dd>
        </div>
        <div>
          <dt>{t('payoutKeyFactKey')}</dt>
          <dd>{destination.maskedKey}</dd>
        </div>
        <div>
          <dt>{t('payoutKeyFactHolder')}</dt>
          <dd>{destination.holderName}</dd>
        </div>
      </dl>
      {copy.noteKey && (
        <p className={styles.note}>
          <Clock size={16} aria-hidden />
          <span>{t(copy.noteKey, copy.noteValues)}</span>
        </p>
      )}
      <div className={styles.actions}>
        <Button type="button" variant="outline" onClick={() => setEditing(true)}>
          {t('payoutKeyChange')}
        </Button>
      </div>
      {dialog}
    </>,
    <PayoutStatusPill tone={copy.tone} label={t(copy.pillKey, copy.pillValues)} />,
  );
}

function statusCopy(view: PayoutDestinationView, locale: string): StatusCopy {
  if (view.status === 'COOLDOWN' && view.cooldownUntil) {
    const date = formatPayoutDateTime(view.cooldownUntil, locale);
    return {
      tone: 'pend',
      pillKey: 'payoutKeyPillCooldown',
      pillValues: { date },
      noteKey: 'payoutKeyCooldownNote',
      noteValues: { date },
    };
  }
  if (view.status === 'FIRST_PAYOUT_REVIEW') {
    return {
      tone: 'pend',
      pillKey: 'payoutKeyPillFirstReview',
      noteKey: 'payoutKeyFirstReviewNote',
    };
  }
  return { tone: 'ok', pillKey: 'payoutKeyPillVerified' };
}
