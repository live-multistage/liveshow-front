import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { EventResponse } from '../../../types/event.types';
import { ActionBar } from './ActionBar';
import { readinessWith, renderPt } from './test-utils';
import type { ActionBarProps } from './types';

const ALL = ['title', 'date', 'ticket', 'description'] as const;
const EVENT = { id: 'evt-1', slug: 'noite-de-jazz' } as EventResponse;

function renderBar(over: Partial<ActionBarProps> = {}) {
  const props: ActionBarProps = {
    readiness: readinessWith(['title', 'ticket']),
    status: 'unsaved',
    lastSavedAt: null,
    savedEvent: null,
    onSave: vi.fn(),
    onPublish: vi.fn(),
    onRetry: vi.fn(),
    ...over,
  };
  renderPt(<ActionBar {...props} />);
  return props;
}

describe('ActionBar', () => {
  it('Publicar disabled with the reason as title', () => {
    const props = renderBar();
    const publish = screen.getByRole('button', { name: 'Publicar' });
    expect(publish).toBeDisabled();
    expect(publish).toHaveAttribute('title', 'Falta: data, descrição');
    expect(screen.getByText('Para publicar falta: data, descrição')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(props.onSave).toHaveBeenCalled();
  });

  it('Publicar enabled when canPublish', () => {
    const props = renderBar({ readiness: readinessWith([...ALL]) });
    const publish = screen.getByRole('button', { name: 'Publicar' });
    expect(publish).toBeEnabled();
    expect(publish).not.toHaveAttribute('title');
    expect(screen.getByText('Tudo certo. Você pode publicar agora ou salvar o rascunho.')).toBeInTheDocument();
    fireEvent.click(publish);
    expect(props.onPublish).toHaveBeenCalled();
  });

  it('keeps Salvar rascunho enabled when Libras blocks publishing', () => {
    renderBar({ readiness: readinessWith([...ALL], { blockedByLibras: true }) });
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeEnabled();
  });

  it('locks both buttons while saving', () => {
    renderBar({ readiness: readinessWith([...ALL]), status: 'saving' });
    expect(screen.getByRole('button', { name: 'Salvando…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled();
  });

  it('shows when the draft was saved', () => {
    renderBar({ status: 'saved', lastSavedAt: new Date('2026-12-07T18:42:00Z'), savedEvent: EVENT });
    expect(screen.getByText('Rascunho salvo às 15:42')).toBeInTheDocument();
  });

  it('saveFailed shows the message and Tentar de novo calls onRetry', () => {
    const props = renderBar({ status: 'saveFailed' });
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível salvar. Seus dados continuam aqui.');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(props.onRetry).toHaveBeenCalled();
  });

  it('published shows Ver página do evento with the public href and Ir para o evento', () => {
    renderBar({
      readiness: readinessWith([...ALL]),
      status: 'published',
      lastSavedAt: new Date('2026-12-07T18:42:00Z'),
      savedEvent: EVENT,
    });
    const view = screen.getByRole('link', { name: /Ver página do evento/ });
    expect(view).toHaveAttribute('href', '/events/noite-de-jazz');
    expect(view).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Ir para o evento' })).toHaveAttribute('href', '/dashboard/events/evt-1');
    expect(screen.getByText('Publicado às 15:42')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publicar' })).not.toBeInTheDocument();
  });

  it('offers Ver prévia da página only with onOpenPreview', () => {
    const onOpenPreview = vi.fn();
    renderBar({ onOpenPreview });
    fireEvent.click(screen.getByRole('button', { name: /Ver prévia da página/ }));
    expect(onOpenPreview).toHaveBeenCalled();
  });

  it('has no preview button on desktop', () => {
    renderBar();
    expect(screen.queryByRole('button', { name: /Ver prévia da página/ })).not.toBeInTheDocument();
  });
});
