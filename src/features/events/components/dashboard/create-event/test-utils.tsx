import type { ReactNode } from 'react';
import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import pt from '../../../../../../shared/i18n-messages/pt.json';
import type { PublishItemKey, PublishItemState, PublishReadiness } from './types';

export function renderPt(ui: ReactNode) {
  return render(
    <NextIntlClientProvider locale="pt" messages={pt} timeZone="America/Sao_Paulo">
      {ui}
    </NextIntlClientProvider>,
  );
}

const REQUIRED: PublishItemKey[] = ['title', 'date', 'ticket', 'description'];

/** Readiness with the given required items done; cover/stream stay recommended. */
export function readinessWith(
  done: PublishItemKey[],
  over: Partial<PublishReadiness> & { states?: Partial<Record<PublishItemKey, PublishItemState>> } = {},
): PublishReadiness {
  const { states = {}, ...rest } = over;
  const missing = REQUIRED.filter((k) => !done.includes(k));
  const blockedByLibras = rest.blockedByLibras ?? false;
  return {
    items: [
      ...REQUIRED.map((key) => ({ key, state: states[key] ?? (done.includes(key) ? 'done' : 'todo'), required: true })),
      { key: 'cover' as const, state: states.cover ?? 'soft', required: false },
      { key: 'stream' as const, state: states.stream ?? 'soft', required: false },
    ],
    doneRequired: REQUIRED.length - missing.length,
    totalRequired: 4,
    missing,
    blockedByLibras,
    canPublish: missing.length === 0 && !blockedByLibras,
    ...rest,
  };
}
