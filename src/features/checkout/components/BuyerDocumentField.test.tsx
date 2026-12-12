import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BuyerDocumentField } from './BuyerDocumentField';

const labels = { label: 'CPF', hint: 'h', invalid: 'inv' };

describe('BuyerDocumentField', () => {
  it('reports the digits and their validity to the parent, whatever mask the user typed', () => {
    const onChange = vi.fn();
    render(<BuyerDocumentField value="" onChange={onChange} labels={labels} />);
    fireEvent.change(screen.getByLabelText('CPF'), { target: { value: '529.982.247-25' } });
    expect(onChange).toHaveBeenLastCalledWith({ value: '52998224725', valid: true });
    fireEvent.change(screen.getByLabelText('CPF'), { target: { value: '111' } });
    expect(onChange).toHaveBeenLastCalledWith({ value: '111', valid: false });
  });

  it('shows the CPF masked while the parent keeps the digits', () => {
    render(<BuyerDocumentField value="52998224725" onChange={vi.fn()} labels={labels} />);
    expect(screen.getByLabelText('CPF')).toHaveValue('529.982.247-25');
  });

  it('shows no error before the field is left, even when the value is invalid', () => {
    render(<BuyerDocumentField value="111" onChange={vi.fn()} labels={labels} />);
    expect(screen.queryByText('inv')).not.toBeInTheDocument();
    expect(screen.getByLabelText('CPF')).toHaveAttribute('aria-invalid', 'false');
  });

  it('shows the invalid hint once the field has been left with an invalid value', () => {
    render(<BuyerDocumentField value="111" onChange={vi.fn()} labels={labels} />);
    fireEvent.blur(screen.getByLabelText('CPF'));
    expect(screen.getByText('inv')).toBeInTheDocument();
    expect(screen.getByLabelText('CPF')).toHaveAttribute('aria-invalid', 'true');
  });

  it('tells the parent when the field is left, so it can show a missing-value error', () => {
    const onBlur = vi.fn();
    render(<BuyerDocumentField value="" onChange={vi.fn()} labels={labels} onBlur={onBlur} />);
    fireEvent.blur(screen.getByLabelText('CPF'));
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});
