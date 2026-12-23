import { describe, expect, it } from 'vitest';
import {
  decodeShareHash,
  encodeShareHash,
  MAX_HASH_NAME_GRAPHEMES,
  MAX_OCCASION_GRAPHEMES,
  truncateGraphemes,
} from '../core/share';
import { getSupportedWebmMimeType, isWebmExportInProgress, supportsWebmExport } from '../render/export';

describe('Phase 2 Unicode truncation and export safety', () => {
  it('truncates text at grapheme boundaries without splitting Indic clusters or surrogate pairs', () => {
    const kannadaClusters = 'ಕನ್ನಡ ಬೆಂಗಳೂರು ಮೈಸೂರು';
    expect(truncateGraphemes(kannadaClusters, 3)).toBe('ಕನ್ನ');

    const emoji = '🪔🌺🦚✨';
    expect(truncateGraphemes(emoji, 2)).toBe('🪔🌺');

    const longName = 'A'.repeat(MAX_HASH_NAME_GRAPHEMES + 50);
    const decoded = decodeShareHash(`#${encodeShareHash({ ...decodeShareHash(''), name: longName })}`);
    expect(Array.from(decoded.name).length).toBe(MAX_HASH_NAME_GRAPHEMES);

    const longOcc = '🪔'.repeat(MAX_OCCASION_GRAPHEMES + 10);
    const occDecoded = decodeShareHash(`#occ=${encodeURIComponent(longOcc)}`);
    expect(Array.from(occDecoded.occasion).length).toBe(MAX_OCCASION_GRAPHEMES);
  });

  it('handles malformed hashes and caps extreme input lengths safely', () => {
    const weird = decodeShareHash('#n=%E0%A4%A&sp=-5&br=unknown&th=bad&ar=99:99&sm=d99&lang=zz');
    expect(weird.speed).toBe(0.25);
    expect(weird.border).toBe('lotus');
    expect(weird.theme).toBe('rice-red');
    expect(weird.aspect).toBe('1:1');
    expect(weird.symmetryMode).toBe('d2');
    expect(weird.lang).toBe('en');
  });

  it('fails closed cleanly when MediaRecorder is unavailable', () => {
    expect(getSupportedWebmMimeType()).toBeNull();
    expect(supportsWebmExport()).toBe(false);
    expect(isWebmExportInProgress()).toBe(false);
  });
});
