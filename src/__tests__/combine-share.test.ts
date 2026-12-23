import { describe, expect, it } from 'vitest';
import { decodeNamePair, encodeNamePair } from '../core/combine';
import { generateCombinedKolam, generateKolam } from '../core/generate';
import { decodeShareHash, DEFAULT_SHARE_STATE, encodeShareHash, type ShareState } from '../core/share';
import type { MirrorGrid } from '../core/types';

function gridSignature(rows: number, cols: number, grid: MirrorGrid): string {
  return `${rows}x${cols}|V:${grid.vertical.map((r) => r.join('')).join('/')}|H:${grid.horizontal.map((r) => r.join('')).join('/')}`;
}

describe('two-name combination (A + B = B + A)', () => {
  it('encodes and decodes English, Kannada, and mixed pairs losslessly and commutatively', () => {
    const pairs: [string, string][] = [
      ['Ram', 'Sita'],
      ['Priya', 'Arjun'],
      ['ರಾಮ', 'ಸೀತಾ'],
      ['Ada', 'ಕನ್ನಡ'],
      ['Ram Rao', 'Ananya'],
    ];

    for (const [a, b] of pairs) {
      const ab = encodeNamePair(a, b);
      const ba = encodeNamePair(b, a);
      expect(ab.ok && ba.ok, `failed for ${a} + ${b}`).toBe(true);
      if (!ab.ok || !ba.ok) continue;

      expect(ab.pair.bits).toEqual(ba.pair.bits);
      expect(ab.pair.displayLabel).toBe(ba.pair.displayLabel);

      const decoded = decodeNamePair(ab.pair.bits);
      expect(decoded.displayLabel).toBe(ab.pair.displayLabel);
      expect(decoded.primary.normalizedName).toBe(ab.pair.primary.normalizedName);
      expect(decoded.secondary.normalizedName).toBe(ab.pair.secondary.normalizedName);
    }
  });

  it('generates identical patterns for A + B and B + A in default and one-line modes', () => {
    for (const [a, b] of [
      ['RAM', 'SITA'],
      ['KAVYA', 'VIKRAM'],
      ['ರಾಮ', 'ಸೀತಾ'],
      ['ADA', 'ಕನ್ನಡ'],
    ] as const) {
      for (const oneLine of [false, true]) {
        const ab = generateCombinedKolam(a, b, { symmetric: true, oneLine });
        const ba = generateCombinedKolam(b, a, { symmetric: true, oneLine });
        expect(ab.ok && ba.ok).toBe(true);
        if (!ab.ok || !ba.ok) continue;

        expect(gridSignature(ab.pattern.rows, ab.pattern.cols, ab.pattern.grid)).toBe(
          gridSignature(ba.pattern.rows, ba.pattern.cols, ba.pattern.grid),
        );
        expect(ab.pattern.loopCount).toBe(ba.pattern.loopCount);
        if (oneLine) {
          expect(ab.pattern.loopCount).toBe(1);
        }
      }
    }
  });

  it('never collides between combined pairs and single names or distinct unordered pairs', () => {
    const seen = new Map<string, string>();
    const singles = ['RAM', 'SITA', 'RAMSITA', 'A', 'AA', 'ಕನ್ನಡ'];
    for (const s of singles) {
      const res = generateKolam(s);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      const sig = gridSignature(res.pattern.rows, res.pattern.cols, res.pattern.grid);
      expect(seen.has(sig)).toBe(false);
      seen.set(sig, `single:${s}`);
    }

    const pairs: [string, string][] = [
      ['RAM', 'SITA'],
      ['RAM', 'RAM'],
      ['RAM', 'SIT'],
      ['RAMS', 'ITA'],
      ['A', 'B'],
      ['A', 'AA'],
      ['ರಾಮ', 'ಕನ್ನಡ'],
    ];
    for (const [a, b] of pairs) {
      const res = generateCombinedKolam(a, b);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      const sig = gridSignature(res.pattern.rows, res.pattern.cols, res.pattern.grid);
      expect(seen.has(sig), `collision for ${a}+${b} with ${seen.get(sig)}`).toBe(false);
      seen.set(sig, `pair:${a}+${b}`);
    }
  });
});

describe('share URL hash round trips', () => {
  it('round-trips default state to an empty hash cleanly', () => {
    const hash = encodeShareHash(DEFAULT_SHARE_STATE);
    expect(hash).toBe('');
    expect(decodeShareHash('')).toEqual(DEFAULT_SHARE_STATE);
    expect(decodeShareHash('#')).toEqual(DEFAULT_SHARE_STATE);
  });

  it('round-trips English, Kannada, spaces, dual-name mode, and all settings accurately', () => {
    const states: ShareState[] = [
      {
        name: 'Kavya Nair',
        partnerName: '',
        combineMode: false,
        symmetric: true,
        symmetryMode: 'd2',
        oneLine: true,
        border: 'peacock',
        theme: 'indigo-ivory',
        aspect: '1:1',
        occasion: '',
        lang: 'en',
        colorLoops: true,
        showDots: false,
        showMirrors: true,
        showCaption: false,
        speed: 2,
      },
      {
        name: 'ಬೆಂಗಳೂರು',
        partnerName: 'ಮೈಸೂರು',
        combineMode: true,
        symmetric: false,
        symmetryMode: 'none',
        oneLine: true,
        border: 'none',
        theme: 'turmeric-kumkum',
        aspect: '16:9',
        occasion: 'ಶುಭಾಶಯಗಳು',
        lang: 'kn',
        colorLoops: true,
        showDots: true,
        showMirrors: false,
        showCaption: true,
        speed: 0.5,
      },
    ];

    for (const st of states) {
      const encoded = encodeShareHash(st);
      const decoded = decodeShareHash(`#${encoded}`);
      expect(decoded).toEqual(st);
    }
  });

  it('falls back safely on corrupted or out-of-range hash parameters', () => {
    const decoded = decodeShareHash('#n=Ada&br=invalid&th=neon&sp=99&sym=maybe&line=1');
    expect(decoded.name).toBe('Ada');
    expect(decoded.border).toBe(DEFAULT_SHARE_STATE.border);
    expect(decoded.theme).toBe(DEFAULT_SHARE_STATE.theme);
    expect(decoded.speed).toBe(4);
    expect(decoded.symmetric).toBe(true);
    expect(decoded.oneLine).toBe(true);
  });
});
