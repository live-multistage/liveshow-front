'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Clock, Info, LoaderCircle } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@live-show/design-system';
import type { PayoutDestinationView } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';
import { formatPrice } from '@/features/events/utils/event-formatters';
import { useOrganizationLedger } from '../hooks/use-organization-ledger';
import {
  isAsyncPayoutResult,
  useWithdrawLedgerBalance,
  type WithdrawLedgerResult,
} from '../hooks/use-withdraw-ledger-balance';
import { PayoutAlert } from './PayoutCardFrame';
import { formatPayoutDateTime } from '../utils/payout-dates';
import { PIX_DAILY_CAP_BRL } from '../utils/pix-withdraw-availability';
import { PAYOUT_BALANCE_CHANGED_ERROR_KEY, payoutErrorKey } from '../utils/payout-error-keys';
import styles from './WithdrawDialog.module.scss';

interface Props {
  orgId: string;
  // The live ASAAS available balance: compared with the amount captured on open.
  available: number;
  destination: PayoutDestinationView;
  onClose: () => void;
}

interface AlertMessage {
  key: string;
  values?: Record<string, string>;
}

// Retrying cannot succeed for these: the amount is out of range or the account cannot withdraw, so confirm stays disabled.
const BLOCKING_CODES: readonly string[] = [
  'BELOW_MINIMUM',
  'DAILY_CAP_EXCEEDED',
  'ASAAS_CUSTODY_DISABLED',
  'ORGANIZATION_ON_HOLD',
  'PIX_PAYOUTS_DISABLED',
  'TAX_DOCUMENT_REQUIRED',
];

export function WithdrawDialog({ orgId, available, destination, onClose }: Props) {
  const t = useTranslations('organizations');
  const locale = useLocale();
  const withdraw = useWithdrawLedgerBalance(orgId);
  const ledger = useOrganizationLedger(orgId);
  const { refetch } = ledger;
  const [openedAmount] = useState(available);
  const [error, setError] = useState<AppError | null>(null);

  // The parent row reads the same ledger query, so refetching updates `available` for the open dialog.
  useEffect(() => {
    void refetch();
  }, [refetch]);

  const balanceChanged = available !== openedAmount;
  const confirmBlocked = BLOCKING_CODES.includes(error?.code ?? '');
  const alertMessage = messageFor(error, balanceChanged, destination, locale);

  function confirm() {
    setError(null);
    withdraw.mutate(
      { funding: 'ASAAS' },
      {
        onSuccess: (payout) => {
          toast.success(t(successToastKey(payout), { amount: formatPrice(acceptedAmount(payout, available)) }));
          onClose();
        },
        onError: (failure) => setError(failure),
      },
    );
  }

  function handleOpenChange(open: boolean) {
    if (!open && !withdraw.isPending) onClose();
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent aria-busy={withdraw.isPending || undefined}>
        <DialogHeader>
          <DialogTitle>{t('withdrawConfirmTitle')}</DialogTitle>
          <DialogDescription>
            {t('withdrawDialogDestination', {
              maskedKey: destination.maskedKey,
              holderName: destination.holderName,
            })}
          </DialogDescription>
        </DialogHeader>

        <div className={styles.body}>
          <span className={styles.label}>{t('withdrawDialogAvailableLabel')}</span>
          <strong className={styles.amount}>{formatPrice(available)}</strong>
          <p className={styles.note}>
            <Info size={16} aria-hidden />
            {t('withdrawDialogDailyCap')}
          </p>
          {available > PIX_DAILY_CAP_BRL && (
            <p className={styles.note}>
              <Info size={16} aria-hidden />
              {t('withdrawDialogPartialNotice')}
            </p>
          )}
          {destination.status === 'FIRST_PAYOUT_REVIEW' && (
            <div className={styles.review}>
              <Clock size={18} aria-hidden />
              <span>{t('withdrawDialogFirstPayoutReview')}</span>
            </div>
          )}
          {alertMessage && <PayoutAlert>{t(alertMessage.key, alertMessage.values)}</PayoutAlert>}
        </div>

        <DialogFooter className={styles.footer}>
          <Button variant="outline" onClick={onClose} disabled={withdraw.isPending}>
            {t('payoutCancel')}
          </Button>
          <Button onClick={confirm} disabled={withdraw.isPending || confirmBlocked}>
            {withdraw.isPending && <LoaderCircle size={16} aria-hidden className={styles.spin} />}
            {withdraw.isPending ? t('withdrawSending') : t('withdrawConfirmAction')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// The API may accept less than the balance (daily cap): the toast names the amount it answered with.
function acceptedAmount(result: WithdrawLedgerResult, fallback: number): number {
  return isAsyncPayoutResult(result) ? result.amount : fallback;
}

// RESERVED waits for the admin approval; APPROVED is already on its way to Asaas.
function successToastKey(result: WithdrawLedgerResult): string {
  const awaitsApproval = isAsyncPayoutResult(result) && result.status === 'RESERVED';
  return awaitsApproval ? 'withdrawAwaitingApprovalToast' : 'withdrawRequestedToast';
}

function messageFor(
  error: AppError | null,
  balanceChanged: boolean,
  destination: PayoutDestinationView,
  locale: string,
): AlertMessage | null {
  if (error) return serverMessage(error, destination, locale);
  if (balanceChanged) return { key: PAYOUT_BALANCE_CHANGED_ERROR_KEY };
  return null;
}

function serverMessage(error: AppError, destination: PayoutDestinationView, locale: string): AlertMessage {
  const key = payoutErrorKey(error);
  if (error.code !== 'DESTINATION_COOLDOWN') return { key };
  const date = destination.cooldownUntil ? formatPayoutDateTime(destination.cooldownUntil, locale) : '';
  return { key, values: { date } };
}
