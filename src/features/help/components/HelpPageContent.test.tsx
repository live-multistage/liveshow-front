import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../../shared/i18n-messages/pt.json';
import { HelpPageContent } from './HelpPageContent';

const renderPage = () =>
  render(
    <NextIntlClientProvider locale="pt" messages={messages}>
      <HelpPageContent />
    </NextIntlClientProvider>,
  );
const questions = (container: HTMLElement) => [...container.querySelectorAll('details')];
const search = (value: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value } });

describe('HelpPageContent', () => {
  it('puts the frozen stream first and lists every question, closed', () => {
    const { container } = renderPage();
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('A transmissão travou?');
    expect(questions(container)).toHaveLength(8);
    expect(questions(container).some((q) => q.open)).toBe(false);
  });

  it('finds words of the answer without accents, opens and highlights them, and closes when cleared', () => {
    const { container } = renderPage();
    search('operadora do cartao');
    expect(questions(container)).toHaveLength(1);
    expect(questions(container)[0].open).toBe(true);
    expect(screen.getByRole('status')).toHaveTextContent('1 pergunta');
    expect(container.querySelector('mark')).toHaveTextContent('operadora do cartão');

    search('');
    expect(questions(container)).toHaveLength(8);
    expect(questions(container).some((q) => q.open)).toBe(false);
  });

  it('filters by topic and shows everything again on a second click', () => {
    const { container } = renderPage();
    const replays = screen.getByRole('button', { name: /Replays/ });
    fireEvent.click(replays);
    expect(replays).toHaveAttribute('aria-pressed', 'true');
    expect(questions(container)).toHaveLength(2);
    fireEvent.click(replays);
    expect(questions(container)).toHaveLength(8);
  });

  it('says what was not found and offers the way back', () => {
    const { container } = renderPage();
    search('zzzzz');
    expect(screen.getByRole('heading', { name: 'Nada com "zzzzz"' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas as perguntas' }));
    expect(questions(container)).toHaveLength(8);
  });

  it('links answers to the screen that solves them and the contact to email', () => {
    renderPage();
    const contact = screen.getByRole('heading', { name: /Escreva para a gente/ }).parentElement as HTMLElement;
    expect(within(contact).getByRole('link')).toHaveAttribute('href', expect.stringMatching(/^mailto:/));
    expect(screen.getByText('Ver sessões abertas')).toHaveAttribute('href', '/settings#dispositivos');
  });
});
