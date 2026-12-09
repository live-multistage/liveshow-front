import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TranscodeModeNotice } from './TranscodeModeNotice';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

describe('TranscodeModeNotice', () => {
  it('tells the organizer how to fix a source that forces the full ladder', () => {
    render(<TranscodeModeNotice mode="ladder" modeReason="gop" />);
    const notice = screen.getByRole('status');
    expect(notice.textContent).toContain('ladderNoticeTitle');
    expect(notice.textContent).toContain('ladderReasonGop');
  });

  it.each([
    ['gop-jitter', 'ladderReasonGopJitter'],
    ['profile', 'ladderReasonProfile'],
    ['codec', 'ladderReasonCodec'],
    ['height', 'ladderReasonHeight'],
    ['bitrate', 'ladderReasonBitrate'],
  ] as const)('explains %s', (reason, key) => {
    render(<TranscodeModeNotice mode="ladder" modeReason={reason} />);
    expect(screen.getByRole('status').textContent).toContain(key);
  });

  it('stays hidden when the source is copied', () => {
    const { container } = render(<TranscodeModeNotice mode="passthrough-top" modeReason="copyable" />);
    expect(container.firstChild).toBeNull();
  });

  it.each(['passthrough-disabled', 'probe-unavailable', null] as const)(
    'stays hidden for a ladder the organizer cannot fix from the encoder (%s)',
    (reason) => {
      const { container } = render(<TranscodeModeNotice mode="ladder" modeReason={reason} />);
      expect(container.firstChild).toBeNull();
    },
  );

  it('stays hidden for a job from an older API without mode', () => {
    const { container } = render(<TranscodeModeNotice mode={undefined} modeReason={undefined} />);
    expect(container.firstChild).toBeNull();
  });
});
