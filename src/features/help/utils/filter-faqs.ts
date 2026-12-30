import type { FaqCategory, FaqEntry } from '../types/faq.types';

/**
 * A busca precisa olhar a RESPOSTA também, não só a pergunta: quem procura
 * "reembolso" ou "multicâmera" costuma usar a palavra que está no corpo do
 * texto, não a que abre a pergunta. Por isso o chamador passa o texto já
 * traduzido — o filtro não sabe de i18n.
 */
export interface SearchableFaq extends FaqEntry {
  question: string;
  answer: string;
}

/** Minúsculas e sem acento, um caractere para cada caractere: as posições valem no texto original. */
export function normalizeText(text: string): string {
  return Array.from(text, (char) => {
    const plain = char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    return plain.length === char.length ? plain : char;
  }).join('');
}

/** Parte o texto em volta do primeiro trecho achado, para destacá-lo. */
export function splitMatch(text: string, query: string): [string, string, string] | null {
  const wanted = normalizeText(query.trim());
  const start = wanted ? normalizeText(text).indexOf(wanted) : -1;
  if (start < 0) return null;
  const end = start + wanted.length;
  return [text.slice(0, start), text.slice(start, end), text.slice(end)];
}

export function filterFaqs(
  faqs: SearchableFaq[],
  { query = '', category = null }: { query?: string; category?: FaqCategory | null } = {},
): SearchableFaq[] {
  const normalized = normalizeText(query.trim());

  return faqs.filter((faq) => {
    if (category && faq.category !== category) return false;
    if (!normalized) return true;
    return normalizeText(`${faq.question} ${faq.answer}`).includes(normalized);
  });
}
