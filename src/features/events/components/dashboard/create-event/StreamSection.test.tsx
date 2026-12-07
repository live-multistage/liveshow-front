import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useForm } from 'react-hook-form';
import pt from '../../../../../../shared/i18n-messages/pt.json';
import { CREATE_EVENT_PAGE_DEFAULTS, type CreateEventPageValues } from '../../../schemas/create-event-page.schema';
import type { EventFormat, EventResponse } from '../../../types/event.types';
import type { StreamSectionProps } from './types';
import { StreamSection } from './StreamSection';

vi.mock('@/features/streams', () => ({
  EventStreamSetup: (props: { eventId: string; organizationId: string; eventTitle: string }) => (
    <div data-testid="event-stream-setup">{`${props.eventId}|${props.organizationId}|${props.eventTitle}`}</div>
  ),
}));
vi.mock('../../VodUploadCard/VodUploadCard', () => ({
  VodUploadCard: ({ eventId }: { eventId: string }) => <div data-testid="vod-upload-card">{eventId}</div>,
}));

const EVENT = { id: 'e1', organizationId: 'o1', title: 'Noite de Jazz' } as EventResponse;

let latest: CreateEventPageValues['latencyMode'] | undefined;

type Overrides = Partial<Omit<StreamSectionProps, 'control' | 'setValue'>>;

function Harness(props: Overrides) {
  const { control, setValue, watch } = useForm<CreateEventPageValues>({
    defaultValues: CREATE_EVENT_PAGE_DEFAULTS as CreateEventPageValues,
  });
  latest = watch('latencyMode');
  return (
    <StreamSection
      savedEvent={null}
      format={'LIVE' as EventFormat}
      lowLatencyEnabled
      onLatencyChange={vi.fn()}
      onReadyChange={vi.fn()}
      {...props}
      control={control}
      setValue={setValue}
    />
  );
}

const renderSection = (props: Overrides = {}) =>
  render(
    <NextIntlClientProvider locale="pt" messages={pt}>
      <Harness {...props} />
    </NextIntlClientProvider>,
  );

describe('StreamSection', () => {
  it('locked until the draft is saved', () => {
    renderSection();
    expect(screen.getByText('Salve o rascunho para criar a transmissão.')).toBeInTheDocument();
    expect(screen.getByText('Nada vai ao ar sozinho: você inicia quando quiser.')).toBeInTheDocument();
    expect(screen.queryByTestId('event-stream-setup')).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
  });

  it('locked VOD asks to save before sending the video', () => {
    renderSection({ format: 'VOD' });
    expect(screen.getByText('Salve o rascunho para enviar o vídeo.')).toBeInTheDocument();
  });

  it('saved LIVE shows the delay and the guided setup', () => {
    renderSection({ savedEvent: EVENT });
    expect(screen.getByRole('radiogroup', { name: 'Atraso da transmissão' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Padrão/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('O público escolhe a qualidade.')).toBeInTheDocument();
    expect(screen.getByTestId('event-stream-setup')).toHaveTextContent('e1|o1|Noite de Jazz');
  });

  it('choosing Baixo calls onLatencyChange(LOW) and sets the form value', async () => {
    const onLatencyChange = vi.fn();
    renderSection({ savedEvent: EVENT, onLatencyChange });
    await userEvent.click(screen.getByRole('radio', { name: /Baixo/ }));
    expect(onLatencyChange).toHaveBeenCalledWith('LOW');
    expect(latest).toBe('LOW');
    expect(screen.getByRole('radio', { name: /Baixo/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Sugerido para esportes, onde o atraso atrapalha.')).toBeInTheDocument();
  });

  it('no delay control without low_latency_mode', () => {
    renderSection({ savedEvent: EVENT, lowLatencyEnabled: false });
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.getByTestId('event-stream-setup')).toBeInTheDocument();
  });

  it('VOD shows the upload card', () => {
    const onReadyChange = vi.fn();
    renderSection({ savedEvent: EVENT, format: 'VOD', onReadyChange });
    expect(screen.getByText('Vídeo do evento')).toBeInTheDocument();
    expect(screen.getByTestId('vod-upload-card')).toHaveTextContent('e1');
    expect(screen.queryByTestId('event-stream-setup')).not.toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(onReadyChange).not.toHaveBeenCalled();
  });
});
