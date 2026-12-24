vi.mock('next-intl', async () => {
  const { useTranslationsPt } = await import('@/shared/test-utils/next-intl-pt');
  return { useTranslations: useTranslationsPt };
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PixPaymentPanel, type PixPanelState } from './PixPaymentPanel';
import type { PixQrAction } from '../types/checkout.types';

function actionExpiringIn(ms: number): PixQrAction {
  return {
    type: 'QR_CODE',
    qrCodeImage: 'aW1n',
    copyPaste: '00020126-pix-code',
    expiresAt: new Date(Date.now() + ms).toISOString(),
    externalReference: 'ext-1',
  };
}

function mockClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
}

function renderPanel(state: PixPanelState, onRetry = vi.fn(), orderExpiresAt: string | null = null) {
  render(
    <PixPaymentPanel
      state={state}
      amountLabel="R$ 100,00"
      orderCode="A7F3"
      orderExpiresAt={orderExpiresAt}
      onRetry={onRetry}
    />,
  );
  return { onRetry };
}

describe('PixPaymentPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockClipboard(vi.fn().mockResolvedValue(undefined));
  });

  it('shows the total and order code while the code is generated', () => {
    renderPanel({ kind: 'loading' });

    expect(screen.getByRole('heading', { name: 'Pague com Pix' })).toBeInTheDocument();
    expect(screen.getByText('Pedido #A7F3')).toBeInTheDocument();
    expect(screen.getByText('R$ 100,00')).toBeInTheDocument();
    expect(screen.getByText('Gerando código Pix…')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows the QR, the copy button and the countdown when ready', () => {
    renderPanel({ kind: 'ready', action: actionExpiringIn(10 * 60_000) });

    expect(screen.getByRole('img', { name: 'QR Code Pix' })).toHaveAttribute('src', 'data:image/png;base64,aW1n');
    expect(screen.getByRole('button', { name: 'Copiar código Pix' })).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent(/Expira em\s+\d{2}:\d{2}/);
    expect(screen.getByText('Aguardando pagamento…')).toBeInTheDocument();
    expect(screen.getByText('Abra o app do seu banco')).toBeInTheDocument();
  });

  it('counts down to the order expiry when it comes before the QR expiry', () => {
    renderPanel(
      { kind: 'ready', action: actionExpiringIn(60 * 60_000) },
      vi.fn(),
      new Date(Date.now() + 5 * 60_000).toISOString(),
    );

    expect(screen.getByRole('timer')).toHaveTextContent('05:00');
  });

  it('shows hours once the time left passes an hour', () => {
    renderPanel({ kind: 'ready', action: actionExpiringIn(90 * 60_000) });

    expect(screen.getByRole('timer')).toHaveTextContent('01:30:00');
  });

  it('copies the copy-paste code and confirms it, hiding the steps', async () => {
    renderPanel({ kind: 'ready', action: actionExpiringIn(10 * 60_000) });

    await userEvent.click(screen.getByRole('button', { name: 'Copiar código Pix' }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('00020126-pix-code');
    expect(await screen.findByRole('button', { name: 'Código copiado' })).toBeInTheDocument();
    expect(screen.queryByText('Abra o app do seu banco')).not.toBeInTheDocument();
  });

  it('keeps the same copy button element when it switches to copied', async () => {
    renderPanel({ kind: 'ready', action: actionExpiringIn(10 * 60_000) });

    const copy = screen.getByRole('button', { name: 'Copiar código Pix' });
    await userEvent.click(copy);

    expect(await screen.findByRole('button', { name: 'Código copiado' })).toBe(copy);
  });

  it('says so when the clipboard refuses the copy', async () => {
    mockClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    renderPanel({ kind: 'ready', action: actionExpiringIn(10 * 60_000) });

    await userEvent.click(screen.getByRole('button', { name: 'Copiar código Pix' }));

    expect(await screen.findByText('Não foi possível copiar o código. Copie manualmente.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar código Pix' })).toBeInTheDocument();
  });

  it('shows the expired state and links back to checkout to place a new order', async () => {
    const { onRetry } = renderPanel({ kind: 'ready', action: actionExpiringIn(-60_000) });

    expect(screen.getByText('O código Pix expirou')).toBeInTheDocument();
    expect(screen.getByText('Código expirado')).toBeInTheDocument();

    // A new QR only comes from a new order: re-reading this one returns the same expired code.
    expect(screen.getByRole('link', { name: 'Gerar novo Pix' })).toHaveAttribute('href', '/checkout');
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('offers a retry when the code could not be loaded', async () => {
    const { onRetry } = renderPanel({ kind: 'error' });

    expect(screen.getByText('Não foi possível carregar o código Pix.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('explains a payment already in progress without offering a retry', () => {
    renderPanel({
      kind: 'unavailable',
      message: 'Já existe um pagamento em andamento para este carrinho. Conclua-o ou aguarde alguns minutos.',
    });

    expect(
      screen.getByText('Já existe um pagamento em andamento para este carrinho. Conclua-o ou aguarde alguns minutos.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument();
  });

  it('links back to the other payment methods in every state', () => {
    renderPanel({ kind: 'loading' });

    expect(screen.getByRole('link', { name: 'Escolher outra forma de pagamento' })).toHaveAttribute('href', '/checkout');
  });
});
