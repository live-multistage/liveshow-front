import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SectionIndex } from './SectionIndex';
import type { SectionId, SectionMark } from './types';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const LABELS: Record<SectionId, string> = {
  essential: 'Essencial',
  tickets: 'Ingressos',
  page: 'Página do evento',
  stream: 'Transmissão',
  review: 'Revisão',
};
const MARKS: Record<SectionId, SectionMark> = {
  essential: 'done',
  tickets: 'error',
  page: 'none',
  stream: 'none',
  review: 'none',
};

describe('SectionIndex', () => {
  it('marks done sections with a check and error sections with !', () => {
    render(<SectionIndex marks={MARKS} active="essential" labels={LABELS} />);

    const essential = screen.getByRole('link', { name: /Essencial/ });
    expect(essential.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('link', { name: /Ingressos/ })).toHaveTextContent('!');
    expect(screen.getByRole('link', { name: /Página do evento/ })).toHaveTextContent('3');
    expect(essential).toHaveAttribute('aria-current', 'true');
  });

  it('links point to #cep-<id>', () => {
    render(<SectionIndex marks={MARKS} active="essential" labels={LABELS} />);

    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '#cep-essential',
      '#cep-tickets',
      '#cep-page',
      '#cep-stream',
      '#cep-review',
    ]);
  });
});
