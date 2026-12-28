import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Carousel } from './Carousel';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('Carousel arrows', () => {
  const scrollBy = vi.fn();

  beforeEach(() => {
    scrollBy.mockClear();
    Element.prototype.scrollBy = scrollBy;
  });

  it('renders the arrows as type="button" buttons with accessible names', () => {
    render(
      <Carousel>
        <Carousel.Item>card</Carousel.Item>
      </Carousel>,
    );

    const left = screen.getByRole('button', { name: 'scrollLeft' });
    const right = screen.getByRole('button', { name: 'scrollRight' });

    expect(left.tagName).toBe('BUTTON');
    expect(right.tagName).toBe('BUTTON');
    expect(left.getAttribute('type')).toBe('button');
    expect(right.getAttribute('type')).toBe('button');
  });

  it('scrolls the track forward and back when the arrows are clicked', () => {
    render(
      <Carousel>
        <Carousel.Item>card</Carousel.Item>
      </Carousel>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'scrollRight' }));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 600, behavior: 'smooth' });

    fireEvent.click(screen.getByRole('button', { name: 'scrollLeft' }));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -600, behavior: 'smooth' });
  });
});
