import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { PreviewDialog } from './PreviewDialog';
import { renderPt } from './test-utils';

describe('PreviewDialog', () => {
  it('shows the preview under Como o público vê when open', () => {
    renderPt(
      <PreviewDialog open onOpenChange={() => {}}>
        <p>prévia</p>
      </PreviewDialog>,
    );
    expect(screen.getByRole('dialog', { name: 'Como o público vê' })).toHaveTextContent('prévia');
  });

  it('renders nothing when closed', () => {
    renderPt(
      <PreviewDialog open={false} onOpenChange={() => {}}>
        <p>prévia</p>
      </PreviewDialog>,
    );
    expect(screen.queryByText('prévia')).not.toBeInTheDocument();
  });
});
