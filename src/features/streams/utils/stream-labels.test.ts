import { describe, it, expect } from 'vitest';
import pt from '../../../../shared/i18n-messages/pt.json';
import en from '../../../../shared/i18n-messages/en.json';
import es from '../../../../shared/i18n-messages/es.json';
import { cameraLabel, feedLabel, stageLabel, streamLabel, type StreamLabelTranslate } from './stream-labels';

function translator(messages: { streamLabels: Record<string, string> }): StreamLabelTranslate {
  return (key, values) =>
    messages.streamLabels[key].replace('{n}', String(values?.n ?? ''));
}

const tPt = translator(pt);
const node = (id: string, position: number, name: string | null = null) => ({ id, position, name, title: name });
const cam = (id: string, priority: number, name: string | null = null) => ({ id, priority, name });

describe('stream labels', () => {
  it('uses the organizer name when there is one, trimmed and untranslated', () => {
    const s = node('a', 0, '  Palco Sunset  ');
    expect(streamLabel(tPt, s, [s])).toBe('Palco Sunset');
    expect(stageLabel(tPt, node('a', 3, 'Tenda'), [])).toBe('Tenda');
    expect(feedLabel(tPt, node('a', 1, 'Plateia'), [])).toBe('Plateia');
    expect(cameraLabel(tPt, cam('a', 2, 'Drone'), [])).toBe('Drone');
  });

  it('says "principal" only for an only child', () => {
    const only = node('a', 0);
    expect(streamLabel(tPt, only, [only])).toBe('Transmissão principal');
    expect(stageLabel(tPt, only, [only])).toBe('Palco principal');
    expect(feedLabel(tPt, only, [only])).toBe('Principal');
  });

  it('numbers siblings by ordinal of position, ties by id, never by raw position', () => {
    const a = node('a', 5);
    const b = node('b', 9);
    const c = node('c', 5);
    const stages = [b, c, a];
    expect(stageLabel(tPt, a, stages)).toBe('Palco 1');
    expect(stageLabel(tPt, c, stages)).toBe('Palco 2');
    expect(stageLabel(tPt, b, stages)).toBe('Palco 3');
    expect(streamLabel(tPt, b, stages)).toBe('Transmissão 3');
    expect(feedLabel(tPt, a, stages)).toBe('Ângulo 1');
  });

  it('always numbers cameras, by ordinal of priority', () => {
    const one = cam('x', 7);
    expect(cameraLabel(tPt, one, [one])).toBe('Câmera 1');
    const cams = [cam('a', 10), cam('b', 3, '')];
    expect(cameraLabel(tPt, cams[0], cams)).toBe('Câmera 2');
    expect(cameraLabel(tPt, cams[1], cams)).toBe('Câmera 1');
  });

  it('treats a node missing from its sibling list as the only one', () => {
    expect(stageLabel(tPt, node('z', 4), [node('a', 0)])).toBe('Palco principal');
  });

  it('speaks the viewer language', () => {
    const tEn = translator(en);
    const tEs = translator(es);
    const pair = [node('a', 0), node('b', 1)];
    expect(streamLabel(tEn, pair[0], [pair[0]])).toBe('Main broadcast');
    expect(stageLabel(tEn, pair[0], [pair[0]])).toBe('Main stage');
    expect(stageLabel(tEn, pair[1], pair)).toBe('Stage 2');
    expect(feedLabel(tEn, pair[0], [pair[0]])).toBe('Main');
    expect(cameraLabel(tEn, cam('a', 3), [cam('b', 1), cam('a', 3), cam('c', 2)])).toBe('Camera 3');
    expect(streamLabel(tEs, pair[0], [pair[0]])).toBe('Transmisión principal');
    expect(stageLabel(tEs, pair[0], [pair[0]])).toBe('Escenario principal');
    expect(cameraLabel(tEs, cam('a', 2), [cam('a', 2), cam('b', 5)])).toBe('Cámara 1');
  });
});
