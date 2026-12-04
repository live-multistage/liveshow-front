import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import { GoogleTagManager } from './google-tag-manager';

vi.mock('next/script', () => ({
  __esModule: true,
  default: ({ id }: { id: string }) => <span data-testid={id} />,
}));

describe('GoogleTagManager', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', 'GTM-TEST');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('loads nothing without consent', () => {
    const { queryByTestId } = render(<GoogleTagManager />);
    expect(queryByTestId('gtm-loader')).toBeNull();
  });

  it('loads nothing when no container id is configured', () => {
    vi.stubEnv('NEXT_PUBLIC_GTM_ID', '');
    localStorage.setItem('ls_analytics_consent', 'granted');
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
