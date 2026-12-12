import { describe, expect, it } from 'vitest';
import ptMessages from '../../../../shared/i18n-messages/pt.json';
import enMessages from '../../../../shared/i18n-messages/en.json';
import esMessages from '../../../../shared/i18n-messages/es.json';
import { ASAAS_ORDER_ERROR_KEYS, canFallbackToStripe } from './order-error';

const checkoutErrors = (messages: object) =>
  (messages as { checkout: { errors: Record<string, string> } }).checkout.errors;

describe('ASAAS_ORDER_ERROR_KEYS', () => {
  it('maps every Asaas error code to a checkout error key', () => {
    expect(ASAAS_ORDER_ERROR_KEYS).toEqual({
      ASAAS_NOT_AVAILABLE: 'errors.ASAAS_NOT_AVAILABLE',
      ASAAS_MARGIN_TOO_LOW: 'errors.ASAAS_MARGIN_TOO_LOW',
      TAX_DOCUMENT_REQUIRED: 'errors.TAX_DOCUMENT_REQUIRED',
      PENDING_PAYMENT_IN_PROGRESS: 'errors.PENDING_PAYMENT_IN_PROGRESS',
      PAYMENT_GATEWAY_ERROR: 'errors.PAYMENT_GATEWAY_ERROR',
    });
  });

  it.each([
    ['pt', ptMessages],
    ['en', enMessages],
    ['es', esMessages],
  ])('every mapped key exists in %s', (_locale, messages) => {
    const errors = checkoutErrors(messages);
    for (const key of Object.values(ASAAS_ORDER_ERROR_KEYS)) {
      expect(errors[key.replace(/^errors\./, '')], key).toEqual(expect.any(String));
    }
  });
});

describe('canFallbackToStripe', () => {
  it('is true when Asaas cannot take this order, so the buyer can pay with Stripe', () => {
    expect(canFallbackToStripe('ASAAS_NOT_AVAILABLE')).toBe(true);
    expect(canFallbackToStripe('ASAAS_MARGIN_TOO_LOW')).toBe(true);
  });

  it('is false for errors that Stripe would not fix', () => {
    expect(canFallbackToStripe('TAX_DOCUMENT_REQUIRED')).toBe(false);
    expect(canFallbackToStripe('PENDING_PAYMENT_IN_PROGRESS')).toBe(false);
    expect(canFallbackToStripe('PAYMENT_GATEWAY_ERROR')).toBe(false);
  });

  it('is false without a code', () => {
    expect(canFallbackToStripe(undefined)).toBe(false);
    expect(canFallbackToStripe(null)).toBe(false);
    expect(canFallbackToStripe('')).toBe(false);
  });
});
