import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render as rtlRender, screen, fireEvent, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import pt from '../../../../shared/i18n-messages/pt.json';
import en from '../../../../shared/i18n-messages/en.json';
import { IngestCredentials } from './IngestCredentials';

const render = (ui: ReactElement, locale: 'pt' | 'en' = 'pt') =>
  rtlRender(<NextIntlClientProvider locale={locale} messages={locale === 'pt' ? pt : en}>{ui}</NextIntlClientProvider>);

const LONG_URL =
  'srt://192.168.18.155:8891?streamid=publish:cam_64622481ca6c26e008832c8440353aeb&latency=200&mode=caller' +
  '&extra=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

const R1_URL = 'srt://h:8890?streamid=publish:cam_1:publisher:abc123&latency=200&mode=caller';
const R1_URL_MASKED = 'srt://h:8890?streamid=publish:cam_1:publisher:••••••••&latency=200&mode=caller';

let ingestUrl = LONG_URL;

vi.mock('../queries/ingest.queries', () => ({
  useCameraIngestQuery: () => ({
    data: {
      streamKey: 'sk_abcdef123456',
      ingest: { url: ingestUrl, host: '192.168.18.155', port: 8891, latency: 200 },
    },
    isLoading: false,
    isError: false,
  }),
}));

const regenerate = vi.fn();
vi.mock('../mutations/ingest.mutations', () => ({
  useRegenerateCameraKeyMutation: () => ({ mutate: regenerate, isPending: false }),
}));

describe('IngestCredentials', () => {
  const originalClipboard = navigator.clipboard;

  beforeEach(() => {
    ingestUrl = LONG_URL;
    regenerate.mockReset();
  });

  afterEach(() => {
    // The masking test replaces navigator.clipboard wholesale (jsdom doesn't
    // implement it) — restore it so a later test file/suite in the same
    // worker doesn't inherit this test's writeText mock.
    Object.defineProperty(navigator, 'clipboard', {
      value: originalClipboard,
      writable: true,
      configurable: true,
    });
  });

  it('renders the full SRT URL (150+ chars) with a copy action, not truncated', () => {
    render(<IngestCredentials cameraId="cam-1" />);

    fireEvent.click(screen.getByText('Credenciais OBS'));

    expect(LONG_URL.length).toBeGreaterThan(150);
    expect(screen.getByText(LONG_URL)).toBeDefined();
    expect(screen.getAllByTitle('Copiar').length).toBeGreaterThan(0);
  });

  it('masks the publish secret in the displayed SRT URL but copies the full URL', async () => {
    ingestUrl = R1_URL;
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<IngestCredentials cameraId="cam-1" />);
    fireEvent.click(screen.getByText('Credenciais OBS'));

    expect(screen.getByText(R1_URL_MASKED)).toBeDefined();
    expect(screen.queryByText(R1_URL)).toBeNull();

    fireEvent.click(screen.getAllByTitle('Copiar')[0]);
    expect(writeText).toHaveBeenCalledWith(R1_URL);
  });
  it('shows the credentials without the toggle click when defaultOpen', () => {
    render(<IngestCredentials cameraId="cam-1" defaultOpen />);

    expect(screen.getByText('Chave de transmissão')).toBeDefined();
    expect(screen.getByText('Ocultar credenciais')).toBeDefined();
  });

  it('speaks the organizer\'s language', () => {
    render(<IngestCredentials cameraId="cam-1" defaultOpen />, 'en');

    expect(screen.getByText('Hide credentials')).toBeDefined();
    expect(screen.getByText('Stream key')).toBeDefined();
    expect(screen.getByText('Latency: 200ms')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Change key' })).toBeDefined();
    expect(screen.queryByText(/Ocultar|Latência|Rotacionar/)).toBeNull();
  });

  it('asks in a dialog before changing the key, never with window.confirm', async () => {
    const nativeConfirm = vi.spyOn(window, 'confirm');
    render(<IngestCredentials cameraId="cam-1" defaultOpen />);

    fireEvent.click(screen.getByRole('button', { name: 'Trocar chave' }));
    const dialog = await screen.findByRole('dialog', { name: 'Trocar a chave?' });
    expect(dialog.textContent).toMatch(/antiga para de funcionar/);
    expect(dialog.textContent).toMatch(/encoder/);

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(regenerate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Trocar chave' }));
    const again = await screen.findByRole('dialog');
    fireEvent.click(Array.from(again.querySelectorAll('button')).find((b) => b.textContent?.includes('Trocar chave'))!);
    expect(regenerate).toHaveBeenCalledTimes(1);
    expect(nativeConfirm).not.toHaveBeenCalled();
  });

  it('copy and reveal icons are named buttons of type button that keep their handlers', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<IngestCredentials cameraId="cam-1" defaultOpen />);

    const copy = screen.getAllByRole('button', { name: 'Copiar' });
    copy.forEach((button) => expect(button).toHaveAttribute('type', 'button'));
    fireEvent.click(copy[copy.length - 1]);
    expect(writeText).toHaveBeenCalledWith('sk_abcdef123456');

    const reveal = screen.getByRole('button', { name: 'Mostrar' });
    expect(reveal).toHaveAttribute('type', 'button');
    expect(screen.queryByText('sk_abcdef123456')).toBeNull();
    fireEvent.click(reveal);
    expect(screen.getByText('sk_abcdef123456')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Ocultar' })).toHaveAttribute('type', 'button');
  });

  it('change-key button is a named button of type button and still asks first', async () => {
    render(<IngestCredentials cameraId="cam-1" defaultOpen />);

    const change = screen.getByRole('button', { name: 'Trocar chave' });
    expect(change).toHaveAttribute('type', 'button');
    fireEvent.click(change);
    expect(await screen.findByRole('dialog', { name: 'Trocar a chave?' })).toBeDefined();
    expect(regenerate).not.toHaveBeenCalled();
  });
});
