import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CheckInPageContent } from './CheckInPageContent';

vi.mock('next/navigation', () => ({ useParams: () => ({ eventId: 'event-1' }) }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: undefined, refetch: vi.fn() }) }));
vi.mock('html5-qrcode', () => ({ Html5Qrcode: vi.fn() }));
vi.mock('../services/ticketing.service', () => ({
  ticketingService: {
    getCheckInSummary: vi.fn(),
    getEntryPassPublicKey: vi.fn(() => new Promise(() => {})),
    checkIn: vi.fn(() => new Promise(() => {})),
  },
}));
vi.mock('../utils/entry-pass-offline', () => ({
  cachePublicKey: vi.fn(),
  parseQrToken: vi.fn(),
  verifyQrTokenOffline: vi.fn(),
  isLocallyRedeemed: vi.fn(),
  markLocallyRedeemed: vi.fn(),
  flushOfflineQueue: vi.fn(),
}));

describe('CheckInPageContent — manual code', () => {
  it('the validate button is busy and disabled while the check-in is pending', async () => {
    render(<CheckInPageContent />);
    fireEvent.change(screen.getByLabelText('Código de entrada manual'), { target: { value: 'ABC123' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Validar' }).closest('form')!);

    const busy = await screen.findByRole('button', { name: 'Validando…' });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(busy).toBeDisabled();
  });
});
