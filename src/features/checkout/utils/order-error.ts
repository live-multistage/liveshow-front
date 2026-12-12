/**
 * i18n keys (under `checkout`) for the Asaas-specific order errors. The
 * buyer-facing copy is deliberately one message for ASAAS_NOT_AVAILABLE, whatever
 * the reason (decision D1): the reason stays in logs and the organizer panel.
 */
export const ASAAS_ORDER_ERROR_KEYS: Record<string, string> = {
  ASAAS_NOT_AVAILABLE: 'errors.ASAAS_NOT_AVAILABLE',
  ASAAS_MARGIN_TOO_LOW: 'errors.ASAAS_MARGIN_TOO_LOW',
  TAX_DOCUMENT_REQUIRED: 'errors.TAX_DOCUMENT_REQUIRED',
  PENDING_PAYMENT_IN_PROGRESS: 'errors.PENDING_PAYMENT_IN_PROGRESS',
  PAYMENT_GATEWAY_ERROR: 'errors.PAYMENT_GATEWAY_ERROR',
};

// Codes where Asaas cannot take this cart but Stripe can. The other codes ask
// the buyer for something (CPF) or ask them to wait, so a switch would not help.
const STRIPE_FALLBACK_CODES = new Set(['ASAAS_NOT_AVAILABLE', 'ASAAS_MARGIN_TOO_LOW']);

export function canFallbackToStripe(code: string | null | undefined): boolean {
  return !!code && STRIPE_FALLBACK_CODES.has(code);
}
