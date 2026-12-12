import type { PaymentMethod, PaymentOptionsResponse } from '../types/checkout.types';

export type PaymentChoice =
  | { provider: 'STRIPE' }
  | { provider: 'ASAAS'; method: 'PIX' | 'CREDIT_CARD' };

export function paymentChoiceOf(method: PaymentMethod): PaymentChoice {
  if (method.provider !== 'ASAAS') return { provider: 'STRIPE' };
  return { provider: 'ASAAS', method: method.type === 'PIX' ? 'PIX' : 'CREDIT_CARD' };
}

/**
 * Drops the Asaas methods the backend will not honor for this cart. Stripe
 * methods are always kept. Keeps input order: PaymentMethodSelector owns the
 * final layout, so ordering is not repeated here.
 *
 * `options` undefined (still loading or failed) hides every Asaas method, which
 * leaves the Stripe-only checkout of today.
 */
export function visiblePaymentMethods(
  methods: PaymentMethod[],
  options: PaymentOptionsResponse | undefined,
): PaymentMethod[] {
  return methods.filter((m) => {
    if (m.provider !== 'ASAAS') return true;
    if (!options) return false;
    return m.type === 'PIX' ? options.asaas.pix : options.asaas.card;
  });
}
