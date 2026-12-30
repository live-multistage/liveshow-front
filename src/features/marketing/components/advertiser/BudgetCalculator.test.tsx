import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import pt from '../../../../../shared/i18n-messages/pt.json';
import { BudgetCalculator } from './BudgetCalculator';

function renderBudget() {
  return render(
    <NextIntlClientProvider locale="pt" messages={pt}>
      <BudgetCalculator />
    </NextIntlClientProvider>,
  );
}

describe('BudgetCalculator', () => {
  it('starts with R$ 200 at R$ 0,70 a click: 285 clicks', () => {
    renderBudget();
    expect(screen.getByText('285')).toBeInTheDocument();
  });

  it('counts views per thousand when CPM is picked', () => {
    renderBudget();
    fireEvent.click(screen.getByRole('button', { name: /Mil exibições/ }));
    expect(screen.getByRole('button', { name: /Mil exibições/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('14.285')).toBeInTheDocument();
  });

  it('recomputes when the balance changes', () => {
    const { container } = renderBudget();
    fireEvent.change(container.querySelector('#budget-balance') as HTMLInputElement, { target: { value: '50000' } });
    expect(screen.getByText('714')).toBeInTheDocument();
  });

  it('recomputes when the bid changes', () => {
    const { container } = renderBudget();
    fireEvent.change(container.querySelector('#budget-bid') as HTMLInputElement, { target: { value: '100' } });
    expect(screen.getByText('200')).toBeInTheDocument();
  });
});
