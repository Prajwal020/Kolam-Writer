import {
  encodeName,
  ENGLISH_BITS_PER_CHAR,
  fromBits,
  KANNADA_BITS_PER_CHAR,
  LENGTH_BITS,
  TAG_BITS,
  toBits,
  decodeName,
} from './encoding';
import type { Bit, BitFieldSegment, EncodedName, EncodedPair, Script, ValidationErrorCode } from './types';

/**
 * Dual-name encoding (mode tag 10):
 * - Header (14 bits, pinned to innermost orbits):
 *     tag (2 bits: 10)
 *     + scriptA (1 bit: 0 English, 1 Kannada)
 *     + lenA - 1 (5 bits)
 *     + scriptB (1 bit: 0 English, 1 Kannada)
 *     + lenB - 1 (5 bits)
 * - Payload (placed concentrically from the outer ring inward):
 *     payloadA + payloadB
 *
 * Names are sorted canonically by (script, normalized code-point order) so
 * encodeNamePair(A, B) is strictly identical to encodeNamePair(B, A).
 */
export const COMBINED_TAG = 0b10;
export const PAIR_HEADER_BITS = TAG_BITS + 1 + LENGTH_BITS + 1 + LENGTH_BITS; // 14

export type PairEncodingResult =
  | { readonly ok: true; readonly pair: EncodedPair }
  | {
      readonly ok: false;
      readonly code: ValidationErrorCode;
      readonly error: string;
      readonly which: 'primary' | 'secondary';
      readonly invalidChars?: readonly string[];
    };

function compareEncodedNames(a: EncodedName, b: EncodedName): number {
  if (a.script !== b.script) {
    return a.script === 'english' ? -1 : 1;
  }
  const ca = Array.from(a.normalizedName);
  const cb = Array.from(b.normalizedName);
  const minLen = Math.min(ca.length, cb.length);
  for (let i = 0; i < minLen; i++) {
    const pa = ca[i]!.codePointAt(0)!;
    const pb = cb[i]!.codePointAt(0)!;
    if (pa !== pb) return pa - pb;
  }
  return ca.length - cb.length;
}

export function encodeNamePair(nameA: string, nameB: string): PairEncodingResult {
  const resA = encodeName(nameA);
  if (!resA.ok) {
    return {
      ok: false,
      code: resA.code,
      error: `First name: ${resA.error}`,
      which: 'primary',
      ...(resA.invalidChars ? { invalidChars: resA.invalidChars } : {}),
    };
  }

  const resB = encodeName(nameB);
  if (!resB.ok) {
    return {
      ok: false,
      code: resB.code,
      error: `Second name: ${resB.error}`,
      which: 'secondary',
      ...(resB.invalidChars ? { invalidChars: resB.invalidChars } : {}),
    };
  }

  const ordered =
    compareEncodedNames(resA.encoded, resB.encoded) <= 0
      ? ([resA.encoded, resB.encoded] as const)
      : ([resB.encoded, resA.encoded] as const);

  const [first, second] = ordered;
  const tagBits = toBits(COMBINED_TAG, TAG_BITS);
  const scriptABit: Bit = first.script === 'kannada' ? 1 : 0;
  const lenABits = toBits(first.length - 1, LENGTH_BITS);
  const scriptBBit: Bit = second.script === 'kannada' ? 1 : 0;
  const lenBBits = toBits(second.length - 1, LENGTH_BITS);

  const headerBits: Bit[] = [...tagBits, scriptABit, ...lenABits, scriptBBit, ...lenBBits];
  const payloadBits: Bit[] = [...first.payloadBits, ...second.payloadBits];

  const fields: BitFieldSegment[] = [
    {
      label: 'Mode',
      bits: tagBits,
      value: COMBINED_TAG,
      description: 'Two-name pair (10, A+B = B+A)',
    },
    {
      label: 'Name 1',
      bits: [scriptABit, ...lenABits],
      value: first.length,
      description: `${first.normalizedName} (${first.script}, len ${first.length})`,
    },
    ...first.fields.slice(2),
    {
      label: 'Name 2',
      bits: [scriptBBit, ...lenBBits],
      value: second.length,
      description: `${second.normalizedName} (${second.script}, len ${second.length})`,
    },
    ...second.fields.slice(2),
  ];

  return {
    ok: true,
    pair: {
      primary: first,
      secondary: second,
      displayLabel: `${first.normalizedName} + ${second.normalizedName}`,
      headerBits,
      payloadBits,
      bits: [...headerBits, ...payloadBits],
      fields,
    },
  };
}

/**
 * Inverse of encodeNamePair, proving lossless recovery of the canonical unordered pair.
 */
export function decodeNamePair(bits: readonly Bit[]): EncodedPair {
  if (bits.length < PAIR_HEADER_BITS) {
    throw new RangeError(`Pair bit stream too short (${bits.length} bits; minimum is ${PAIR_HEADER_BITS}).`);
  }
  const tag = fromBits(bits, 0, TAG_BITS);
  if (tag !== COMBINED_TAG) {
    throw new RangeError(`Expected combined tag 10, received ${tag.toString(2).padStart(2, '0')}.`);
  }

  const scriptA: Script = bits[2] === 1 ? 'kannada' : 'english';
  const lenA = fromBits(bits, 3, LENGTH_BITS) + 1;
  const scriptB: Script = bits[8] === 1 ? 'kannada' : 'english';
  const lenB = fromBits(bits, 9, LENGTH_BITS) + 1;

  const widthA = lenA * (scriptA === 'english' ? ENGLISH_BITS_PER_CHAR : KANNADA_BITS_PER_CHAR);
  const widthB = lenB * (scriptB === 'english' ? ENGLISH_BITS_PER_CHAR : KANNADA_BITS_PER_CHAR);
  const expected = PAIR_HEADER_BITS + widthA + widthB;
  if (bits.length !== expected) {
    throw new RangeError(`Expected ${expected} bits for pair, received ${bits.length}.`);
  }

  const payloadA = bits.slice(PAIR_HEADER_BITS, PAIR_HEADER_BITS + widthA);
  const payloadB = bits.slice(PAIR_HEADER_BITS + widthA);

  const singleBitsA: Bit[] = [...toBits(scriptA === 'kannada' ? 1 : 0, TAG_BITS), ...toBits(lenA - 1, LENGTH_BITS), ...payloadA];
  const singleBitsB: Bit[] = [...toBits(scriptB === 'kannada' ? 1 : 0, TAG_BITS), ...toBits(lenB - 1, LENGTH_BITS), ...payloadB];
  const first = decodeName(singleBitsA);
  const second = decodeName(singleBitsB);

  return {
    primary: first,
    secondary: second,
    displayLabel: `${first.normalizedName} + ${second.normalizedName}`,
    headerBits: bits.slice(0, PAIR_HEADER_BITS),
    payloadBits: bits.slice(PAIR_HEADER_BITS),
    bits: [...bits],
    fields: [
      {
        label: 'Mode',
        bits: bits.slice(0, TAG_BITS),
        value: COMBINED_TAG,
        description: 'Two-name pair (10, A+B = B+A)',
      },
      {
        label: 'Name 1',
        bits: bits.slice(2, 8),
        value: lenA,
        description: `${first.normalizedName} (${first.script}, len ${lenA})`,
      },
      ...first.fields.slice(2),
      {
        label: 'Name 2',
        bits: bits.slice(8, 14),
        value: lenB,
        description: `${second.normalizedName} (${second.script}, len ${lenB})`,
      },
      ...second.fields.slice(2),
    ],
  };
}
