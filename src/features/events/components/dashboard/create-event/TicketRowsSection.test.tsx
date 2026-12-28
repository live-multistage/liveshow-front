import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm, type UseFormReturn } from 'react-hook-form';
import type { EventFormat } from '../../../types/event.types';
import {
  CREATE_EVENT_PAGE_DEFAULTS,
  type CreateEventPageValues,
} from '../../../schemas/create-event-page.schema';

vi.mock('next-intl', () => {
  const t = (key: string) => key;
  return { useTranslations: () => t, useLocale: () => 'pt' };
});

import { TicketRowsSection } from './TicketRowsSection';

let form: UseFormReturn<CreateEventPageValues>;

function Harness({ format = 'LIVE', physical = true }: { format?: EventFormat; physical?: boolean }) {
  form = useForm<CreateEventPageValues>({ defaultValues: CREATE_EVENT_PAGE_DEFAULTS });
  return (
    <TicketRowsSection
      control={form.control}
      register={form.register}
      errors={form.formState.errors}
      setValue={form.setValue}
      format={format}
      physicalTicketsEnabled={physical}
    />
  );
}

const pressed = (name: string, index = 0) =>
  screen.getAllByRole('button', { name })[index].getAttribute('aria-pressed');

vi.setConfig({ testTimeout: 90_000 });

describe('TicketRowsSection', () => {
  it('starts with one open row with Ao vivo and Gravação depois pressed', () => {
    render(<Harness />);
    expect(screen.getAllByLabelText('name')).toHaveLength(1);
    expect(pressed('live')).toBe('true');
    expect(pressed('replay')).toBe('true');
    expect(pressed('cameras')).toBe('false');
  });

  it('toggles an access chip', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'cameras' }));
    expect(form.getValues('tickets.0.capabilities')).toEqual(['LIVE_VIEW', 'REPLAY_VIEW', 'CAMERA_VIEW']);
    await user.click(screen.getByRole('button', { name: 'live' }));
    expect(form.getValues('tickets.0.capabilities')).toEqual(['REPLAY_VIEW', 'CAMERA_VIEW']);
  });

  it('shows Gratuito for price 0', () => {
    render(<Harness />);
    expect(screen.queryByText('free')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('price'), { target: { value: '0' } });
    expect(screen.getByText('free')).toBeInTheDocument();
  });

  it('adds and removes rows', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);
    expect(screen.queryByRole('button', { name: 'remove' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /add/ }));
    expect(screen.getAllByLabelText('name')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'remove' })).toHaveLength(2);
    await user.click(screen.getAllByRole('button', { name: 'remove' })[0]);
    expect(screen.getAllByLabelText('name')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'remove' })).not.toBeInTheDocument();
  });

  it('renders the add row control as a button named add', () => {
    render(<Harness />);
    const add = screen.getByRole('button', { name: /add/ });
    expect(add.tagName).toBe('BUTTON');
    expect(add).toHaveAttribute('type', 'button');
  });

  it('shows the replay suggestion only after a complete live row', () => {
    render(<Harness />);
    expect(screen.queryByText('suggestionTitle')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'Pista' } });
    expect(screen.queryByText('suggestionTitle')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('price'), { target: { value: '50,00' } });
    expect(screen.getByText('suggestionTitle')).toBeInTheDocument();
  });

  it('Criar adds a REPLAY_VIEW row', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'Pista' } });
    fireEvent.change(screen.getByLabelText('price'), { target: { value: '50,00' } });
    await user.click(screen.getByRole('button', { name: 'suggestionCreate' }));
    expect(form.getValues('tickets.1')).toMatchObject({
      name: 'suggestionName',
      price: '20,00',
      capabilities: ['REPLAY_VIEW'],
      savedId: null,
    });
    expect(screen.queryByText('suggestionTitle')).not.toBeInTheDocument();
  });

  it('VOD locks access to Acesso ao vídeo', async () => {
    render(<Harness format="VOD" />);
    expect(screen.getByText('vodOnly')).toBeInTheDocument();
    expect(screen.getByText('vodHint')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'live' })).not.toBeInTheDocument();
    await waitFor(() => expect(form.getValues('tickets.0.capabilities')).toEqual(['REPLAY_VIEW']));
  });

  it('hides Entrada no local without the flag', () => {
    render(<Harness physical={false} />);
    expect(screen.queryByRole('button', { name: 'physical' })).not.toBeInTheDocument();
  });

  it('Entrada no local asks for capacity and needs a stream access', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'live' }));
    await user.click(screen.getByRole('button', { name: 'replay' }));
    // The schema refuses physical entry without a stream access.
    expect(screen.getByRole('button', { name: 'physical' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'live' }));
    expect(screen.queryByLabelText('capacity')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'physical' }));
    expect(form.getValues('tickets.0.capabilities')).toEqual(['LIVE_VIEW', 'PHYSICAL_ENTRY']);
    fireEvent.change(screen.getByLabelText('capacity'), { target: { value: '500' } });
    expect(form.getValues('tickets.0.capacity')).toBe('500');
  });
});
