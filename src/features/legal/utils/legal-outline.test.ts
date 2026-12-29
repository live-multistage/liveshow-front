import { describe, expect, it } from 'vitest';
import { legalHeadings, splitIntro } from './legal-outline';

describe('legalHeadings', () => {
  it('lists only the ## headings, with accent-free ids and their line', () => {
    expect(legalHeadings('# T\n\n## Retenção de dados\n\ntexto\n\n### sub\n\n## Seus direitos (Art. 18)')).toEqual([
      { line: 3, text: 'Retenção de dados', id: 'retencao-de-dados' },
      { line: 9, text: 'Seus direitos (Art. 18)', id: 'seus-direitos-art-18' },
    ]);
  });

  it('never repeats an id', () => {
    expect(legalHeadings('## Dados\n## Dados').map((h) => h.id)).toEqual(['dados', 'dados-2']);
  });
});

describe('splitIntro', () => {
  it('moves a plain opening paragraph out of the body', () => {
    expect(splitIntro('Esta política explica.\n\n## A\n\nb')).toEqual({ intro: 'Esta política explica.', body: '## A\n\nb' });
  });

  it('leaves the document whole when it opens with a heading, a link or nothing else', () => {
    for (const source of ['## A\n\nb', 'Veja [isto](/x).\n\n## A', 'Só um parágrafo.']) {
      expect(splitIntro(source)).toEqual({ intro: '', body: source });
    }
  });
});
