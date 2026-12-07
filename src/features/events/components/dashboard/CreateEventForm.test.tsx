import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';

vi.mock('next-intl', () => {
  const t = (key: string) => key;
  t.raw = (key: string) => (key === 'weekdays' ? ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] : key);
  return { useTranslations: () => t, useLocale: () => 'pt' };
});

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

// Radix Select doesn't open in jsdom; a native <select> keeps the same
// value/onValueChange contract so the wizard's own logic is what's tested.
vi.mock('@live-show/design-system', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    SimpleCustomSelect: ({
      value, onValueChange, options, placeholder,
    }: {
      value?: string;
      onValueChange: (v: string) => void;
      options: { value: string; label: string }[];
      placeholder?: string;
    }) => (
      <select value={value ?? ''} onChange={(e) => onValueChange(e.target.value)}>
        <option value="">{placeholder ?? ''}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    ),
  };
});

const ORG_A = { id: '3f1c2b9a-4d5e-4f60-8a7b-9c0d1e2f3a4b', name: 'Rock Fest Produtora', role: 'OWNER' };
const ORG_B = { id: '7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d', name: 'Jazz Club', role: 'ADMIN' };

let orgs: typeof ORG_A[] = [ORG_A];
vi.mock('@/features/organizations/queries/get-my-organizations', () => ({
  useMyOrganizationsQuery: () => ({ data: orgs }),
}));

const createEvent = vi.fn();
vi.mock('../../mutations/create-event.mutation', () => ({
  useCreateEventMutation: () => ({ mutate: createEvent, isPending: false, error: null }),
}));

import { CreateEventForm } from './CreateEventForm';

type User = ReturnType<typeof userEvent.setup>;

function selectWithOption(value: string): HTMLSelectElement {
  const select = screen.getAllByRole('combobox')
    .find((el) => el.tagName === 'SELECT' && el.querySelector(`option[value="${value}"]`));
  if (!select) throw new Error(`no select with option ${value}`);
  return select as HTMLSelectElement;
}

function typeDateTime(index: number, date: string, time: string) {
  const dateInput = screen.getAllByPlaceholderText('datePlaceholder')[index];
  fireEvent.change(dateInput, { target: { value: date } });
  fireEvent.blur(dateInput);
  const timeInput = screen.getAllByPlaceholderText('timePlaceholder')[index];
  fireEvent.change(timeInput, { target: { value: time } });
  fireEvent.blur(timeInput);
}

async function fillInfoStep(user: User, { format = 'LIVE' }: { format?: 'LIVE' | 'VOD' } = {}) {
  await user.selectOptions(selectWithOption(ORG_A.id), ORG_A.id);
  fireEvent.change(screen.getByPlaceholderText('titlePlaceholder'), { target: { value: 'Noite Indie' } });
  await user.selectOptions(selectWithOption('MUSIC'), 'MUSIC');
  if (format === 'VOD') await user.selectOptions(selectWithOption('VOD'), 'VOD');
  fireEvent.change(screen.getByPlaceholderText('descPlaceholder'), { target: { value: 'Uma noite de bandas independentes.' } });
}

async function goToTickets(user: User, opts?: { format?: 'LIVE' | 'VOD' }) {
  await fillInfoStep(user, opts);
  await user.click(screen.getByRole('button', { name: /nav.next/ }));
  await screen.findAllByPlaceholderText('datePlaceholder');
  typeDateTime(0, '10102027', '2000');
  typeDateTime(1, '10102027', '2300');
  await user.click(screen.getByRole('button', { name: /nav.next/ }));
  await waitFor(() => expect(screen.queryByPlaceholderText('datePlaceholder')).not.toBeInTheDocument());
  await user.click(screen.getByRole('button', { name: /nav.next/ }));
  await screen.findByRole('button', { name: 'nav.create' });
}

function ticketInput(name: string): HTMLInputElement {
  const el = document.querySelector(`input[name="${name}"]`);
  if (!el) throw new Error(`no ticket input ${name}`);
  return el as HTMLInputElement;
}

function typeTicket({ name, price, description }: { name?: string; price?: string; description?: string }) {
  if (name) fireEvent.change(ticketInput('name'), { target: { value: name } });
  if (price) fireEvent.change(ticketInput('price'), { target: { value: price } });
  if (description) fireEvent.change(ticketInput('description'), { target: { value: description } });
}

// The full wizard is heavy in jsdom; the default 5s isn't enough on a busy machine.
vi.setConfig({ testTimeout: 60_000 });

describe('CreateEventForm — ticket being typed', () => {
  beforeEach(() => {
    orgs = [ORG_A];
    createEvent.mockReset();
  });

  it('cria o evento com o ingresso preenchido sem clicar em Adicionar', async () => {
    const user = userEvent.setup({ delay: null });
    render(<CreateEventForm />);
    await goToTickets(user);

    typeTicket({ name: 'Inteira', price: '49.90', description: 'Acesso ao vivo' });
    const live = ticketInput('liveView');
    if (!live.checked) await user.click(live);
    await user.click(screen.getByRole('button', { name: 'nav.create' }));

    await waitFor(() => expect(createEvent).toHaveBeenCalledTimes(1));
    const { tickets } = createEvent.mock.calls[0][0];
    expect(tickets).toHaveLength(1);
    expect(tickets[0]).toMatchObject({ name: 'Inteira', price: 49.9, capabilities: ['LIVE_VIEW'] });
  });

  it('ingresso pela metade não vira ingresso', async () => {
    const user = userEvent.setup({ delay: null });
    render(<CreateEventForm />);
    await goToTickets(user);

    typeTicket({ name: 'Inteira' });
    await user.click(screen.getByRole('button', { name: 'nav.create' }));

    expect(await screen.findByText('Adicione ao menos um ingresso')).toBeInTheDocument();
    expect(await screen.findByText('Mínimo 5 caracteres')).toBeInTheDocument();
    expect(createEvent).not.toHaveBeenCalled();
  });

  it('com 1 ingresso na lista e formulário vazio cria normalmente', async () => {
    const user = userEvent.setup({ delay: null });
    render(<CreateEventForm />);
    await goToTickets(user);

    typeTicket({ name: 'Inteira', price: '49.90', description: 'Acesso ao vivo' });
    const live = ticketInput('liveView');
    if (!live.checked) await user.click(live);
    await user.click(screen.getByRole('button', { name: 'add' }));
    await user.click(screen.getByRole('button', { name: 'nav.create' }));

    await waitFor(() => expect(createEvent).toHaveBeenCalledTimes(1));
    expect(createEvent.mock.calls[0][0].tickets).toHaveLength(1);
    expect(screen.queryByText('Adicione ao menos um ingresso')).not.toBeInTheDocument();
  });

  it('VOD: rascunho sai só com REPLAY_VIEW', async () => {
    const user = userEvent.setup({ delay: null });
    render(<CreateEventForm vodUploadEnabled />);
    await goToTickets(user, { format: 'VOD' });

    typeTicket({ name: 'Gravação', price: '19.90', description: 'Assista quando quiser' });
    await user.click(screen.getByRole('button', { name: 'nav.create' }));

    await waitFor(() => expect(createEvent).toHaveBeenCalledTimes(1));
    const { tickets } = createEvent.mock.calls[0][0];
    expect(tickets).toHaveLength(1);
    expect(tickets[0].capabilities).toEqual(['REPLAY_VIEW']);
  });

  it('o erro some quando um ingresso é adicionado', async () => {
    const user = userEvent.setup({ delay: null });
    render(<CreateEventForm />);
    await goToTickets(user);

    await user.click(screen.getByRole('button', { name: 'nav.create' }));
    expect(await screen.findByText('Adicione ao menos um ingresso')).toBeInTheDocument();

    typeTicket({ name: 'Inteira', price: '49.90', description: 'Acesso ao vivo' });
    const live = ticketInput('liveView');
    if (!live.checked) await user.click(live);
    await user.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => expect(screen.queryByText('Adicione ao menos um ingresso')).not.toBeInTheDocument());
  });
});

describe('CreateEventForm — organization', () => {
  beforeEach(() => {
    createEvent.mockReset();
  });

  it('uma organização: vem selecionada', async () => {
    orgs = [ORG_A];
    render(<CreateEventForm />);
    await waitFor(() => expect(selectWithOption(ORG_A.id)).toHaveDisplayValue('Rock Fest Produtora'));
  });

  it('duas organizações: nada selecionado', async () => {
    orgs = [ORG_A, ORG_B];
    render(<CreateEventForm />);
    const select = selectWithOption(ORG_A.id);
    await new Promise((r) => setTimeout(r, 50));
    expect(select.value).toBe('');
  });
});

describe('CreateEventForm — dates', () => {
  beforeEach(() => {
    orgs = [ORG_A];
  });

  async function goToDates(user: User) {
    await fillInfoStep(user);
    await user.click(screen.getByRole('button', { name: /nav.next/ }));
    await screen.findAllByPlaceholderText('datePlaceholder');
  }

  function typeDateTimeNoBlur(index: number, date: string, time: string) {
    fireEvent.change(screen.getAllByPlaceholderText('timePlaceholder')[index], { target: { value: time } });
    fireEvent.change(screen.getAllByPlaceholderText('datePlaceholder')[index], { target: { value: date } });
  }

  it('depois do erro, preencher o início apaga o "Obrigatório" sem clicar em Próximo', async () => {
    const user = userEvent.setup({ delay: null });
    render(<CreateEventForm />);
    await goToDates(user);

    await user.click(screen.getByRole('button', { name: /nav.next/ }));
    await waitFor(() => expect(screen.getAllByText('errors.required')).toHaveLength(2));

    typeDateTimeNoBlur(0, '10102027', '2000');
    await waitFor(() => expect(screen.queryByText('errors.required')).not.toBeInTheDocument());
  });

  it('fim vazio vira início + 3h ao preencher o início', async () => {
    const user = userEvent.setup({ delay: null });
    render(<CreateEventForm />);
    await goToDates(user);

    typeDateTimeNoBlur(0, '10102027', '2200');
    await waitFor(() => expect(screen.getAllByPlaceholderText('datePlaceholder')[1]).toHaveValue('11/10/2027'));
    expect(screen.getAllByPlaceholderText('timePlaceholder')[1]).toHaveValue('01:00');
  });

  it('fim já preenchido não é sobrescrito', async () => {
    const user = userEvent.setup({ delay: null });
    render(<CreateEventForm />);
    await goToDates(user);

    typeDateTimeNoBlur(1, '12102027', '2300');
    typeDateTimeNoBlur(0, '10102027', '2000');
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getAllByPlaceholderText('datePlaceholder')[1]).toHaveValue('12/10/2027');
    expect(screen.getAllByPlaceholderText('timePlaceholder')[1]).toHaveValue('23:00');
  });
});
