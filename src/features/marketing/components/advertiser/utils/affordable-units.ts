export type BillingModel = 'CPC' | 'CPM';

/**
 * How many clicks (CPC) or views (CPM, priced per thousand) the balance pays for.
 * Integer centavos on purpose: float division loses units at the edges of the range.
 */
export function affordableUnits({
  balanceCents,
  bidCents,
  model,
}: {
  balanceCents: number;
  bidCents: number;
  model: BillingModel;
}): number {
  if (model === 'CPM') return Math.floor((balanceCents * 1000) / bidCents);
  return Math.floor(balanceCents / bidCents);
}
