import { describe, it, expect, vi } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm, type UseFormReturn } from 'react-hook-form';
import type { OrganizationResponse } from '@/features/organizations/types/organization.types';
import {
  CREATE_EVENT_PAGE_DEFAULTS,
  type CreateEventPageValues,
} from '../../../schemas/create-event-page.schema';

vi.mock('next-intl', () => {
  const t = (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join(',')}` : key;
  t.raw = (key: string) => (key === 'weekdays' ? ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] : key);
  return { useTranslations: () => t, useLocale: () => 'pt' };
});

// Radix Select doesn't open in jsdom; a native <select> keeps the same contract.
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

import { EssentialSection } from './EssentialSection';

const ORG_A = { id: '3f1c2b9a-4d5e-4f60-8a7b-9c0d1e2f3a4b', name: 'Rock Fest Produtora', role: 'OWNER' } as unknown as OrganizationResponse;
const ORG_B = { id: '7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d', name: 'Jazz Club', role: 'ADMIN' } as unknown as OrganizationResponse;

let form: UseFormReturn<CreateEventPageValues>;

function Harness(props: { orgs?: OrganizationResponse[]; vodUploadEnabled?: boolean; lowLatencyEnabled?: boolean; formatLocked?: boolean }) {
  form = useForm<CreateEventPageValues>({ defaultValues: CREATE_EVENT_PAGE_DEFAULTS });
  return (
    <EssentialSection
      control={form.control}
      register={form.register}
      errors={form.formState.errors}
      setValue={form.setValue}
      orgs={props.orgs ?? [ORG_A]}
      vodUploadEnabled={props.vodUploadEnabled ?? true}
      lowLatencyEnabled={props.lowLatencyEnabled ?? true}
      formatLocked={props.formatLocked}
    />
  );
}

function typeDateTime(index: number, date: string, time: string) {
  const dateInput = screen.getAllByPlaceholderText('datePlaceholder')[index];
  fireEvent.change(dateInput, { target: { value: date } });
  fireEvent.blur(dateInput);
  const timeInput = screen.getAllByPlaceholderText('timePlaceholder')[index];
  fireEvent.change(timeInput, { target: { value: time } });
  fireEvent.blur(timeInput);
}

vi.setConfig({ testTimeout: 90_000 });

describe('EssentialSection', () => {
  it('shows the only org as fixed text and selects it', async () => {
    render(<Harness orgs={[ORG_A]} />);
    expect(screen.getByText('Rock Fest Produtora')).toBeInTheDocument();
    expect(screen.getByText('orgOnlyHint')).toBeInTheDocument();
    expect(document.querySelector(`option[value="${ORG_A.id}"]`)).toBeNull();
    await waitFor(() => expect(form.getValues('organizationId')).toBe(ORG_A.id));
  });

  it('offers a select with two orgs', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness orgs={[ORG_A, ORG_B]} />);
    const select = document.querySelector(`option[value="${ORG_B.id}"]`)?.parentElement as HTMLSelectElement;
    expect(select).toBeTruthy();
    await user.selectOptions(select, ORG_B.id);
    expect(form.getValues('organizationId')).toBe(ORG_B.id);
  });

  it('shows the page address derived from the title', () => {
    render(<Harness />);
    fireEvent.change(screen.getByPlaceholderText('titlePlaceholder'), { target: { value: 'Noite de Jazz' } });
    expect(screen.getByText(/slug:.*\/events\/noite-de-jazz/)).toBeInTheDocument();
  });

  it('fills the end 2 h after the start', async () => {
    render(<Harness />);
    typeDateTime(0, '20012027', '2000');
    await waitFor(() => expect(form.getValues('endsAt')).toBe('2027-01-20T22:00'));
    expect(screen.getByRole('button', { name: 'hours:2' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('the 3 h chip moves the end', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);
    typeDateTime(0, '20012027', '2000');
    await user.click(screen.getByRole('button', { name: 'hours:3' }));
    expect(form.getValues('endsAt')).toBe('2027-01-20T23:00');
    expect(screen.getByRole('button', { name: 'hours:3' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('editing the end by hand unpresses the chips', async () => {
    render(<Harness />);
    typeDateTime(0, '20012027', '2000');
    await waitFor(() => expect(form.getValues('endsAt')).toBe('2027-01-20T22:00'));
    typeDateTime(1, '20012027', '2230');
    await waitFor(() => expect(form.getValues('endsAt')).toBe('2027-01-20T22:30'));
    for (const n of [1, 2, 3, 4]) {
      expect(screen.getByRole('button', { name: `hours:${n}` })).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('hides venue for VOD', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);
    expect(screen.getByPlaceholderText('venuePlaceholder')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /formatVod/ }));
    expect(form.getValues('format')).toBe('VOD');
    expect(screen.queryByPlaceholderText('venuePlaceholder')).not.toBeInTheDocument();
    expect(screen.getByText('vodDateHint')).toBeInTheDocument();
  });

  it('locks the format once the draft is saved', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness formatLocked />);
    const vod = screen.getByRole('radio', { name: /formatVod/ });
    expect(vod).toBeDisabled();
    await user.click(vod);
    expect(form.getValues('format')).toBe('LIVE');
    expect(screen.getByText('formatLockedHint')).toBeInTheDocument();
  });

  it('does not offer Gravado without vod_upload', () => {
    render(<Harness vodUploadEnabled={false} />);
    expect(screen.getByRole('radio', { name: /formatLive/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('radio', { name: /formatVod/ })).not.toBeInTheDocument();
  });

  it('suggests LOW delay for SPORTS', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);
    const category = document.querySelector('option[value="SPORTS"]')?.parentElement as HTMLSelectElement;
    await user.selectOptions(category, 'SPORTS');
    await waitFor(() => expect(form.getValues('latencyMode')).toBe('LOW'));
    await user.selectOptions(category, 'MUSIC');
    await waitFor(() => expect(form.getValues('latencyMode')).toBe('STANDARD'));
  });

  it('keeps STANDARD for SPORTS without the low latency flag', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness lowLatencyEnabled={false} />);
    const category = document.querySelector('option[value="SPORTS"]')?.parentElement as HTMLSelectElement;
    await user.selectOptions(category, 'SPORTS');
    expect(form.getValues('latencyMode')).toBe('STANDARD');
  });
  it('stops suggesting once the organizer picks a delay, even Padrão', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);
    const category = document.querySelector('option[value="SPORTS"]')?.parentElement as HTMLSelectElement;
    await user.selectOptions(category, 'SPORTS');
    await waitFor(() => expect(form.getValues('latencyMode')).toBe('LOW'));
    act(() => form.setValue('latencyMode', 'STANDARD', { shouldDirty: true }));
    await user.selectOptions(category, 'MUSIC');
    await user.selectOptions(category, 'FOOTBALL');
    expect(form.getValues('latencyMode')).toBe('STANDARD');
  });
});
