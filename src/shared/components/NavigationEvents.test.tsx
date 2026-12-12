import { render, fireEvent, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { NavigationEvents } from './NavigationEvents';
import { useNavigationLoadingStore } from '@/shared/stores/navigation-loading.store';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

describe('NavigationEvents', () => {
  beforeEach(() => {
    act(() => useNavigationLoadingStore.getState().stop());
  });

  it('starts the loading overlay on an internal link click', () => {
    const { getByText } = render(
      <>
        <NavigationEvents />
        <a href="/events/abc">Evento</a>
      </>,
    );
    fireEvent.click(getByText('Evento'));
    expect(useNavigationLoadingStore.getState().isNavigating).toBe(true);
  });

  it('ignores clicks a nested control already cancelled (e.g. the wishlist heart inside a card link)', () => {
    const { getByRole } = render(
      <>
        <NavigationEvents />
        <a href="/events/abc">
          {/* In the app React listens on document (App Router hydrates the whole document), so the
              heart's stopPropagation can't keep the click from our document listener; only
              preventDefault survives. Here React listens on the test container, so model just that. */}
          <button type="button" onClick={(e) => e.preventDefault()}>
            Favoritar
          </button>
        </a>
      </>,
    );
    fireEvent.click(getByRole('button', { name: 'Favoritar' }));
    expect(useNavigationLoadingStore.getState().isNavigating).toBe(false);
  });
});
