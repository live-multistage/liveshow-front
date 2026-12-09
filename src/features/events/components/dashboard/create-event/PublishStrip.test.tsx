import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { PublishStrip } from './PublishStrip';
import { readinessWith, renderPt } from './test-utils';

const ALL = ['title', 'date', 'ticket', 'description'] as const;

describe('PublishStrip', () => {
  it('shows 2 de 4 and Falta: data, descrição', () => {
    renderPt(
      <PublishStrip readiness={readinessWith(['title', 'ticket'])} status="unsaved" streamReady={false} onJumpTo={vi.fn()} />,
    );
    const strip = screen.getByRole('status');
    expect(strip).toHaveTextContent('Para publicar');
    expect(strip).toHaveTextContent('2 de 4');
    expect(strip).toHaveTextContent('Falta: data, descrição');
    expect(strip).toHaveTextContent('Recomendado');
  });

  it('turns into Tudo certo para publicar', () => {
    renderPt(<PublishStrip readiness={readinessWith([...ALL])} status="saved" streamReady={false} onJumpTo={vi.fn()} />);
    const strip = screen.getByRole('status');
    expect(strip).toHaveTextContent('Tudo certo para publicar');
    expect(strip).toHaveTextContent('A transmissão pode ficar para depois.');
    expect(strip).toHaveTextContent('4 de 4');
  });

  it('mentions the stream when it is ready', () => {
    renderPt(
      <PublishStrip
        readiness={readinessWith([...ALL], { states: { stream: 'softDone' } })}
        status="saved"
        streamReady
        onJumpTo={vi.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Transmissão pronta também.');
  });

  it('Libras blocks with the NBR 15290 text', () => {
    renderPt(
      <PublishStrip
        readiness={readinessWith([...ALL], { blockedByLibras: true })}
        status="saved"
        streamReady={false}
        onJumpTo={vi.fn()}
      />,
    );
    const strip = screen.getByRole('status');
    expect(strip).toHaveTextContent('Falta a Janela de Libras');
    expect(strip).toHaveTextContent('Falta a Janela de Libras e a aprovação de acessibilidade (NBR 15290).');
  });

  it('clicking Descrição calls onJumpTo(description)', () => {
    const onJumpTo = vi.fn();
    renderPt(<PublishStrip readiness={readinessWith(['title'])} status="unsaved" streamReady={false} onJumpTo={onJumpTo} />);
    fireEvent.click(screen.getByRole('button', { name: /Descrição/ }));
    expect(onJumpTo).toHaveBeenCalledWith('description');
  });

  it('published and stream not ready offers Preparar transmissão', () => {
    const onJumpTo = vi.fn();
    renderPt(<PublishStrip readiness={readinessWith([...ALL])} status="published" streamReady={false} onJumpTo={onJumpTo} />);
    expect(screen.getByRole('status')).toHaveTextContent('Publicado');
    fireEvent.click(screen.getByRole('button', { name: 'Preparar transmissão' }));
    expect(onJumpTo).toHaveBeenCalledWith('stream');
  });

  it('VOD names the stream item Vídeo enviado and offers no Preparar transmissão', () => {
    renderPt(
      <PublishStrip readiness={readinessWith([...ALL])} status="published" streamReady={false} format="VOD" onJumpTo={vi.fn()} />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Vídeo enviado');
    expect(screen.getByRole('status')).not.toHaveTextContent('Transmissão pronta');
    expect(screen.queryByRole('button', { name: 'Preparar transmissão' })).toBeNull();
  });

  it('published with the stream ready says Pronto para transmitir', () => {
    renderPt(<PublishStrip readiness={readinessWith([...ALL])} status="published" streamReady onJumpTo={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Pronto para transmitir');
  });
});
