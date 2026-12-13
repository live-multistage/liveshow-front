import { describe, it, expect } from 'vitest';
import { PAYOUT_ERROR_KEYS, PAYOUT_UNEXPECTED_ERROR_KEY, payoutErrorKey } from './payout-error-keys';

const CONTRACT_CODES = [
  'INVALID_PASSWORD',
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
  'SAME_ADMIN',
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
});
