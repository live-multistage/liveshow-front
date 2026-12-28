import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PosterFilters, type PosterFilter } from './PosterControls';

type Id = 'all' | 'live' | 'free';
const filters = (live?: number, free?: number): PosterFilter<Id>[] => [
  { id: 'all', label: 'Todos', count: 3 },
  { id: 'live', label: 'Ao vivo', count: live },
  { id: 'free', label: 'Gratuitos', count: free },
];
const setup = (list: PosterFilter<Id>[], value: Id = 'all') => {
  const onChange = vi.fn();
  render(<PosterFilters label="Filtrar" filters={list} allId="all" value={value} onChange={onChange} />);
  return onChange;
};

describe('PosterFilters', () => {
  it('offers only the filters that find something', () => {
    const onChange = setup(filters(2, 0));
    expect(screen.queryByRole('button', { name: /Gratuitos/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ao vivo/ }));
    expect(onChange).toHaveBeenCalledWith('live');
  });

  it('keeps the active filter visible at zero, so it can be left', () => {
    setup(filters(0, 0), 'live');
    expect(screen.getByRole('button', { name: /Ao vivo/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Todos/ })).toBeInTheDocument();
  });

  it('is not there when "all" is the only choice', () => {
    setup(filters(0, 0));
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('offers every filter while the counts load', () => {
    setup(filters());
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
});
