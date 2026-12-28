import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OrganizationForm } from './OrganizationForm';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key, useLocale: () => 'pt' }));

describe('OrganizationForm — save feedback', () => {
  it('marks the save button busy and disabled while the save is pending', () => {
    render(<OrganizationForm onSubmit={vi.fn()} isPending />);

    const save = screen.getByRole('button', { name: 'Salvando...' });
    expect(save).toHaveAttribute('aria-busy', 'true');
    expect(save).toBeDisabled();
  });
});
