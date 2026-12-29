import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { LegalMarkdown } from './LegalMarkdown';

describe('LegalMarkdown', () => {
  it('renders headings, lists and links', () => {
    const { container } = render(<LegalMarkdown source={'## Dados\n\n- a\n- b\n\n[config](/settings)'} />);
    expect(container.querySelector('h2')?.textContent).toBe('Dados');
    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/settings');
  });

  it('drops raw HTML instead of rendering it', () => {
    const { container } = render(<LegalMarkdown source={'<script>alert(1)</script><img src=x onerror=alert(1)> ok'} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('marks external links noopener', () => {
    const { container } = render(<LegalMarkdown source={'[x](https://example.com)'} />);
    expect(container.querySelector('a')?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('treats protocol-relative links as external', () => {
    const { container } = render(<LegalMarkdown source={'[x](//evil.example/x)'} />);
    const a = container.querySelector('a');
    expect(a?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a?.getAttribute('target')).toBe('_blank');
  });

  it('neutralizes javascript: links', () => {
    const { container } = render(<LegalMarkdown source={'[x](javascript:alert(1))'} />);
    expect(container.querySelector('a')?.getAttribute('href') ?? '').not.toMatch(/^javascript:/);
  });

  it('splits "label: text" without changing a character', () => {
    const { container } = render(<LegalMarkdown source={'Nota fiscal: nome e [política](/p).'} />);
    expect(container.querySelector('p > strong')?.textContent).toBe('Nota fiscal:');
    expect(container.querySelector('p')?.textContent).toBe('Nota fiscal: nome e política.');
    expect(container.querySelector('p a')?.getAttribute('href')).toBe('/p');
  });

  it('leaves an introduction that only ends in a colon alone', () => {
    const { container } = render(<LegalMarkdown source={'Compartilhamos com quem precisa:\n\n- a'} />);
    expect(container.querySelector('p > strong')).toBeNull();
  });

  it('gives each heading the id the index links to', () => {
    const { container } = render(<LegalMarkdown source={'## Dados\n\nx\n\n## Dados'} />);
    expect([...container.querySelectorAll('h2')].map((h) => h.id)).toEqual(['dados', 'dados-2']);
  });
});
