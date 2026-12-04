import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { GoogleTagManager } from './google-tag-manager';

vi.mock('next/script', () => ({
  __esModule: true,
  default: ({ id }: { id: string }) => <span data-testid={id} />,
}));

describe('GoogleTagManager', () => {
  beforeEach(() => localStorage.clear());

  it('loads nothing without consent', () => {
    const { queryByTestId } = render(<GoogleTagManager />);
    expect(queryByTestId('gtm-loader')).toBeNull();
  });

  it('loads the tag once the visitor opted in', () => {
    localStorage.setItem('ls_analytics_consent', 'granted');
    const { getByTestId } = render(<GoogleTagManager />);
    expect(getByTestId('gtm-loader')).toBeTruthy();
    expect(getByTestId('gtm-init')).toBeTruthy();
  });
});
