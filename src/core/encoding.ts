import type { Bit, BitFieldSegment, EncodedName, EncodingResult, Script } from './types';

/**
 * Prefix-free bit encoding (MSB-first within every field):
 *
 * Legacy / compact tags (byte-for-byte compatible with v1):
 * - 00 + (len-1: 5 bits) + payload         → Single English (5 bits/char)
 * - 01 + (len-1: 5 bits) + payload         → Single Kannada (7 bits/code point, offset U+0C80)
 * - 10 + ...                               → Compact English/Kannada pair (see combine.ts)
 *
 * Extended tags (under 11):
 * - 1100 + (len-1: 5 bits) + payload       → Single Devanagari (7 bits/code point, offset U+0900)
 * - 1101 + (len-1: 5 bits) + payload       → Single Tamil (7 bits/code point, offset U+0B80)
 * - 1110 + (len-1: 5 bits) + payload       → Single Telugu (7 bits/code point, offset U+0C00)
 * - 1111 + ...                             → Extended pair across any of the 5 scripts (see combine.ts)
 *
 * Every supported Indic block has 128 code points; offset 127 (the last reserved slot)
 * encodes internal word spaces without colliding with valid script letters or marks.
 */
export const MAX_NAME_LENGTH = 32;
export const TAG_BITS = 2;
export const LENGTH_BITS = 5;
export const HEADER_BITS = TAG_BITS + LENGTH_BITS;

export const ENGLISH_BITS_PER_CHAR = 5;
export const ENGLISH_SPACE_VALUE = 26;

export const KANNADA_BLOCK_START = 0x0c80;
export const KANNADA_BLOCK_END = 0x0cfe;
export const KANNADA_DIGIT_START = 0x0ce6;
export const KANNADA_DIGIT_END = 0x0cef;
export const KANNADA_BITS_PER_CHAR = 7;
export const KANNADA_SPACE_VALUE = 127;

export interface IndicBlockSpec {
  readonly script: Exclude<Script, 'english'>;
  readonly label: string;
  readonly start: number;
  readonly end: number; // excludes start + 127 (reserved for internal space)
  readonly digitStart: number;
  readonly digitEnd: number;
  readonly scriptCode: number; // 3-bit code used in extended pair headers
  readonly extendedSubTag?: number; // 2-bit sub-tag under 11
}

export const INDIC_BLOCKS: readonly IndicBlockSpec[] = [
  {
    script: 'kannada',
    label: 'Kannada',
    start: 0x0c80,
    end: 0x0cfe,
    digitStart: 0x0ce6,
    digitEnd: 0x0cef,
    scriptCode: 1,
  },
  {
    script: 'devanagari',
    label: 'Devanagari',
    start: 0x0900,
    end: 0x097e,
    digitStart: 0x0966,
    digitEnd: 0x096f,
    scriptCode: 2,
    extendedSubTag: 0b00,
  },
  {
    script: 'tamil',
    label: 'Tamil',
    start: 0x0b80,
    end: 0x0bfe,
    digitStart: 0x0be6,
    digitEnd: 0x0bef,
    scriptCode: 3,
    extendedSubTag: 0b01,
  },
  {
    script: 'telugu',
    label: 'Telugu',
    start: 0x0c00,
    end: 0x0c7e,
    digitStart: 0x0c66,
    digitEnd: 0x0c6f,
    scriptCode: 4,
    extendedSubTag: 0b10,
  },
];

export const SCRIPT_LABELS: Readonly<Record<Script, string>> = {
  english: 'English',
  kannada: 'Kannada',
  devanagari: 'Devanagari',
  tamil: 'Tamil',
  telugu: 'Telugu',
};

export const SCRIPT_TO_CODE: Readonly<Record<Script, number>> = {
  english: 0,
  kannada: 1,
  devanagari: 2,
  tamil: 3,
  telugu: 4,
};

export const CODE_TO_SCRIPT: readonly Script[] = [
  'english',
  'kannada',
  'devanagari',
  'tamil',
  'telugu',
];

const INDIC_BY_SCRIPT: Readonly<Record<Exclude<Script, 'english'>, IndicBlockSpec>> = {
  kannada: INDIC_BLOCKS[0]!,
  devanagari: INDIC_BLOCKS[1]!,
  tamil: INDIC_BLOCKS[2]!,
  telugu: INDIC_BLOCKS[3]!,
};

const ENGLISH_TAG = 0b00;
const KANNADA_TAG = 0b01;
const EXTENDED_TAG = 0b11;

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

function detectIndicBlock(cp: number): IndicBlockSpec | null {
  for (const spec of INDIC_BLOCKS) {
    if (cp >= spec.start && cp <= spec.end) {
      if (cp >= spec.digitStart && cp <= spec.digitEnd) {
        return null;
      }
      return spec;
    }
  }
  return null;
}

function isAllowedInBlock(cp: number, spec: IndicBlockSpec): boolean {
  return cp >= spec.start && cp <= spec.end && (cp < spec.digitStart || cp > spec.digitEnd);
}

/**
 * Normalise whitespace and Unicode composition before validation.
 */
export function normalizeRawInput(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

export function stripZeroWidthJoiners(raw: string): string {
  return raw.replace(/[\u200c\u200d]/g, '');
}

/**
 * Validate and encode an English, Kannada, Devanagari, Tamil, or Telugu name into a
 * prefix-free bit sequence. Script and length are stored in the header so distinct
 * valid inputs never collide.
 */
export function encodeName(raw: string): EncodingResult {
  const collapsed = normalizeRawInput(raw);
  if (collapsed.length === 0) {
    return {
      ok: false,
      code: 'EMPTY',
      error: 'Please enter a name in English (A–Z) or an Indic script (Kannada, Devanagari, Tamil, Telugu).',
    };
  }

  const chars = Array.from(collapsed);
  const foundScripts = new Set<Script>();
  const invalidChars: string[] = [];

  for (const ch of chars) {
    if (ch === ' ') continue;
    const cp = ch.codePointAt(0)!;
    const upperCp = ch.length === 1 && cp >= 0x61 && cp <= 0x7a ? cp - 32 : cp;
    if (isEnglishLetter(upperCp)) {
      foundScripts.add('english');
    } else {
      const indic = detectIndicBlock(cp);
      if (indic) {
        foundScripts.add(indic.script);
      } else if (!invalidChars.includes(ch)) {
        invalidChars.push(ch);
      }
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
        ? `Unsupported characters (${printable.join(', ')}) and invisible joiners (ZWNJ/ZWJ) found. Use English (A–Z) or Kannada, Devanagari, Tamil, or Telugu without invisible joiners.`
        : 'Invisible joiner characters (ZWNJ/ZWJ) are not directly encoded in the 7-bit script offset scheme. You can remove them to generate your kolam.'
      : `Unsupported characters (${printable.join(', ')}). Use English (A–Z), Kannada, Devanagari, Tamil, or Telugu script.`;
    return {
      ok: false,
      code: 'INVALID_CHARS',
      error,
      invalidChars,
    };
  }

  if (foundScripts.size > 1) {
    const list = Array.from(foundScripts).map((s) => SCRIPT_LABELS[s]).join(' + ');
    return {
      ok: false,
      code: 'MIXED_SCRIPT',
      error: `Detected mixed scripts (${list}) in one name. Use a single script per name, or switch to Two Names mode to pair them.`,
    };
  }

  if (foundScripts.size === 0) {
    return {
      ok: false,
      code: 'EMPTY',
      error: 'Please enter a name in English (A–Z) or an Indic script (Kannada, Devanagari, Tamil, Telugu).',
    };
  }

  const script = Array.from(foundScripts)[0]!;
  const normalizedName = script === 'english' ? collapsed.toUpperCase() : collapsed;
  const codePoints = Array.from(normalizedName);

  if (codePoints.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      code: 'TOO_LONG',
      error: `Please keep names to ${MAX_NAME_LENGTH} characters or fewer so the grid remains readable.`,
    };
  }

  let tagBits: Bit[];
  let tagDescription: string;
  let tagValue: number;

  if (script === 'english') {
    tagValue = ENGLISH_TAG;
    tagBits = toBits(ENGLISH_TAG, TAG_BITS);
    tagDescription = 'English (00)';
  } else if (script === 'kannada') {
    tagValue = KANNADA_TAG;
    tagBits = toBits(KANNADA_TAG, TAG_BITS);
    tagDescription = 'Kannada (01)';
  } else {
    const spec = INDIC_BY_SCRIPT[script];
    const sub = spec.extendedSubTag!;
    tagValue = (EXTENDED_TAG << 2) | sub;
    tagBits = [...toBits(EXTENDED_TAG, 2), ...toBits(sub, 2)];
    tagDescription = `${spec.label} (${tagBits.join('')})`;
  }

  const lengthBits = toBits(codePoints.length - 1, LENGTH_BITS);
  const unitLabel = script === 'english' ? (codePoints.length === 1 ? 'letter' : 'letters') : (codePoints.length === 1 ? 'code point' : 'code points');

  const fields: BitFieldSegment[] = [
    {
      label: 'Script',
      bits: tagBits,
      value: tagValue,
      description: tagDescription,
    },
    {
      label: 'Length',
      bits: lengthBits,
      value: codePoints.length,
      description: `${codePoints.length} ${unitLabel} (stored as ${codePoints.length - 1})`,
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
      const spec = INDIC_BY_SCRIPT[script];
      const cp = ch.codePointAt(0)!;
      const value = ch === ' ' ? KANNADA_SPACE_VALUE : cp - spec.start;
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
 * Inverse of encodeName, proving lossless round-trip encoding across all 5 scripts.
 */
export function decodeName(bits: readonly Bit[]): EncodedName {
  if (bits.length < HEADER_BITS) {
    throw new RangeError(`Bit stream too short (${bits.length} bits; minimum is ${HEADER_BITS}).`);
  }

  const primaryTag = fromBits(bits, 0, TAG_BITS);
  let script: Script;
  let tagLen: number;
  let tagValue: number;

  if (primaryTag === ENGLISH_TAG) {
    script = 'english';
    tagLen = 2;
    tagValue = ENGLISH_TAG;
  } else if (primaryTag === KANNADA_TAG) {
    script = 'kannada';
    tagLen = 2;
    tagValue = KANNADA_TAG;
  } else if (primaryTag === EXTENDED_TAG) {
    if (bits.length < 4 + LENGTH_BITS) {
      throw new RangeError(`Extended bit stream too short (${bits.length} bits).`);
    }
    const subTag = fromBits(bits, 2, 2);
    const match = INDIC_BLOCKS.find((b) => b.extendedSubTag === subTag);
    if (!match) {
      throw new RangeError(`Unsupported extended single-script tag 11${subTag.toString(2).padStart(2, '0')}.`);
    }
    script = match.script;
    tagLen = 4;
    tagValue = (EXTENDED_TAG << 2) | subTag;
  } else {
    throw new RangeError(`Unsupported single-script tag ${primaryTag.toString(2).padStart(2, '0')}.`);
  }

  const headerLen = tagLen + LENGTH_BITS;
  const length = fromBits(bits, tagLen, LENGTH_BITS) + 1;
  const bitsPerChar = script === 'english' ? ENGLISH_BITS_PER_CHAR : KANNADA_BITS_PER_CHAR;
  const expectedBits = headerLen + length * bitsPerChar;

  if (bits.length !== expectedBits) {
    throw new RangeError(
      `Expected exactly ${expectedBits} bits for ${script} name of length ${length}, received ${bits.length}.`,
    );
  }

  const tagBits = bits.slice(0, tagLen);
  const lengthBits = bits.slice(tagLen, headerLen);
  const symbols: number[] = [];
  const chars: string[] = [];
  const fields: BitFieldSegment[] = [
    {
      label: 'Script',
      bits: tagBits,
      value: tagValue,
      description: `${SCRIPT_LABELS[script]} (${tagBits.join('')})`,
    },
    {
      label: 'Length',
      bits: lengthBits,
      value: length,
      description: `${length} (stored as ${length - 1})`,
    },
  ];

  for (let i = 0; i < length; i++) {
    const start = headerLen + i * bitsPerChar;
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
      const spec = INDIC_BY_SCRIPT[script];
      if (value === KANNADA_SPACE_VALUE) {
        chars.push(' ');
        fields.push({ label: 'Space', bits: chunk, value, description: 'Space → 127' });
      } else {
        const cp = spec.start + value;
        if (!isAllowedInBlock(cp, spec)) {
          throw new RangeError(
            `Invalid ${spec.label} 7-bit symbol ${value} (U+${cp.toString(16).toUpperCase().padStart(4, '0')}) at index ${i}.`,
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
    headerBits: bits.slice(0, headerLen),
    payloadBits: bits.slice(headerLen),
    bits: [...bits],
    fields,
  };
}

/**
 * Rebuild a single EncodedName given its script and raw payload bits (used by pair decoding).
 */
export function decodePayloadForScript(script: Script, payloadBits: readonly Bit[]): EncodedName {
  if (script === 'english') {
    const len = payloadBits.length / ENGLISH_BITS_PER_CHAR;
    return decodeName([...toBits(ENGLISH_TAG, 2), ...toBits(len - 1, LENGTH_BITS), ...payloadBits]);
  }
  if (script === 'kannada') {
    const len = payloadBits.length / KANNADA_BITS_PER_CHAR;
    return decodeName([...toBits(KANNADA_TAG, 2), ...toBits(len - 1, LENGTH_BITS), ...payloadBits]);
  }
  const spec = INDIC_BY_SCRIPT[script];
  const len = payloadBits.length / KANNADA_BITS_PER_CHAR;
  return decodeName([
    ...toBits(EXTENDED_TAG, 2),
    ...toBits(spec.extendedSubTag!, 2),
    ...toBits(len - 1, LENGTH_BITS),
    ...payloadBits,
  ]);
}
