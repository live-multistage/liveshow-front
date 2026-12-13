'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from '@live-show/design-system';
import type { AdminPayoutQueueItem, AdminPayoutResolution } from '@live-show/api-contracts';
import { useAuth } from '@/features/account';
import {
  useConfirmPayoutResolution,
  useDiscardPayoutResolution,
  useRegisterPayoutResolution,
} from '../mutations/custody-payout.mutations';
import { moneyExact } from '../utils/format';
import { adminPayoutErrorKey, formatQueueDate } from '../utils/payout-admin';
import tableStyles from './PlatformTable.module.scss';
import styles from './CustodyResolveDrawer.module.scss';

interface Props {
  item: AdminPayoutQueueItem;
  onClose: () => void;
}

// Side panel for one withdrawal: registers a resolution, or confirms one another admin registered.
export function CustodyResolveDrawer({ item, onClose }: Props) {
  const t = useTranslations('platformPayouts');
  const locale = useLocale();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent side="right" className={styles.drawer}>
        <DialogHeader>
          <p className={styles.eyebrow}>{t('drawerEyebrow')}</p>
          <DialogTitle>{item.organizationName}</DialogTitle>
          <DialogDescription>
            {t('drawerSummary', {
              amount: moneyExact(item.payout.amount),
              date: formatQueueDate(item.payout.createdAt, locale),
            })}
          </DialogDescription>
        </DialogHeader>

        {item.pendingResolution ? (
          <PendingResolution item={item} resolution={item.pendingResolution} onClose={onClose} />
        ) : (
          <ResolutionForm item={item} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface FormValues {
  outcome: 'SENT' | 'NOT_SENT';
  evidence: string;
  reason: string;
}

function ResolutionForm({ item, onClose }: { item: AdminPayoutQueueItem; onClose: () => void }) {
  const t = useTranslations('platformPayouts');
  const register = useRegisterPayoutResolution();
  const { control, handleSubmit } = useForm<FormValues>({
    defaultValues: { outcome: 'SENT', evidence: '', reason: '' },
  });

  const onSubmit = handleSubmit((values) =>
    register.mutate(
      {
        payoutId: item.payout.id,
        outcome: values.outcome,
        evidence: values.evidence.trim(),
        reason: values.reason.trim(),
      },
      {
        onSuccess: () => {
          toast.success(t('resolutionSuccess'));
          onClose();
        },
        onError: (error) => toast.error(t(adminPayoutErrorKey(error))),
      },
    ),
  );

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <p className={styles.statusLine}>
        {t('lastAsaasStatus')}: <span className={tableStyles.badge}>{item.lastAsaasStatus ?? '—'}</span>
      </p>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t('resultLabel')}</legend>
        <Controller
          name="outcome"
          control={control}
          render={({ field }) => (
            <div className={styles.options}>
              <label className={styles.option}>
                <input
                  type="radio"
                  name={field.name}
                  value="SENT"
                  checked={field.value === 'SENT'}
                  onChange={() => field.onChange('SENT')}
                />
                {t('outcomeSent')}
              </label>
              <label className={styles.option}>
                <input
                  type="radio"
                  name={field.name}
                  value="NOT_SENT"
                  checked={field.value === 'NOT_SENT'}
                  onChange={() => field.onChange('NOT_SENT')}
                />
                {t('outcomeNotSent')}
              </label>
            </div>
          )}
        />
      </fieldset>

      <Controller
        name="evidence"
        control={control}
        rules={{ validate: (value) => value.trim().length > 0 || 'requiredField' }}
        render={({ field, fieldState }) => (
          <div className={styles.field}>
            <Label htmlFor="resolve-evidence">{t('evidenceLabel')}</Label>
            <Input
              id="resolve-evidence"
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={t('evidencePlaceholder')}
              aria-invalid={fieldState.error ? true : undefined}
            />
            {fieldState.error && <p role="alert" className={styles.error}>{t('requiredField')}</p>}
          </div>
        )}
      />

      <Controller
        name="reason"
        control={control}
        rules={{ validate: (value) => value.trim().length > 0 || 'requiredField' }}
        render={({ field, fieldState }) => (
          <div className={styles.field}>
            <Label htmlFor="resolve-reason">{t('reasonLabel')}</Label>
            <Textarea
              id="resolve-reason"
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={t('reasonPlaceholder')}
              rows={3}
              error={fieldState.error ? t('requiredField') : undefined}
            />
          </div>
        )}
      />

      <p className={styles.note}>{t('resolveNote')}</p>

      <DialogFooter className={styles.footer}>
        <Button type="button" variant="outline" onClick={onClose} disabled={register.isPending}>
          {t('cancel')}
        </Button>
        <Button type="submit" disabled={register.isPending}>
          {t('registerResolution')}
        </Button>
      </DialogFooter>
    </form>
  );
}

function PendingResolution({
  item,
  resolution,
  onClose,
}: {
  item: AdminPayoutQueueItem;
  resolution: AdminPayoutResolution;
  onClose: () => void;
}) {
  const t = useTranslations('platformPayouts');
  const locale = useLocale();
  const { user } = useAuth();
  const confirm = useConfirmPayoutResolution();
  const discard = useDiscardPayoutResolution();
  const [errorKey, setErrorKey] = useState<'errorSameAdmin' | 'errorGeneric' | null>(null);

  // The API refuses confirm and discard by the admin who registered it with SAME_ADMIN;
  // disabling both here saves the round trip.
  const isSameAdmin = user?.id === resolution.byAdminId;
  const shownErrorKey = isSameAdmin ? 'errorSameAdmin' : errorKey;
  const busy = confirm.isPending || discard.isPending;

  const handleConfirm = () => {
    setErrorKey(null);
    confirm.mutate(item.payout.id, {
      onSuccess: () => {
        toast.success(t('confirmSuccess'));
        onClose();
      },
      onError: (error) => setErrorKey(adminPayoutErrorKey(error)),
    });
  };

  const handleDiscard = () => {
    setErrorKey(null);
    discard.mutate(item.payout.id, {
      onSuccess: () => {
        toast.success(t('discardSuccess'));
        onClose();
      },
      onError: (error) => setErrorKey(adminPayoutErrorKey(error)),
    });
  };

  return (
    <>
      <p>
        <span className={tableStyles.badgeAmber}>{t('awaitingSecondAdmin')}</span>
      </p>

      <dl className={styles.facts}>
        <div>
          <dt>{t('resultLabel')}</dt>
          <dd>{resolution.outcome === 'SENT' ? t('outcomeSent') : t('outcomeNotSent')}</dd>
        </div>
        <div>
          <dt>{t('pendingEvidence')}</dt>
          <dd>{resolution.evidence}</dd>
        </div>
        <div>
          <dt>{t('reasonLabel')}</dt>
          <dd>{resolution.reason}</dd>
        </div>
        <div>
          <dt>{t('registeredBy')}</dt>
          <dd>
            {resolution.byAdminId} · {formatQueueDate(resolution.at, locale)}
          </dd>
        </div>
      </dl>

      <p className={styles.note}>{t('pendingNote')}</p>

      {shownErrorKey && (
        <p role="alert" className={styles.error}>
          {t(shownErrorKey)}
        </p>
      )}

      <DialogFooter className={styles.footer}>
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
          {t('close')}
        </Button>
        <Button type="button" variant="outline" onClick={handleDiscard} disabled={isSameAdmin || busy}>
          {t('discardResolution')}
        </Button>
        <Button type="button" onClick={handleConfirm} disabled={isSameAdmin || busy}>
          {t('confirmResolution')}
        </Button>
      </DialogFooter>
    </>
  );
}
