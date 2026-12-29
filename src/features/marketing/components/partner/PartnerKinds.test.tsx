import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

// Real Portuguese copy, so the tests read the same words a visitor sees.
vi.mock('next-intl', async () => {
  const { default: all } = await import('../../../../../shared/i18n-messages/pt.json');
  const messages = all.bePartner as Record<string, unknown>;
  const lookup = (key: string): unknown =>
    key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);
  return {
    useTranslations: () => {
      const t = (key: string) => String(lookup(key) ?? key);
      t.raw = (key: string) => lookup(key);
      return t;
    },
  };
});

vi.mock('@/features/account/hooks/use-auth', () => ({
  useAuth: () => ({ isLoggedIn: true }),
}));

import { PartnerKinds } from './PartnerKinds';

describe('PartnerKinds', () => {
  it('opens on shows, with their title, changes and application link', () => {
    render(<PartnerKinds applicationsOpen />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Seu show');
    expect(screen.getByRole('heading', { name: 'O que muda para o seu show' })).toBeInTheDocument();
    expect(screen.getByText('O replay pode ser vendido como outro ingresso')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quero transmitir meu evento' })).toHaveAttribute(
      'href',
      '/be-partner/apply?segment=SHOWS_FESTIVALS',
    );
    expect(screen.getByRole('button', { name: 'Shows' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('changes the title, the list and the application link when another kind is picked', () => {
    render(<PartnerKinds applicationsOpen />);

    fireEvent.click(screen.getByRole('button', { name: 'Esportes' }));

    expect(screen.getByRole('button', { name: 'Esportes' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Shows' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Seu jogo');
    expect(screen.getByRole('heading', { name: 'O que muda para o seu jogo' })).toBeInTheDocument();
    expect(screen.getByText('Baixa latência: de 2 a 4 segundos de atraso')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quero transmitir meu evento' })).toHaveAttribute(
      'href',
      '/be-partner/apply?segment=SPORTS',
    );
  });

  it('disables the application button and hides the hint when applications are closed', () => {
    render(<PartnerKinds applicationsOpen={false} />);

    expect(screen.queryByRole('link', { name: 'Quero transmitir meu evento' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Inscrições fechadas no momento' })).toBeDisabled();
    expect(screen.queryByText('Leva 2 minutos. A candidatura passa por análise.')).not.toBeInTheDocument();
  });
});
