import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import BroadcasterDockLayout from './layout';

vi.mock('next-intl', () => ({
  NextIntlClientProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="intl-provider">{children}</div>
  ),
}));

describe('BroadcasterDockLayout', () => {
  it('wraps the dock in a client translation provider', () => {
    render(<BroadcasterDockLayout><span>dock</span></BroadcasterDockLayout>);
    expect(screen.getByTestId('intl-provider')).toContainElement(screen.getByText('dock'));
  });
});
