import { describe, expect, it } from 'vitest';
import {
  decodeName,
  encodeName,
  ENGLISH_BITS_PER_CHAR,
  fromBits,
  HEADER_BITS,
  KANNADA_BITS_PER_CHAR,
  KANNADA_BLOCK_START,
  MAX_NAME_LENGTH,
  stripZeroWidthJoiners,
  toBits,
} from '../core/encoding';

describe('bit helpers', () => {
  it('round-trips unsigned values MSB-first', () => {
    expect(toBits(0, 5)).toEqual([0, 0, 0, 0, 0]);
    expect(toBits(25, 5)).toEqual([1, 1, 0, 0, 1]);
    expect(toBits(127, 7)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(fromBits([1, 1, 0, 0, 1])).toBe(25);
    expect(fromBits([0, 1, 0, 0, 1, 0, 1], 2, 5)).toBe(5);
  });

  it('rejects out-of-range bit conversions', () => {
    expect(() => toBits(32, 5)).toThrow(RangeError);
    expect(() => toBits(-1, 5)).toThrow(RangeError);
    expect(() => fromBits([1, 0], 1, 3)).toThrow(RangeError);
  });
});

describe('encodeName / decodeName', () => {
  it('encodes English letters A-Z as 5 bits each with script and length header', () => {
    const res = encodeName('  Ada  ');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.encoded.script).toBe('english');
    expect(res.encoded.normalizedName).toBe('ADA');
    expect(res.encoded.length).toBe(3);
    expect(res.encoded.symbols).toEqual([0, 3, 0]);
    expect(res.encoded.bits.length).toBe(HEADER_BITS + 3 * ENGLISH_BITS_PER_CHAR);
    // Tag 00, length - 1 = 2 (00010), A = 00000, D = 00011, A = 00000
    expect(res.encoded.bits).toEqual([
      0, 0,
      0, 0, 0, 1, 0,
      0, 0, 0, 0, 0,
      0, 0, 0, 1, 1,
      0, 0, 0, 0, 0,
    ]);

    const decoded = decodeName(res.encoded.bits);
    expect(decoded.normalizedName).toBe('ADA');
    expect(decoded.script).toBe('english');
    expect(decoded.symbols).toEqual([0, 3, 0]);
  });

  it('treats English input case-insensitively and preserves internal spaces cleanly', () => {
    const lower = encodeName('priya nair');
    const upper = encodeName('PRIYA   NAIR');
    const compact = encodeName('PRIYANAIR');
    expect(lower.ok && upper.ok && compact.ok).toBe(true);
    if (!lower.ok || !upper.ok || !compact.ok) return;

    expect(lower.encoded.bits).toEqual(upper.encoded.bits);
    expect(lower.encoded.bits).not.toEqual(compact.encoded.bits);
    expect(decodeName(lower.encoded.bits).normalizedName).toBe('PRIYA NAIR');
  });

  it('encodes Kannada text (NFC normalised) as 7 bits per code point offset from U+0C80', () => {
    const kannada = 'ಕನ್ನಡ';
    const res = encodeName(kannada);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const expectedCps = Array.from(kannada.normalize('NFC')).map((c) => c.codePointAt(0)!);
    const expectedOffsets = expectedCps.map((cp) => cp - KANNADA_BLOCK_START);

    expect(res.encoded.script).toBe('kannada');
    expect(res.encoded.length).toBe(expectedOffsets.length);
    expect(res.encoded.symbols).toEqual(expectedOffsets);
    expect(res.encoded.bits.length).toBe(HEADER_BITS + expectedOffsets.length * KANNADA_BITS_PER_CHAR);
    // Tag 01 for Kannada
    expect(res.encoded.bits.slice(0, 2)).toEqual([0, 1]);
    // Length field stores length - 1
    expect(fromBits(res.encoded.bits, 2, 5)).toBe(expectedOffsets.length - 1);

    const decoded = decodeName(res.encoded.bits);
    expect(decoded.normalizedName).toBe(kannada.normalize('NFC'));
    expect(decoded.script).toBe('kannada');
  });

  it('produces identical bits for NFC and NFD decomposed Kannada input', () => {
    // 'ಕೊ' composed (U+0C95 U+0CCA) vs decomposed (U+0C95 U+0CC6 U+0CC2)
    // and 'ಕೋ' composed (U+0C95 U+0CCB) vs decomposed (U+0C95 U+0CC6 U+0CC2 U+0CD5)
    const composed = '\u0C95\u0CCA\u0CB5\u0CCB';
    const decomposed = '\u0C95\u0CC6\u0CC2\u0CB5\u0CC6\u0CC2\u0CD5';
    expect(composed.length).not.toBe(decomposed.length);
    expect(decomposed.normalize('NFC')).toBe(composed);

    const resA = encodeName(composed);
    const resB = encodeName(decomposed);
    expect(resA.ok && resB.ok).toBe(true);
    if (!resA.ok || !resB.ok) return;

    expect(resA.encoded.bits).toEqual(resB.encoded.bits);
    expect(resA.encoded.normalizedName).toBe(composed);
    expect(resB.encoded.normalizedName).toBe(composed);
  });

  it('round-trips a wide variety of Kannada words and vowel signs', () => {
    const words = ['ರಾಮ', 'ಸೀತಾ', 'ಕಾವ್ಯ', 'ಬೆಂಗಳೂರು', 'ಮೈಸೂರು', 'ಕೃಷ್ಣ', 'ಗೌರಿ', 'ಆರತಿ', 'ರಾಮ ರಾವ್'];
    for (const word of words) {
      const res = encodeName(word);
      expect(res.ok, `failed for ${word}`).toBe(true);
      if (!res.ok) continue;
      expect(decodeName(res.encoded.bits).normalizedName).toBe(word.normalize('NFC'));
    }
  });

  it('rejects empty, whitespace-only, mixed-script, invalid, and overly long inputs', () => {
    expect(encodeName('')).toMatchObject({ ok: false, code: 'EMPTY' });
    expect(encodeName('   \t\n ')).toMatchObject({ ok: false, code: 'EMPTY' });
    expect(encodeName('Ram ರಾಮ')).toMatchObject({ ok: false, code: 'MIXED_SCRIPT' });
    expect(encodeName('Ada123')).toMatchObject({ ok: false, code: 'INVALID_CHARS' });
    expect(encodeName('A-B!')).toMatchObject({ ok: false, code: 'INVALID_CHARS' });
    expect(encodeName('José')).toMatchObject({ ok: false, code: 'INVALID_CHARS' });
    expect(encodeName('ಕನ್ನಡ೧')).toMatchObject({ ok: false, code: 'INVALID_CHARS' }); // Kannada digit
    expect(encodeName('A'.repeat(MAX_NAME_LENGTH))).toMatchObject({ ok: true });
    expect(encodeName('A'.repeat(MAX_NAME_LENGTH + 1))).toMatchObject({ ok: false, code: 'TOO_LONG' });
  });

  it('gives a targeted hint for Kannada ZWNJ/ZWJ joiners and strips them cleanly', () => {
    const withZwj = 'ರ\u0CCD\u200Dಮ';
    const res = encodeName(withZwj);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.code).toBe('INVALID_CHARS');
    expect(res.error.toLowerCase()).toContain('joiner');
    const cleaned = stripZeroWidthJoiners(withZwj);
    expect(encodeName(cleaned).ok).toBe(true);
  });

  it('produces unique bit streams for prefixes, anagrams, and all 1- and 2-letter English names', () => {
    const seen = new Map<string, string>();
    const names: string[] = [];

    for (let i = 0; i < 26; i++) {
      const a = String.fromCharCode(65 + i);
      names.push(a);
      for (let j = 0; j < 26; j++) {
        names.push(a + String.fromCharCode(65 + j));
      }
    }
    names.push('AAA', 'AAAA', 'RAM', 'MAR', 'ARM', 'LISTEN', 'SILENT', 'ENLIST');

    for (const name of names) {
      const res = encodeName(name);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      const key = res.encoded.bits.join('');
      expect(seen.has(key), `collision between ${name} and ${seen.get(key)}`).toBe(false);
      seen.set(key, name);
    }
  });
});
