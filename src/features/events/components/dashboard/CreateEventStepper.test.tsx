import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import pt from '../../../../../shared/i18n-messages/pt.json';
import { CreateEventStepper } from './CreateEventStepper';

describe('CreateEventStepper', () => {
  it('no longer has a stream step: the wizard ends on the images step', () => {
    render(
      <NextIntlClientProvider locale="pt" messages={pt}>
        <CreateEventStepper current={5} />
      </NextIntlClientProvider>,
    );
    const { info, location, production, tickets, images } = pt.createEvent.steps;
    const shown = [...document.querySelectorAll('span')].map((n) => n.textContent).filter(Boolean);
    expect(shown).toEqual([info, location, production, tickets, images]);
  });
});
