import { describe, it, expect } from 'vitest';
import { buildFfmpegReferenceCommand } from './ffmpeg-reference-command';

describe('buildFfmpegReferenceCommand', () => {
  const cmd = buildFfmpegReferenceCommand('srt://h:8890?streamid=publish:k:publisher:s');

  it('publishes one MPEG-TS over the camera SRT URL', () => {
    expect(cmd).toContain('-f mpegts "srt://h:8890?streamid=publish:k:publisher:s"');
  });

  it('keeps the ladder contract: 4 tracks, tallest first, fixed and aligned 2 s keyframes', () => {
    expect(cmd.match(/-map "\[v\d\]"/g)).toEqual(['-map "[v0]"', '-map "[v1]"', '-map "[v2]"', '-map "[v3]"']);
    expect(cmd).toContain('[a]scale=-2:1080[v0]');
    expect(cmd).toContain('-g 60 -keyint_min 60 -sc_threshold 0');
    expect(cmd).toContain('-force_key_frames "expr:gte(t,n_forced*2)"');
  });
});
