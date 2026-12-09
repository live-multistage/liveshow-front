// Runs the real translator: the component tests mock useTranslations as an
// identity function and can't see a malformed ICU message.
import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import pt from '../../../../shared/i18n-messages/pt.json';
import en from '../../../../shared/i18n-messages/en.json';
import es from '../../../../shared/i18n-messages/es.json';

describe('fiscal issuer copy renders through real ICU', () => {
  // QA 2026-12-05: an unquoted {orderId} made next-intl fall back to the raw key.
  it.each([['pt', pt], ['en', en], ['es', es]] as const)('%s shows the literal {orderId} placeholder', (locale, messages) => {
    const t = createTranslator({ locale, messages, namespace: 'platformAdmin.fiscal.issuer' });
    expect(t('serviceDescriptionTemplate')).toContain('(use {orderId})'.replace('use', locale === 'es' ? 'usa' : 'use'));
  });
});
