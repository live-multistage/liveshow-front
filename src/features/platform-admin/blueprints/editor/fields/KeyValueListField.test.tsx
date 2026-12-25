import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock('../../queries/blueprint-secrets.queries', () => ({ useBlueprintSecretsQuery: () => ({ data: [] }) }));

import { KeyValueListField } from './KeyValueListField';

describe('KeyValueListField remove row', () => {
  it('is a named button that removes its row', () => {
    const onChange = vi.fn();
    render(
      <KeyValueListField
        id="headers"
        label="Headers"
        value={[{ name: 'x-a', value: '1' }, { name: 'x-b', value: '2' }]}
        maxItems={5}
        fields={[]}
        allowSecrets={false}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'editor.fields.removeRow' })[0]);

    expect(onChange).toHaveBeenCalledWith([{ name: 'x-b', value: '2' }]);
  });
});
