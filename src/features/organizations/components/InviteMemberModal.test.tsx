import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { InviteMemberModal } from './InviteMemberModal';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

describe('InviteMemberModal — send feedback', () => {
  it('marks the send button busy and disabled while the invite is pending', () => {
    render(
      <InviteMemberModal isOpen onClose={vi.fn()} onInvite={vi.fn()} isPending />,
    );

    const submit = screen.getByRole('button', { name: 'Enviando...' });
    expect(submit).toHaveAttribute('aria-busy', 'true');
    expect(submit).toBeDisabled();
  });
});
