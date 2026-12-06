import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import pt from '../../../../../shared/i18n-messages/pt.json';
import { deriveReadiness } from '../../utils/readiness';
import type { TreeCamera } from '../../queries/stream-tree.queries';
import { InlineName } from './parts';
import { ReadinessStrip } from './ReadinessStrip';

const wrap = (ui: ReactNode) => render(<NextIntlClientProvider locale="pt" messages={pt}>{ui}</NextIntlClientProvider>);

describe('InlineName', () => {
  it('saves on Enter, reverts on Esc and shows the default as placeholder', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    wrap(<InlineName name={null} fallback="Câmera 1" ariaLabel="Nome" onSave={onSave} />);
    const field = screen.getByRole('textbox', { name: 'Nome' });
    expect(field).toHaveAttribute('placeholder', 'Câmera 1');

    await user.type(field, 'Palco{Escape}');
    expect(field).toHaveValue('');
    expect(onSave).not.toHaveBeenCalled();

    await user.type(field, 'Plateia{Enter}');
    expect(onSave).toHaveBeenCalledWith('Plateia');
  });
});

describe('InlineName width', () => {
  it('reserves extra room for an uppercase name so the default is not clipped', () => {
    wrap(<InlineName name={null} fallback="Escenario principal" ariaLabel="Nome" onSave={vi.fn()} uppercase />);
    expect(Number(screen.getByRole('textbox', { name: 'Nome' }).getAttribute('size'))).toBeGreaterThanOrEqual(27);
  });
});

describe('ReadinessStrip on a phone', () => {
  const cam = (id: string, label: string, ever = false, live = false): TreeCamera =>
    ({ camera: { id } as TreeCamera['camera'], feedId: 'f', label, stageLabel: 'Palco principal', ever, live });
  const actions = {
    prepare: vi.fn(), preparing: false, start: vi.fn(), starting: false,
    configure: vi.fn(), undo: vi.fn(), undoing: false,
  };

  it('shows "Passo k de 4", expands to the four steps and docks the next step at the bottom', async () => {
    const user = userEvent.setup();
    const cameras = [cam('c1', 'Câmera 1', true, true), cam('c2', 'Câmera 2')];
    const readiness = deriveReadiness('READY', cameras.map((c) => ({ ...c, id: c.camera.id })));
    wrap(
      <ReadinessStrip status="READY" readiness={readiness} cameras={cameras} multiStage={false}
        summary="" mobile actions={actions} preview={null} />,
    );

    expect(screen.getByText('Passo 2 de 4')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(readiness.doneCount));
    expect(screen.queryByRole('list')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Passo 2 de 4/ }));
    expect(screen.getAllByRole('listitem')).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: /Câmera 2/ }));
    expect(actions.configure).toHaveBeenCalledWith('c2');
  });
});
