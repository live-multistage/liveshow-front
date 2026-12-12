import pt from '../../../shared/i18n-messages/pt.json';

type MessageTree = { [key: string]: MessageTree | string };

const PLURAL = /\{(\w+), plural, one \{([^}]*)\} other \{([^}]*)\}\}/g;

// Resolves keys against the real pt-BR messages so tests assert the copy a buyer
// sees. Supports simple `{name}` placeholders and the `one`/`other` plural form.
export function translatePt(namespace: string | undefined, key: string, values: Record<string, unknown> = {}): string {
  const path = [...(namespace ? [namespace] : []), ...key.split('.')];
  let node: MessageTree | string | undefined = pt as unknown as MessageTree;
  for (const part of path) {
    node = typeof node === 'object' ? node[part] : undefined;
  }
  if (typeof node !== 'string') return key;

  return node
    .replace(PLURAL, (_match, name: string, one: string, other: string) => {
      const count = Number(values[name]);
      return (count === 1 ? one : other).replace('#', String(count));
    })
    .replace(/\{(\w+)\}/g, (_match, name: string) => String(values[name] ?? `{${name}}`));
}

export function useTranslationsPt(namespace?: string) {
  return (key: string, values?: Record<string, unknown>) => translatePt(namespace, key, values);
}
