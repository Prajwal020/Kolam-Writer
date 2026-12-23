import type { Bit, BitFieldSegment, EncodedName, EncodingResult, Script } from './types';

/**
 * Bit layout (MSB-first within every field):
 * - Bits 0..1 (2 bits): mode/script tag
 *     00 = single English name
 *     01 = single Kannada name
 *     (10 reserved for Phase 4 combined two-name mode)
 * - Bits 2..6 (5 bits): length - 1 (0..31, representing lengths 1..32)
 * - Payload:
 *     English: 5 bits per character (A=0..Z=25, internal space=26)
 *     Kannada (NFC normalised): 7 bits per code point (offset from U+0C80; internal space=127)
 */
export const MAX_NAME_LENGTH = 32;
export const TAG_BITS = 2;
export const LENGTH_BITS = 5;
export const HEADER_BITS = TAG_BITS + LENGTH_BITS;

export const ENGLISH_BITS_PER_CHAR = 5;
export const ENGLISH_SPACE_VALUE = 26;

export const KANNADA_BLOCK_START = 0x0c80;
export const KANNADA_BLOCK_END = 0x0cfe; // 0x0CFF (offset 127) is unassigned and reserved for internal space
export const KANNADA_DIGIT_START = 0x0ce6;
export const KANNADA_DIGIT_END = 0x0cef;
export const KANNADA_BITS_PER_CHAR = 7;
export const KANNADA_SPACE_VALUE = 127;

const ENGLISH_TAG = 0b00;
const KANNADA_TAG = 0b01;

export function toBits(value: number, width: number): Bit[] {
  if (!Number.isInteger(value) || value < 0 || value >= 1 << width) {
    throw new RangeError(`Value ${value} does not fit in ${width} unsigned bits.`);
  }
  const bits: Bit[] = [];
  for (let shift = width - 1; shift >= 0; shift--) {
    bits.push(((value >> shift) & 1) as Bit);
  }
  return bits;
}

export function fromBits(bits: readonly Bit[], offset = 0, width = bits.length - offset): number {
  if (offset < 0 || width < 0 || offset + width > bits.length) {
    throw new RangeError(`Invalid bit slice [${offset}, ${offset + width}) for length ${bits.length}.`);
  }
  let value = 0;
  for (let i = 0; i < width; i++) {
    const bit = bits[offset + i];
    if (bit !== 0 && bit !== 1) {
      throw new RangeError(`Invalid bit value at index ${offset + i}.`);
    }
    value = (value << 1) | bit;
  }
  return value;
}

function isEnglishLetter(cp: number): boolean {
  return cp >= 0x41 && cp <= 0x5a;
}

function isKannadaLetterOrMark(cp: number): boolean {
  if (cp < KANNADA_BLOCK_START || cp > KANNADA_BLOCK_END) {
    return false;
  }
  return cp < KANNADA_DIGIT_START || cp > KANNADA_DIGIT_END;
}

/**
 * Normalise whitespace and Unicode composition before validation.
 */
export function normalizeRawInput(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/**
 * Validate and encode an English or Kannada name into a prefix-free bit sequence.
 * Script and length are encoded in the header so distinct valid inputs never collide.
 */
export function encodeName(raw: string): EncodingResult {
  const collapsed = normalizeRawInput(raw);
  if (collapsed.length === 0) {
    return {
      ok: false,
      code: 'EMPTY',
      error: 'Please enter a name in English (A–Z) or Kannada to generate a pattern.',
    };
  }

  // Case-fold ASCII letters only after detecting script, so we preserve exact invalid char reporting.
  const chars = Array.from(collapsed);
  let hasEnglish = false;
  let hasKannada = false;
  const invalidChars: string[] = [];

  for (const ch of chars) {
    if (ch === ' ') {
      continue;
    }
    const cp = ch.codePointAt(0)!;
    const upperCp = ch.length === 1 && cp >= 0x61 && cp <= 0x7a ? cp - 32 : cp;
    if (isEnglishLetter(upperCp)) {
      hasEnglish = true;
    } else if (isKannadaLetterOrMark(cp)) {
      hasKannada = true;
    } else if (!invalidChars.includes(ch)) {
      invalidChars.push(ch);
    }
  }

  if (invalidChars.length > 0) {
    const hasJoiner = invalidChars.some((c) => c === '\u200c' || c === '\u200d');
    const printable = invalidChars
      .filter((c) => c !== '\u200c' && c !== '\u200d')
      .slice(0, 5)
      .map((c) => `"${c}"`);
    const error = hasJoiner
      ? printable.length > 0
        ? `Unsupported characters (${printable.join(', ')}) and invisible Kannada joiners (ZWNJ/ZWJ) found. Use English (A–Z) or Kannada without invisible joiners.`
        : 'Invisible Kannada joiner characters (ZWNJ/ZWJ) are not directly encoded in the 7-bit U+0C80 offset scheme. You can remove them to generate your kolam.'
      : `Unsupported characters (${printable.join(', ')}). Please use English letters (A–Z) or Kannada script.`;
    return {
      ok: false,
      code: 'INVALID_CHARS',
      error,
      invalidChars,
    };
  }

  if (hasEnglish && hasKannada) {
    return {
      ok: false,
      code: 'MIXED_SCRIPT',
      error: 'Please use either English (A–Z) or Kannada script for a single name.',
    };
  }

  if (!hasEnglish && !hasKannada) {
    return {
      ok: false,
      code: 'EMPTY',
      error: 'Please enter a name in English (A–Z) or Kannada to generate a pattern.',
    };
  }

  const script: Script = hasKannada ? 'kannada' : 'english';
  const normalizedName = script === 'english' ? collapsed.toUpperCase() : collapsed;
  const codePoints = Array.from(normalizedName);

  if (codePoints.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      code: 'TOO_LONG',
      error: `Please keep names to ${MAX_NAME_LENGTH} characters or fewer so the grid remains readable.`,
    };
  }

  const tagValue = script === 'english' ? ENGLISH_TAG : KANNADA_TAG;
  const tagBits = toBits(tagValue, TAG_BITS);
  const lengthBits = toBits(codePoints.length - 1, LENGTH_BITS);

  const fields: BitFieldSegment[] = [
    {
      label: 'Script',
      bits: tagBits,
      value: tagValue,
      description: script === 'english' ? 'English (00)' : 'Kannada (01)',
    },
    {
      label: 'Length',
      bits: lengthBits,
      value: codePoints.length,
      description: `${codePoints.length} ${script === 'english' ? (codePoints.length === 1 ? 'letter' : 'letters') : (codePoints.length === 1 ? 'code point' : 'code points')} (stored as ${codePoints.length - 1})`,
    },
  ];

  const headerBits: Bit[] = [...tagBits, ...lengthBits];
  const symbols: number[] = [];
  const payloadBits: Bit[] = [];

  for (const ch of codePoints) {
    if (script === 'english') {
      const value = ch === ' ' ? ENGLISH_SPACE_VALUE : ch.charCodeAt(0) - 0x41;
      const charBits = toBits(value, ENGLISH_BITS_PER_CHAR);
      symbols.push(value);
      payloadBits.push(...charBits);
      fields.push({
        label: ch === ' ' ? 'Space' : ch,
        bits: charBits,
        value,
        description: ch === ' ' ? 'Space → 26' : `${ch} → ${value}`,
      });
    } else {
      const cp = ch.codePointAt(0)!;
      const value = ch === ' ' ? KANNADA_SPACE_VALUE : cp - KANNADA_BLOCK_START;
      const charBits = toBits(value, KANNADA_BITS_PER_CHAR);
      symbols.push(value);
      payloadBits.push(...charBits);
      const hex = cp.toString(16).toUpperCase().padStart(4, '0');
      fields.push({
        label: ch === ' ' ? 'Space' : ch,
        bits: charBits,
        value,
        description: ch === ' ' ? 'Space → 127' : `${ch} (U+${hex}) → ${value}`,
      });
    }
  }

  return {
    ok: true,
    encoded: {
      normalizedName,
      script,
      length: codePoints.length,
      symbols,
      headerBits,
      payloadBits,
      bits: [...headerBits, ...payloadBits],
      fields,
    },
  };
}

/**
 * Inverse of encodeName, proving lossless round-trip encoding and zero collisions.
 */
export function decodeName(bits: readonly Bit[]): EncodedName {
  if (bits.length < HEADER_BITS) {
    throw new RangeError(`Bit stream too short (${bits.length} bits; minimum is ${HEADER_BITS}).`);
  }

  const tag = fromBits(bits, 0, TAG_BITS);
  if (tag !== ENGLISH_TAG && tag !== KANNADA_TAG) {
    throw new RangeError(`Unsupported script tag ${tag.toString(2).padStart(2, '0')}.`);
  }
  const script: Script = tag === ENGLISH_TAG ? 'english' : 'kannada';
  const length = fromBits(bits, TAG_BITS, LENGTH_BITS) + 1;
  const bitsPerChar = script === 'english' ? ENGLISH_BITS_PER_CHAR : KANNADA_BITS_PER_CHAR;
  const expectedBits = HEADER_BITS + length * bitsPerChar;

  if (bits.length !== expectedBits) {
    throw new RangeError(
      `Expected exactly ${expectedBits} bits for ${script} name of length ${length}, received ${bits.length}.`,
    );
  }

  const symbols: number[] = [];
  const chars: string[] = [];
  const fields: BitFieldSegment[] = [
    {
      label: 'Script',
      bits: bits.slice(0, TAG_BITS),
      value: tag,
      description: script === 'english' ? 'English (00)' : 'Kannada (01)',
    },
    {
      label: 'Length',
      bits: bits.slice(TAG_BITS, HEADER_BITS),
      value: length,
      description: `${length} (stored as ${length - 1})`,
    },
  ];

  for (let i = 0; i < length; i++) {
    const start = HEADER_BITS + i * bitsPerChar;
    const chunk = bits.slice(start, start + bitsPerChar);
    const value = fromBits(chunk);
    symbols.push(value);

    if (script === 'english') {
      if (value === ENGLISH_SPACE_VALUE) {
        chars.push(' ');
        fields.push({ label: 'Space', bits: chunk, value, description: 'Space → 26' });
      } else if (value >= 0 && value <= 25) {
        const ch = String.fromCharCode(0x41 + value);
        chars.push(ch);
        fields.push({ label: ch, bits: chunk, value, description: `${ch} → ${value}` });
      } else {
        throw new RangeError(`Invalid English 5-bit symbol ${value} at index ${i}.`);
      }
    } else {
      if (value === KANNADA_SPACE_VALUE) {
        chars.push(' ');
        fields.push({ label: 'Space', bits: chunk, value, description: 'Space → 127' });
      } else {
        const cp = KANNADA_BLOCK_START + value;
        if (!isKannadaLetterOrMark(cp)) {
          throw new RangeError(
            `Invalid Kannada 7-bit symbol ${value} (U+${cp.toString(16).toUpperCase().padStart(4, '0')}) at index ${i}.`,
          );
        }
        const ch = String.fromCodePoint(cp);
        chars.push(ch);
        fields.push({
          label: ch,
          bits: chunk,
          value,
          description: `${ch} (U+${cp.toString(16).toUpperCase().padStart(4, '0')}) → ${value}`,
        });
      }
    }
  }

  return {
    normalizedName: chars.join(''),
    script,
    length,
    symbols,
    headerBits: bits.slice(0, HEADER_BITS),
    payloadBits: bits.slice(HEADER_BITS),
    bits: [...bits],
    fields,
  };
}

export function stripZeroWidthJoiners(raw: string): string {
  return raw.replace(/[\u200c\u200d]/g, '');
}
