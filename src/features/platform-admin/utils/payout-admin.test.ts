import { describe, it, expect } from 'vitest';
import { payoutAgeParts, formatQueueDate, adminPayoutErrorKey } from './payout-admin';

describe('payoutAgeParts', () => {
  it('shows minutes below one hour', () => {
    expect(payoutAgeParts(0)).toEqual({ key: 'ageMinutes', count: 0 });
    expect(payoutAgeParts(59)).toEqual({ key: 'ageMinutes', count: 59 });
  });

  it('switches to whole hours from 60 minutes', () => {
    expect(payoutAgeParts(60)).toEqual({ key: 'ageHours', count: 1 });
    expect(payoutAgeParts(1439)).toEqual({ key: 'ageHours', count: 23 });
  });

  it('switches to whole days from 24 hours', () => {
    expect(payoutAgeParts(1440)).toEqual({ key: 'ageDays', count: 1 });
    expect(payoutAgeParts(4320)).toEqual({ key: 'ageDays', count: 3 });
  });
});

describe('formatQueueDate', () => {
  it('formats day, short month and time in the active locale', () => {
    expect(formatQueueDate(new Date(2026, 11, 12, 14, 30).toISOString(), 'en-US')).toMatch(/Dec 12.*02:30/);
    expect(formatQueueDate(new Date(2026, 11, 12, 14, 30).toISOString(), 'pt-BR')).toMatch(/12 de dez.*14:30/);
  });

  it('pads single-digit hours and minutes', () => {
    expect(formatQueueDate(new Date(2026, 0, 3, 9, 5).toISOString(), 'pt-BR')).toMatch(/3 de jan.*09:05/);
  });
});

describe('adminPayoutErrorKey', () => {
  it('maps SAME_ADMIN to the same-admin copy', () => {
    expect(adminPayoutErrorKey({ code: 'SAME_ADMIN' })).toBe('errorSameAdmin');
  });

  it('maps each refusal of the admin contract to its own copy', () => {
    expect(adminPayoutErrorKey({ code: 'SELF_APPROVAL_FORBIDDEN' })).toBe('errorSelfApproval');
    expect(adminPayoutErrorKey({ code: 'RESOLUTION_CHANGED' })).toBe('errorResolutionChanged');
    expect(adminPayoutErrorKey({ code: 'PAYOUT_NOT_PENDING' })).toBe('errorNotPending');
    expect(adminPayoutErrorKey({ code: 'NO_RESOLUTION' })).toBe('errorNoResolution');
    expect(adminPayoutErrorKey({ code: 'NOT_RESOLVABLE' })).toBe('errorNotResolvable');
    expect(adminPayoutErrorKey({ code: 'TRANSFER_MAY_HAVE_LEFT' })).toBe('errorTransferMayHaveLeft');
    expect(adminPayoutErrorKey({ code: 'RESOLUTION_ALREADY_RECORDED' })).toBe('errorResolutionAlreadyRecorded');
    expect(adminPayoutErrorKey({ code: 'PAYMENT_SECRETS_UNAVAILABLE' })).toBe('errorPaymentSecretsUnavailable');
    expect(adminPayoutErrorKey({ code: 'PAYOUT_DESTINATION_NOT_FOUND' })).toBe('errorDestinationNotFound');
  });

  it('falls back to the generic copy for any other code or none', () => {
    expect(adminPayoutErrorKey({ code: 'NOT_FOUND' })).toBe('errorGeneric');
    expect(adminPayoutErrorKey({ code: 'constructor' })).toBe('errorGeneric');
    expect(adminPayoutErrorKey({})).toBe('errorGeneric');
  });
});
