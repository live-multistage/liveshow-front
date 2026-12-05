import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

import { SignalBadge } from './SignalBadge';

describe('SignalBadge', () => {
  it('says the camera is transcoding while the server encodes', () => {
    const { container } = render(<SignalBadge live jobStatus="RUNNING" jobMode="ladder" />);
    expect(container.textContent).toBe('jobRUNNING');
  });

  // Nothing is encoded on edge-ladder: every rung is a copy of the source.
  it('says on air when the job copies the source ladder', () => {
    const { container } = render(<SignalBadge live jobStatus="RUNNING" jobMode="edge-ladder" />);
    expect(container.textContent).toBe('jobRunningEdgeLadder');
  });

  it('keeps failure and no-signal ahead of the mode', () => {
    expect(render(<SignalBadge live jobStatus="FAILED" jobMode="edge-ladder" />).container.textContent).toBe('transcodeFailed');
    expect(render(<SignalBadge live={false} jobMode="edge-ladder" />).container.textContent).toBe('noSignal');
  });
});
