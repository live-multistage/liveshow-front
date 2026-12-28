import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { LockedStreamOffer } from '../types/live.types';
import { LockedStreamItem } from './LockedStreamItem';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/features/streams/utils/stream-labels', () => ({
  useStreamLabels: () => ({ stream: (node: { title: string | null }) => node.title ?? 'Stream' }),
}));

const locked = {
  id: 'str-2',
  title: 'Palco 2',
  position: 2,
  live: true,
  offer: { priceCents: 1500, currency: 'BRL' },
} as unknown as LockedStreamOffer;

describe('LockedStreamItem', () => {
  it('keeps the unlock action as a button that hands the stream to onUnlock', () => {
    const onUnlock = vi.fn();
    render(<LockedStreamItem locked={locked} siblings={[]} status="ao vivo" pending={false} onUnlock={onUnlock} />);

    fireEvent.click(screen.getByRole('button', { name: 'unlockFullEvent' }));

    expect(onUnlock).toHaveBeenCalledWith(locked);
  });

  it('is disabled and busy while the unlock is pending', () => {
    render(<LockedStreamItem locked={locked} siblings={[]} status="ao vivo" pending onUnlock={vi.fn()} />);

    const button = screen.getByRole('button', { name: 'unlockFullEvent' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });
});
