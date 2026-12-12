import { render, screen, within } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

vi.mock('next-intl', async () => {
  const { useTranslationsPt } = await import('@/shared/test-utils/next-intl-pt');
  return { useTranslations: useTranslationsPt };
});

import { PaymentMethodSelector } from './PaymentMethodSelector';
import type { PaymentMethod } from '../types/checkout.types';

// The API lists methods in its own order; the grid must not depend on it.
// The Asaas card reports provider 'ASAAS' at runtime, which the front enum does not list yet.
const apiOrder: PaymentMethod[] = [
  { id: 'APPLE_PAY', displayName: 'Apple Pay', type: 'APPLE_PAY', provider: 'STRIPE' },
  { id: 'ASAAS_CREDIT_CARD', displayName: 'Cartão de crédito', type: 'CREDIT_CARD', provider: 'ASAAS' as PaymentMethod['provider'] },
  { id: 'GOOGLE_PAY', displayName: 'Google Pay', type: 'GOOGLE_PAY', provider: 'STRIPE' },
  { id: 'DEBIT_CARD', displayName: 'Cartão de débito', type: 'DEBIT_CARD', provider: 'STRIPE' },
  { id: 'CREDIT_CARD', displayName: 'Cartão internacional', type: 'CREDIT_CARD', provider: 'STRIPE' },
  { id: 'ASAAS_PIX', displayName: 'Pix', type: 'PIX', provider: 'ASAAS' as PaymentMethod['provider'] },
];

function renderSelector() {
  render(<PaymentMethodSelector methods={apiOrder} selected={null} onChange={() => {}} />);
  return screen.getAllByRole('radio');
}

describe('PaymentMethodSelector', () => {
  it('lays the tiles out as Pix, credit, debit, international, Google Pay, Apple Pay', () => {
    const tiles = renderSelector();

    const names = tiles.map((tile) => tile.querySelector('strong')?.textContent);
    expect(names).toEqual([
      'Pix',
      'Cartão de crédito',
      'Cartão de débito',
      'Cartão internacional',
      'Google Pay',
      'Apple Pay',
    ]);
  });

  it('names each tile by its method, so the "Na hora" pill is not read first', () => {
    renderSelector();

    const pix = screen.getByRole('radio', { name: 'Pix' });
    expect(pix).toHaveAccessibleDescription(expect.stringContaining('Na hora'));
  });

  it('hints the Stripe card as issued abroad and the Asaas card as Visa, Master, Elo', () => {
    renderSelector();

    const international = screen.getByRole('radio', { name: /Cartão internacional/ });
    const credit = screen.getByRole('radio', { name: /Cartão de crédito/ });

    expect(within(international).getByText('Emitido fora do Brasil')).toBeInTheDocument();
    expect(within(credit).getByText('Visa, Master, Elo')).toBeInTheDocument();
  });
});
