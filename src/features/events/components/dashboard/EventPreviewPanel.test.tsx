import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { useForm } from 'react-hook-form';
import pt from '../../../../../shared/i18n-messages/pt.json';
import type { CreateEventFormValues } from '../../schemas/create-event.schema';
import { EventPreviewPanel } from './EventPreviewPanel';

function Harness() {
  const { control } = useForm<CreateEventFormValues>();
  return <EventPreviewPanel control={control} orgs={[]} tickets={[]} />;
}

describe('EventPreviewPanel', () => {
  it('prévia diz "Sobre o evento"', () => {
    render(
      <NextIntlClientProvider locale="pt" messages={pt}>
        <Harness />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText(/sobre o evento/i)).toBeInTheDocument();
    expect(screen.queryByText(/sobre o show/i)).not.toBeInTheDocument();
  });
});
