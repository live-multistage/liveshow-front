import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { ReviewSection } from './ReviewSection';
import { renderPt } from './test-utils';
import { DEFAULT_OVERLAY_ADS, type ReviewSectionProps } from './types';

function renderReview(over: Partial<ReviewSectionProps> = {}) {
  const props: ReviewSectionProps = {
    ads: DEFAULT_OVERLAY_ADS,
    onAdsChange: vi.fn(),
    publiclyFunded: false,
    savedEventId: null,
    ...over,
  };
  renderPt(<ReviewSection {...props} />);
  return props;
}

const allow = () => screen.getByRole('switch', { name: 'Permitir neste evento' });
const replay = () => screen.queryByRole('switch', { name: 'Mostrar também na gravação' });

describe('ReviewSection', () => {
  it('starts on with replay on', () => {
    renderReview();
    expect(screen.getByText('Anúncios no player')).toBeInTheDocument();
    expect(allow()).toBeChecked();
    expect(replay()).toBeChecked();
    expect(screen.getByText(/Ligado: anunciantes aprovados podem aparecer/)).toBeInTheDocument();
  });

  it('turning off calls onAdsChange({allowed:false,onReplay:true}) and hides the replay row', () => {
    const props = renderReview();
    fireEvent.click(allow());
    expect(props.onAdsChange).toHaveBeenCalledWith({ allowed: false, onReplay: true });
  });

  it('hides the replay row and says it is off when not allowed', () => {
    renderReview({ ads: { allowed: false, onReplay: true } });
    expect(replay()).not.toBeInTheDocument();
    expect(screen.getByText('Desligado: nenhum anúncio aparece neste evento.')).toBeInTheDocument();
  });

  it('the replay switch keeps ads allowed', () => {
    const props = renderReview();
    fireEvent.click(replay()!);
    expect(props.onAdsChange).toHaveBeenCalledWith({ allowed: true, onReplay: false });
  });

  it('shows the Libras notice when publicly funded', () => {
    renderReview({ publiclyFunded: true });
    expect(screen.getByText(/Adicione a câmera da Janela de Libras/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Abrir Libras' })).not.toBeInTheDocument();
  });

  it('links to Libras on the event once the draft is saved', () => {
    renderReview({ publiclyFunded: true, savedEventId: 'evt-1' });
    expect(screen.getByRole('link', { name: 'Abrir Libras' })).toHaveAttribute('href', '/dashboard/events/evt-1');
  });

  it('has no Libras notice otherwise', () => {
    renderReview();
    expect(screen.queryByText(/Adicione a câmera da Janela de Libras/)).not.toBeInTheDocument();
  });
});
