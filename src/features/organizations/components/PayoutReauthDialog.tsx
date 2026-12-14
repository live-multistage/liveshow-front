'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useLocale, useTranslations } from 'next-intl';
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
} from '@live-show/design-system';
import type { PayoutDestinationChallenge, PixKeyType } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';
import { usePayoutDestinationChallenge, useSavePayoutDestination } from '../hooks/use-payout-destination';
import { payoutCodeSchema, payoutPasswordSchema } from '../schemas/payout-custody.schema';
import { normalizePixKey } from '../utils/pix-key';
import { formatPayoutDateTime } from '../utils/payout-dates';
import { payoutErrorKey, payoutErrorValues, pixKeySaveErrorKey } from '../utils/payout-error-keys';
import { PayoutAlert } from './PayoutCardFrame';
import styles from './PayoutReauthDialog.module.scss';
import cardStyles from './PayoutCard.module.scss';

export interface PixKeyDraft {
  pixKeyType: PixKeyType;
  pixKey: string;
}

interface Props {
  orgId: string;
  draft: PixKeyDraft;
  onClose: () => void;
  onSaved: () => void;
  // Key-level refusals belong on the key field, so the caller closes the dialog and shows them there.
  onRejected: (error: AppError) => void;
}

const RESEND_SECONDS = 60;
const KEY_REFUSAL_CODES: readonly string[] = ['PIX_KEY_INVALID', 'PIX_KEY_HOLDER_MISMATCH'];

// Two steps: the owner's password asks the API for a code e-mailed to the owner, then the code saves the key.
export function PayoutReauthDialog(props: Props) {
  return (
    <Dialog open onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent>
        <ReauthSteps {...props} />
      </DialogContent>
    </Dialog>
  );
}

function ReauthSteps({ orgId, draft, onClose, onSaved, onRejected }: Props) {
  const t = useTranslations('organizations');
  const locale = useLocale();
  const challengeRequest = usePayoutDestinationChallenge(orgId);
  const save = useSavePayoutDestination(orgId);
  const [challenge, setChallenge] = useState<PayoutDestinationChallenge | null>(null);
  const [password, setPassword] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState<AppError | null>(null);
  const counting = secondsLeft > 0;

  const passwordForm = useForm<z.input<typeof payoutPasswordSchema>>({
    resolver: zodResolver(payoutPasswordSchema),
    defaultValues: { password: '' },
  });
  const codeForm = useForm<z.input<typeof payoutCodeSchema>>({
    resolver: zodResolver(payoutCodeSchema),
    defaultValues: { code: '' },
  });

  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setSecondsLeft((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [counting]);

  async function requestCode(value: string) {
    setError(null);
    try {
      const issued = await challengeRequest.mutateAsync(value);
      setPassword(value);
      setChallenge(issued);
      setSecondsLeft(secondsUntil(issued.resendAvailableAt));
    } catch (failure) {
      setError(failure as AppError);
    }
  }

  function confirm({ code }: z.input<typeof payoutCodeSchema>) {
    if (!challenge) return;
    setError(null);
    save.mutate(
      {
        pixKeyType: draft.pixKeyType,
        pixKey: normalizePixKey(draft.pixKeyType, draft.pixKey),
        challengeId: challenge.challengeId,
        code: code ?? '',
      },
      {
        onSuccess: () => onSaved(),
        onError: (saveError) => {
          if (KEY_REFUSAL_CODES.includes(saveError.code ?? '')) {
            onRejected(saveError);
            return;
          }
          setError(saveError);
        },
      },
    );
  }

  if (!challenge) {
    const passwordError =
      passwordForm.formState.errors.password?.message ??
      (error?.code === 'INVALID_PASSWORD' ? payoutErrorKey(error) : null);
    return (
      <form
        key="password-step"
        noValidate
        onSubmit={passwordForm.handleSubmit((values) => requestCode(values.password ?? ''))}
      >
        <DialogHeader>
          <Steps active="password" />
          <DialogTitle>{t('payoutReauthTitle')}</DialogTitle>
          <DialogDescription>{t('payoutReauthPasswordDescription')}</DialogDescription>
        </DialogHeader>

        <div className={styles.body}>
          <div className={cardStyles.field}>
            <Label htmlFor="payout-password">{t('payoutReauthPasswordLabel')}</Label>
            <Controller
              name="password"
              control={passwordForm.control}
              render={({ field }) => (
                <Input
                  id="payout-password"
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(passwordError)}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            {passwordError && <p className={cardStyles.fieldError}>{t(passwordError)}</p>}
          </div>
          {error && error.code !== 'INVALID_PASSWORD' && (
            <PayoutAlert>
              {t(payoutErrorKey(error), payoutErrorValues(error, (iso) => formatPayoutDateTime(iso, locale)))}
              {error.code === 'PASSWORD_REQUIRED' && (
                <>
                  {' '}
                  <Link href="/forgot-password">{t('payoutErrorPasswordRequiredLink')}</Link>
                </>
              )}
            </PayoutAlert>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('payoutCancel')}
          </Button>
          <Button type="submit" disabled={challengeRequest.isPending}>
            {t('payoutContinue')}
          </Button>
        </DialogFooter>
      </form>
    );
  }

  const codeErrorKey = codeForm.formState.errors.code?.message ?? (error?.code === 'INVALID_CODE' ? payoutErrorKey(error) : null);
  const otherError = error && error.code !== 'INVALID_CODE' ? error : null;

  return (
    <form key="code-step" noValidate onSubmit={codeForm.handleSubmit(confirm)}>
      <DialogHeader>
        <Steps active="code" />
        <DialogTitle>{t('payoutReauthTitle')}</DialogTitle>
        <DialogDescription>{t('payoutReauthCodeDescription', { email: challenge.emailMasked })}</DialogDescription>
      </DialogHeader>

      <div className={styles.body}>
        <div className={cardStyles.field}>
          <Label htmlFor="payout-code">{t('payoutReauthCodeLabel')}</Label>
          <Controller
            name="code"
            control={codeForm.control}
            render={({ field }) => (
              <Input
                id="payout-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                aria-invalid={Boolean(codeErrorKey)}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value.replace(/\D/g, ''))}
                onBlur={field.onBlur}
              />
            )}
          />
          {codeErrorKey && <p className={cardStyles.fieldError}>{t(codeErrorKey)}</p>}
        </div>

        <Button
          type="button"
          variant="link"
          className={styles.resend}
          disabled={counting || challengeRequest.isPending}
          onClick={() => requestCode(password)}
        >
          {counting ? t('payoutReauthResend', { seconds: secondsLeft }) : t('payoutReauthResendNow')}
        </Button>

        {otherError && <PayoutAlert>
            {t(pixKeySaveErrorKey(otherError), payoutErrorValues(otherError, (iso) => formatPayoutDateTime(iso, locale)))}
          </PayoutAlert>}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => setChallenge(null)}>
          {t('payoutReauthBack')}
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {t('payoutReauthConfirm')}
        </Button>
      </DialogFooter>
    </form>
  );
}

function Steps({ active }: { active: 'password' | 'code' }) {
  const t = useTranslations('organizations');
  const locale = useLocale();
  return (
    <p className={styles.steps}>
      <span data-active={active === 'password'}>{t('payoutReauthStepPassword')}</span>
      <i aria-hidden />
      <span data-active={active === 'code'}>{t('payoutReauthStepCode')}</span>
    </p>
  );
}

// The server sends when a new code may be requested; the countdown never exceeds the contract's 60 s.
function secondsUntil(resendAvailableAt: string): number {
  const remainingMs = Date.parse(resendAvailableAt) - Date.now();
  if (Number.isNaN(remainingMs)) return RESEND_SECONDS;
  return Math.min(RESEND_SECONDS, Math.max(0, Math.ceil(remainingMs / 1000)));
}
