import { describe, it, expect } from 'vitest';
import {
  PAYOUT_ERROR_KEYS,
  PAYOUT_UNEXPECTED_ERROR_KEY,
  payoutErrorKey,
  payoutErrorValues,
  pixKeySaveErrorKey,
} from './payout-error-keys';

const CONTRACT_CODES = [
  'ASAAS_CUSTODY_DISABLED',
  'ORGANIZATION_ON_HOLD',
  'INVALID_PASSWORD',
  'PASSWORD_REQUIRED',
  'TAX_DOCUMENT_REQUIRED',
  'CHALLENGE_RATE_LIMITED',
  'INVALID_CODE',
  'CHALLENGE_EXPIRED',
  'PIX_KEY_INVALID',
  'PIX_KEY_HOLDER_MISMATCH',
  'TAX_DOCUMENT_INVALID',
  'TAX_DOCUMENT_LOCKED',
  'NO_PAYOUT_DESTINATION',
  'DESTINATION_COOLDOWN',
  'BELOW_MINIMUM',
  'DAILY_CAP_EXCEEDED',
  'PAYOUT_IN_PROGRESS',
  'NEGATIVE_BALANCE',
  'PIX_PAYOUTS_DISABLED',
];

describe('payout error keys', () => {
  it('maps every code of the contract to a distinct key', () => {
    expect(Object.keys(PAYOUT_ERROR_KEYS).sort()).toEqual([...CONTRACT_CODES].sort());
    expect(new Set(Object.values(PAYOUT_ERROR_KEYS)).size).toBe(CONTRACT_CODES.length);
  });

  it('returns the mapped key for a known code', () => {
    expect(payoutErrorKey({ code: 'DAILY_CAP_EXCEEDED' })).toBe('payoutErrorDailyCapExceeded');
  });

  it('falls back to the generic copy for unknown or missing codes', () => {
    expect(payoutErrorKey({ code: 'SOMETHING_NEW' })).toBe(PAYOUT_UNEXPECTED_ERROR_KEY);
    expect(payoutErrorKey({})).toBe(PAYOUT_UNEXPECTED_ERROR_KEY);
  });

  it('does not treat inherited object properties as codes', () => {
    expect(payoutErrorKey({ code: 'constructor' })).toBe(PAYOUT_UNEXPECTED_ERROR_KEY);
  });

  it('maps the custody gates to their own copy', () => {
    expect(payoutErrorKey({ code: 'ASAAS_CUSTODY_DISABLED' })).toBe('payoutErrorCustodyDisabled');
    expect(payoutErrorKey({ code: 'ORGANIZATION_ON_HOLD' })).toBe('payoutErrorOnHold');
  });

  it('words PAYOUT_IN_PROGRESS differently when the Pix key is being replaced', () => {
    expect(pixKeySaveErrorKey({ code: 'PAYOUT_IN_PROGRESS' })).toBe('payoutKeyErrorPayoutInProgress');
  });

  it('keeps the shared copy for every other code when saving the Pix key', () => {
    expect(pixKeySaveErrorKey({ code: 'INVALID_CODE' })).toBe('payoutErrorInvalidCode');
    expect(pixKeySaveErrorKey({ code: 'SOMETHING_NEW' })).toBe(PAYOUT_UNEXPECTED_ERROR_KEY);
  });
});

describe('payoutErrorValues', () => {
  const fmt = (iso: string) => `fmt:${iso}`;

  it('takes the release date from the message, over the key cooldown', () => {
    const error = { code: 'DESTINATION_COOLDOWN', message: 'The Pix key is in its waiting period until 2026-12-15T02:57:51.846Z' };
    expect(payoutErrorValues(error, fmt, '2026-12-01T00:00:00.000Z')).toEqual({ date: 'fmt:2026-12-15T02:57:51.846Z' });
  });

  it('falls back to the key cooldown when the message has no date', () => {
    expect(payoutErrorValues({ code: 'DESTINATION_COOLDOWN', message: 'wait' }, fmt, '2026-12-01T00:00:00.000Z')).toEqual({
      date: 'fmt:2026-12-01T00:00:00.000Z',
    });
  });

  it('has no values for other codes', () => {
    expect(payoutErrorValues({ code: 'BELOW_MINIMUM', message: '2026-12-15T02:57:51.846Z' }, fmt)).toBeUndefined();
  });
});
