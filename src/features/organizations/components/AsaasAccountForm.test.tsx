import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AsaasAccountForm } from './AsaasAccountForm';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key, useLocale: () => 'pt' }));

describe('AsaasAccountForm — submit feedback', () => {
  it('marks the submit button busy and disabled while the account is being created', () => {
    render(<AsaasAccountForm isPending error={null} onSubmit={vi.fn()} onCancel={vi.fn()} />);

    const submit = screen.getByRole('button', { name: 'asaas.submitting' });
    expect(submit).toHaveAttribute('aria-busy', 'true');
    expect(submit).toBeDisabled();
  });
});
