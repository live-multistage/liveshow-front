import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import pt from '../../../../../shared/i18n-messages/pt.json';
import { AdPreview } from './AdPreview';

function renderPreview() {
  return render(
    <NextIntlClientProvider locale="pt" messages={pt}>
      <AdPreview />
    </NextIntlClientProvider>,
  );
}

describe('AdPreview', () => {
  it('puts the typed brand on the ad', () => {
    renderPreview();
    fireEvent.change(screen.getByLabelText('Escreva sua marca e veja o anúncio'), { target: { value: 'Padaria Sol' } });
    expect(screen.getByText('Padaria Sol')).toBeInTheDocument();
  });

  it('shows the placeholder brand on the ad while the field is empty', () => {
    renderPreview();
    expect(screen.getByText('Sua marca')).toBeInTheDocument();
  });

  it('limits the brand to 22 characters', () => {
    renderPreview();
    expect(screen.getByLabelText('Escreva sua marca e veja o anúncio')).toHaveAttribute('maxLength', '22');
  });

  it('changes the caption when another place is picked', () => {
    renderPreview();
    fireEvent.click(screen.getByRole('button', { name: 'Compra' }));
    expect(screen.getByRole('button', { name: 'Compra' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Enquanto a pessoa fecha o pedido.')).toBeInTheDocument();
  });

  it('keeps the illustration hidden from assistive tech, the caption live', () => {
    const { container } = renderPreview();
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent('Patrocinado');
    expect(container.querySelector('[aria-live="polite"]')).toHaveTextContent('Quando a pessoa pausa');
  });
});
