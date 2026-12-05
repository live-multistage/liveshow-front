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

describe('stream labels', () => {
  it('uses the organizer name when there is one, trimmed and untranslated', () => {
    expect(streamLabel(tPt, { title: '  Palco Sunset  ', position: 0 })).toBe('Palco Sunset');
    expect(stageLabel(tPt, { name: 'Tenda', position: 3 })).toBe('Tenda');
    expect(feedLabel(tPt, { name: 'Plateia', position: 1 })).toBe('Plateia');
    expect(cameraLabel(tPt, { name: 'Drone', priority: 2 })).toBe('Drone');
  });

  it('falls back to the localized default from the position when the name is null or blank', () => {
    expect(streamLabel(tPt, { title: null, position: 0 })).toBe('Transmissão principal');
    expect(streamLabel(tPt, { title: '   ', position: 1 })).toBe('Transmissão 2');
    expect(stageLabel(tPt, { name: null, position: 0 })).toBe('Palco principal');
    expect(stageLabel(tPt, { name: null, position: 1 })).toBe('Palco 2');
    expect(feedLabel(tPt, { name: null, position: 0 })).toBe('Principal');
    expect(feedLabel(tPt, { name: null, position: 2 })).toBe('Ângulo 3');
    expect(cameraLabel(tPt, { name: null, priority: 1 })).toBe('Câmera 1');
    expect(cameraLabel(tPt, { name: '', priority: 4 })).toBe('Câmera 4');
  });

  it('speaks the viewer language', () => {
    const tEn = translator(en);
    const tEs = translator(es);
    expect(streamLabel(tEn, { title: null, position: 0 })).toBe('Main broadcast');
    expect(stageLabel(tEn, { name: null, position: 0 })).toBe('Main stage');
    expect(stageLabel(tEn, { name: null, position: 1 })).toBe('Stage 2');
    expect(feedLabel(tEn, { name: null, position: 0 })).toBe('Main');
    expect(cameraLabel(tEn, { name: null, priority: 3 })).toBe('Camera 3');
    expect(streamLabel(tEs, { title: null, position: 0 })).toBe('Transmisión principal');
    expect(stageLabel(tEs, { name: null, position: 0 })).toBe('Escenario principal');
    expect(cameraLabel(tEs, { name: null, priority: 2 })).toBe('Cámara 2');
  });

  it('never prints a negative or zero ordinal for odd positions', () => {
    expect(cameraLabel(tPt, { name: null, priority: 0 })).toBe('Câmera 1');
    expect(stageLabel(tPt, { name: null, position: -1 })).toBe('Palco principal');
  });
});
