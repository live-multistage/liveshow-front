import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CreateOrganizationForm } from './CreateOrganizationForm';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const mocks = vi.hoisted(() => ({ createPending: false }));

vi.mock('../mutations/create-organization.mutation', () => ({
  useCreateOrganizationMutation: () => ({ mutate: vi.fn(), isPending: mocks.createPending }),
}));

describe('CreateOrganizationForm — create feedback', () => {
  beforeEach(() => {
    mocks.createPending = false;
  });

  it('marks the create button busy and disabled while the request is pending', () => {
    mocks.createPending = true;
    render(<CreateOrganizationForm />);

    const create = screen.getByRole('button', { name: 'creating' });
    expect(create).toHaveAttribute('aria-busy', 'true');
    expect(create).toBeDisabled();
  });
});
