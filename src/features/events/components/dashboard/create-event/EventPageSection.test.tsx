import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm, type UseFormReturn } from 'react-hook-form';
import type { EventAssetType } from '../../../hooks/use-event-asset-upload';
import {
  CREATE_EVENT_PAGE_DEFAULTS,
  type CreateEventPageValues,
} from '../../../schemas/create-event-page.schema';
import type { AssetSlotState } from './types';

vi.mock('next-intl', () => {
  const t = (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${Object.values(values).join(',')}` : key;
  return { useTranslations: () => t, useLocale: () => 'pt' };
});

import { EventPageSection } from './EventPageSection';

const EMPTY_SLOT: AssetSlotState = { previewUrl: null, error: null, uploading: false };
const EMPTY_ASSETS: Record<EventAssetType, AssetSlotState> = {
  banner: EMPTY_SLOT, thumbnail: EMPTY_SLOT, teaserVideo: EMPTY_SLOT,
};

let form: UseFormReturn<CreateEventPageValues>;

function Harness({
  assets = EMPTY_ASSETS, onPickAsset = vi.fn(),
}: { assets?: Record<EventAssetType, AssetSlotState>; onPickAsset?: (t: EventAssetType, f: File | null) => void }) {
  form = useForm<CreateEventPageValues>({ defaultValues: CREATE_EVENT_PAGE_DEFAULTS });
  return (
    <EventPageSection
      control={form.control}
      register={form.register}
      errors={form.formState.errors}
      setValue={form.setValue}
      assets={assets}
      onPickAsset={onPickAsset}
    />
  );
}

function imageOf(sizeMb: number, type = 'image/png'): File {
  const file = new File(['x'], 'capa.png', { type });
  Object.defineProperty(file, 'size', { value: sizeMb * 1024 * 1024 });
  return file;
}

vi.setConfig({ testTimeout: 90_000 });

describe('EventPageSection', () => {
  it('a 12 MB cover shows the size error and is not picked', () => {
    const onPickAsset = vi.fn();
    render(<Harness onPickAsset={onPickAsset} />);
    fireEvent.change(screen.getByLabelText('cover'), { target: { files: [imageOf(12)] } });
    expect(screen.getByText('coverTooBig')).toBeInTheDocument();
    expect(onPickAsset).not.toHaveBeenCalled();
  });

  it('a valid cover calls onPickAsset("banner", file)', () => {
    const onPickAsset = vi.fn();
    render(<Harness onPickAsset={onPickAsset} />);
    const file = imageOf(2, 'image/webp');
    fireEvent.change(screen.getByLabelText('cover'), { target: { files: [file] } });
    expect(onPickAsset).toHaveBeenCalledWith('banner', file);
    expect(screen.queryByText('coverTooBig')).not.toBeInTheDocument();
  });

  it('shows the preview url when assets.banner.previewUrl is set', () => {
    render(<Harness assets={{ ...EMPTY_ASSETS, banner: { ...EMPTY_SLOT, previewUrl: 'blob:capa' } }} />);
    expect(screen.getByRole('img', { name: 'cover' })).toHaveAttribute('src', 'blob:capa');
  });

  it('shows the upload error that comes from the page', () => {
    render(<Harness assets={{ ...EMPTY_ASSETS, thumbnail: { ...EMPTY_SLOT, error: 'Falhou o envio' } }} />);
    expect(screen.getByText('Falhou o envio')).toBeInTheDocument();
  });

  it('toggling dinheiro público sets publiclyFunded', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);
    await user.click(screen.getByRole('switch', { name: 'publiclyFunded' }));
    expect(form.getValues('publiclyFunded')).toBe(true);
  });

  it('shows the character count at 10+', () => {
    render(<Harness />);
    const description = screen.getByLabelText('description');
    fireEvent.change(description, { target: { value: '123456789' } });
    expect(screen.getByText('descriptionHint')).toBeInTheDocument();
    fireEvent.change(description, { target: { value: 'Uma noite de jazz.' } });
    expect(screen.getByText('descriptionCount:18')).toBeInTheDocument();
    expect(form.getValues('description')).toBe('Uma noite de jazz.');
  });

  it('adds a keyword', async () => {
    const user = userEvent.setup({ delay: null });
    render(<Harness />);
    await user.type(screen.getByPlaceholderText('tagsPlaceholder'), 'jazz{Enter}');
    expect(form.getValues('tags')).toEqual(['jazz']);
  });
});
