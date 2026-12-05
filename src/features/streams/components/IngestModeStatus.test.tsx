import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { TranscodeJobResponse } from '../types/stream.types';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

import { IngestModeStatus, RULE_KEYS } from './IngestModeStatus';
import pt from '../../../../shared/i18n-messages/pt.json';

const ladderJob = { mode: 'ladder', modeReason: 'gop' } as TranscodeJobResponse;

describe('IngestModeStatus', () => {
  it('lists the rungs received from the encoder', () => {
    render(<IngestModeStatus status={{ kind: 'ladder', rungs: ['1080p', '720p'] }} job={null} />);
    const s = screen.getByRole('status');
    expect(s.textContent).toContain('modeLadder');
    expect(s.textContent).toContain('1080p');
    expect(s.textContent).toContain('720p');
  });

  it('keeps the phase-1 encoder notice while converting', () => {
    render(<IngestModeStatus status={{ kind: 'converting', rungs: ['1080p'] }} job={ladderJob} />);
    expect(document.body.textContent).toContain('modeConverting');
    expect(document.body.textContent).toContain('ladderReasonGop');
  });

  it('explains a rejected ladder in plain words', () => {
    render(<IngestModeStatus status={{ kind: 'rejected', rule: 'keyframes-misaligned' }} job={null} />);
    const s = screen.getByRole('status');
    expect(s.textContent).toContain('modeRejected');
    expect(s.textContent).toContain('ruleKeyframesMisaligned');
    expect(s.textContent).toContain('modeRejectedFooter');
  });

  it('warns when the job fell back mid-live', () => {
    render(<IngestModeStatus status={{ kind: 'fallback', rule: 'rung-stalled' }} job={null} />);
    expect(screen.getByRole('status').textContent).toContain('modeFallback');
  });

  it('waits for the encoder', () => {
    render(<IngestModeStatus status={{ kind: 'waiting' }} job={null} />);
    expect(screen.getByRole('status').textContent).toContain('modeWaiting');
  });

  it('has pt copy for every ladder rule the server can report', () => {
    const messages = pt.ingestSetup as Record<string, string>;
    expect(Object.values(RULE_KEYS).filter((key) => !messages[key])).toEqual([]);
  });
});
