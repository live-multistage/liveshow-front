import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Dialog, DialogContent, DialogTitle } from './dialog';

describe('DialogContent', () => {
  it('opens as a side panel when side="right"', () => {
    render(
      <Dialog open>
        <DialogContent side="right" aria-describedby={undefined}>
          <DialogTitle>Configurar envio</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    const panel = screen.getByRole('dialog', { name: 'Configurar envio' });
    expect(panel).toHaveAttribute('data-side', 'right');
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('keeps the centered modal by default and can drop the corner close', () => {
    render(
      <Dialog open>
        <DialogContent hideClose aria-describedby={undefined}>
          <DialogTitle>Modal</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByRole('dialog', { name: 'Modal' })).toHaveAttribute('data-side', 'center');
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  });
});
