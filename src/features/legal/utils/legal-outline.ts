export interface LegalHeading {
  /** Line of the heading in the source, 1-based: how the renderer finds the id. */
  line: number;
  text: string;
  id: string;
}

function slug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** The `##` headings of a legal document, with ids that never repeat. */
export function legalHeadings(source: string): LegalHeading[] {
  const used = new Map<string, number>();
  return source.split('\n').flatMap((raw, index) => {
    const match = /^##\s+(.+?)\s*#*\s*$/.exec(raw);
    if (!match) return [];
    const text = match[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '');
    const base = slug(text) || 'secao';
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    return [{ line: index + 1, text, id: seen ? `${base}-${seen + 1}` : base }];
  });
}

/**
 * Takes the opening paragraph out so the page can show it at the top. Only
 * plain text moves: a paragraph with links or emphasis stays in the body.
 */
export function splitIntro(source: string): { intro: string; body: string } {
  const [first = '', ...rest] = source.trim().split(/\n\s*\n/);
  if (!rest.length || /[[\]*_`<|]|^\s*(#|[-+>]\s|\d+\.\s)/.test(first)) return { intro: '', body: source };
  return { intro: first.replace(/\s+/g, ' '), body: rest.join('\n\n') };
}
