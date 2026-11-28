import { describe, it, expect, vi } from 'vitest';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { render, screen } from '@testing-library/react';
import { ContactPageContent, CONTACT_EMAIL } from './ContactPageContent';

describe('ContactPageContent', () => {
  it('renders exactly one h1 with the page title', () => {
    render(<ContactPageContent />);
    expect(screen.getByRole('heading', { level: 1, name: 'title' })).toBeInTheDocument();
  });

  it('offers the support email as a mailto link', () => {
    render(<ContactPageContent />);
    expect(screen.getByRole('link', { name: 'emailAction' })).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`);
  });

  it('points to the help center and the partner page', () => {
    render(<ContactPageContent />);
    expect(screen.getByRole('link', { name: 'helpAction' })).toHaveAttribute('href', '/help');
    expect(screen.getByRole('link', { name: 'organizerAction' })).toHaveAttribute('href', '/be-partner');
  });
});
