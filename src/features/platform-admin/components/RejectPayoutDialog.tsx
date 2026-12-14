'use client';

import { useTranslations } from 'next-intl';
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
  Label,
  Textarea,
} from '@live-show/design-system';
import type { AdminPayoutQueueItem } from '@live-show/api-contracts';
import { useRejectCustodyPayout } from '../mutations/custody-payout.mutations';
import { moneyExact } from '../utils/format';
import { adminPayoutErrorKey } from '../utils/payout-admin';

interface Props {
  target: AdminPayoutQueueItem | null;
  onClose: () => void;
}

// The reason is what the organization reads, so it cannot be blank.
export function RejectPayoutDialog({ target, onClose }: Props) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>{target && <RejectForm key={target.payout.id} target={target} onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}

interface FormValues {
  reason: string;
}

function RejectForm({ target, onClose }: { target: AdminPayoutQueueItem; onClose: () => void }) {
  const t = useTranslations('platformPayouts');
  const reject = useRejectCustodyPayout();
  const { control, handleSubmit } = useForm<FormValues>({ defaultValues: { reason: '' } });

  const onSubmit = handleSubmit(({ reason }) =>
    reject.mutate(
      { payoutId: target.payout.id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(t('rejectSuccess'));
          onClose();
        },
        onError: (error) => toast.error(t(adminPayoutErrorKey(error))),
      },
    ),
  );

  return (
    <form onSubmit={onSubmit}>
      <DialogHeader>
        <DialogTitle>{t('rejectTitle')}</DialogTitle>
        <DialogDescription>
          {t('rejectDescription', {
            organization: target.organizationName,
            amount: moneyExact(target.payout.amount),
          })}
        </DialogDescription>
      </DialogHeader>

      <Controller
        name="reason"
        control={control}
        rules={{ validate: (value) => value.trim().length > 0 || 'reasonRequired' }}
        render={({ field, fieldState }) => (
          <div>
            <Label htmlFor="reject-reason">{t('rejectReasonLabel')}</Label>
            <Textarea
              id="reject-reason"
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              placeholder={t('rejectReasonPlaceholder')}
              rows={3}
              error={fieldState.error ? t('reasonRequired') : undefined}
            />
          </div>
        )}
      />

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={reject.isPending}>
          {t('cancel')}
        </Button>
        <Button type="submit" variant="destructive" disabled={reject.isPending}>
          {t('rejectConfirm')}
        </Button>
      </DialogFooter>
    </form>
  );
}
