import { describe, it, expect, vi } from 'vitest';
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TicketSection } from './TicketSection';
import { DEFAULT_CURRENCY } from '@/shared/constants/currencies';

describe('TicketSection currency selector', () => {
  it('renders the currency select and includes its value in the submitted ticket', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { container } = render(<TicketSection tickets={[]} onChange={onChange} />);

    // Selector renders with the DEFAULT_CURRENCY-backed field wired up.
    expect(screen.getByText('currencyLabel')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeInTheDocument();

    const nameInput = container.querySelector('input[name="name"]') as HTMLInputElement;
    const descInput = container.querySelector('input[name="description"]') as HTMLInputElement;
    const priceInput = container.querySelector('input[name="price"]') as HTMLInputElement;

    await user.type(nameInput, 'VIP');
    await user.type(descInput, 'Acesso VIP completo');
    await user.type(priceInput, '100');
    await user.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));

    const [submittedTickets] = onChange.mock.calls[0];
    expect(submittedTickets).toHaveLength(1);
    expect(submittedTickets[0]).toMatchObject({
      name: 'VIP',
      currency: DEFAULT_CURRENCY,
    });
  });
});

describe('TicketSection — physical_tickets gate', () => {
  it('hides the physical-entry option when the flag is explicitly off', () => {
    render(<TicketSection tickets={[]} onChange={vi.fn()} physicalTicketsEnabled={false} />);
    expect(screen.queryByText('Acesso presencial')).not.toBeInTheDocument();
  });

  it('offers the physical-entry option when the flag is on', () => {
    render(<TicketSection tickets={[]} onChange={vi.fn()} physicalTicketsEnabled />);
    expect(screen.getByText('Acesso presencial')).toBeInTheDocument();
  });

  // A missing prop must never silently hide the feature — the server prop
  // is the source of truth, so a forgotten wiring defaults to visible.
  it('defaults to offering the physical-entry option when the prop is omitted', () => {
    render(<TicketSection tickets={[]} onChange={vi.fn()} />);
    expect(screen.getByText('Acesso presencial')).toBeInTheDocument();
  });
});

describe('TicketSection — main ticket first', () => {
  const replayNudge = 'Reprise';
  const existing = {
    _key: 'k1', name: 'Inteira', description: 'Acesso ao vivo', price: 50,
    currency: DEFAULT_CURRENCY, capabilities: ['LIVE_VIEW' as const], camerasLimit: null,
  };

  it('Ao vivo vem marcado em evento ao vivo', () => {
    const { container } = render(<TicketSection tickets={[]} onChange={vi.fn()} format="LIVE" />);
    expect(container.querySelector('input[name="liveView"]')).toBeChecked();
  });

  it('VOD não marca Ao vivo', () => {
    const { container } = render(<TicketSection tickets={[]} onChange={vi.fn()} format="VOD" />);
    const live = container.querySelector('input[name="liveView"]');
    expect(live === null || !(live as HTMLInputElement).checked).toBe(true);
  });

  it('sugestão de reprise só aparece depois do primeiro ingresso', () => {
    const { rerender } = render(<TicketSection tickets={[]} onChange={vi.fn()} format="LIVE" />);
    expect(screen.queryByText(replayNudge)).not.toBeInTheDocument();
    rerender(<TicketSection tickets={[existing]} onChange={vi.fn()} format="LIVE" />);
    expect(screen.getByText(replayNudge)).toBeInTheDocument();
  });

  it('depois de Adicionar, Ao vivo volta marcado', async () => {
    const user = userEvent.setup({ delay: null });
    const { container } = render(<TicketSection tickets={[]} onChange={vi.fn()} format="LIVE" />);
    const input = (name: string) => container.querySelector(`input[name="${name}"]`) as HTMLInputElement;
    await user.type(input('name'), 'VIP');
    await user.type(input('description'), 'Acesso VIP completo');
    await user.type(input('price'), '100');
    await user.click(screen.getByRole('button', { name: 'add' }));
    await waitFor(() => expect(input('name')).toHaveValue(''));
    expect(input('liveView')).toBeChecked();
  });
});
