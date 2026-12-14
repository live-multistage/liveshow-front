import type { PayoutErrorCode } from '@live-show/api-contracts';
import type { AppError } from '@/lib/http/errors';

// Every error code of the custody contract → i18n key under `organizations`.
// Typed as a full Record so a new contract code fails to compile until it is mapped.
export const PAYOUT_ERROR_KEYS: Record<PayoutErrorCode, string> = {
  INVALID_PASSWORD: 'payoutErrorInvalidPassword',
  PASSWORD_REQUIRED: 'payoutErrorPasswordRequired',
  TAX_DOCUMENT_REQUIRED: 'payoutErrorTaxDocumentRequired',
  CHALLENGE_RATE_LIMITED: 'payoutErrorChallengeRateLimited',
  INVALID_CODE: 'payoutErrorInvalidCode',
  CHALLENGE_EXPIRED: 'payoutErrorChallengeExpired',
  PIX_KEY_INVALID: 'payoutErrorPixKeyInvalid',
  PIX_KEY_HOLDER_MISMATCH: 'payoutErrorPixKeyHolderMismatch',
  TAX_DOCUMENT_INVALID: 'payoutErrorTaxDocumentInvalid',
  TAX_DOCUMENT_LOCKED: 'payoutErrorTaxDocumentLocked',
  NO_PAYOUT_DESTINATION: 'payoutErrorNoDestination',
  DESTINATION_COOLDOWN: 'payoutErrorDestinationCooldown',
  BELOW_MINIMUM: 'payoutErrorBelowMinimum',
  DAILY_CAP_EXCEEDED: 'payoutErrorDailyCapExceeded',
  PAYOUT_IN_PROGRESS: 'payoutErrorPayoutInProgress',
  NEGATIVE_BALANCE: 'payoutErrorNegativeBalance',
  PIX_PAYOUTS_DISABLED: 'payoutErrorPixPayoutsDisabled',
  ASAAS_CUSTODY_DISABLED: 'payoutErrorCustodyDisabled',
  ORGANIZATION_ON_HOLD: 'payoutErrorOnHold',
};

export const PAYOUT_UNEXPECTED_ERROR_KEY = 'payoutErrorUnexpected';

// Client-side only: the amount was captured when the withdraw dialog opened and the live balance no longer covers it.
export const PAYOUT_BALANCE_CHANGED_ERROR_KEY = 'payoutErrorBalanceChanged';

// Same code as the withdraw, different sentence: replacing the key while a withdraw is in flight.
export const PIX_KEY_PAYOUT_IN_PROGRESS_ERROR_KEY = 'payoutKeyErrorPayoutInProgress';

export function isPayoutErrorCode(code: string | undefined): code is PayoutErrorCode {
  return code !== undefined && Object.prototype.hasOwnProperty.call(PAYOUT_ERROR_KEYS, code);
}

/** i18n key for a failed custody request; unknown codes fall back to the generic copy. */
export function payoutErrorKey(error: Pick<AppError, 'code'>): string {
  return isPayoutErrorCode(error.code) ? PAYOUT_ERROR_KEYS[error.code] : PAYOUT_UNEXPECTED_ERROR_KEY;
}

/** i18n key for a refused PUT of the Pix key (the key form is the context, not the withdraw). */
export function pixKeySaveErrorKey(error: Pick<AppError, 'code'>): string {
  if (error.code === 'PAYOUT_IN_PROGRESS') return PIX_KEY_PAYOUT_IN_PROGRESS_ERROR_KEY;
  return payoutErrorKey(error);
}

const ISO_INSTANT = /\d{4}-\d{2}-\d{2}T[\d:.]+Z/;

/**
 * ICU values for a payout error message. DESTINATION_COOLDOWN carries its release date in
 * `message` (contract): it may come from the key or from a password/e-mail change, so the
 * key's own `cooldownUntil` is only a fallback.
 */
export function payoutErrorValues(
  error: Pick<AppError, 'code' | 'message'>,
  formatDate: (iso: string) => string,
  fallbackIso?: string | null,
): { date: string } | undefined {
  if (error.code !== 'DESTINATION_COOLDOWN') return undefined;
  const iso = error.message?.match(ISO_INSTANT)?.[0] ?? fallbackIso;
  return { date: iso ? formatDate(iso) : '' };
}
