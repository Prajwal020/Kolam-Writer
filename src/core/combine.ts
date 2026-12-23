import {
  CODE_TO_SCRIPT,
  decodePayloadForScript,
  encodeName,
  ENGLISH_BITS_PER_CHAR,
  fromBits,
  KANNADA_BITS_PER_CHAR,
  LENGTH_BITS,
  SCRIPT_TO_CODE,
  TAG_BITS,
  toBits,
} from './encoding';
import type { Bit, BitFieldSegment, EncodedName, EncodedPair, ValidationErrorCode } from './types';

/**
 * Dual-name encoding:
 * - Compact pair (tag 10, 14 header bits) when both names are English or Kannada (v1-compatible):
 *     10 + scriptA (1) + lenA-1 (5) + scriptB (1) + lenB-1 (5) + payloadA + payloadB
 * - Extended pair (tag 1111, 20 header bits) when either name uses Devanagari, Tamil, or Telugu:
 *     1111 + scriptA (3) + lenA-1 (5) + scriptB (3) + lenB-1 (5) + payloadA + payloadB
 *
 * Names are sorted canonically by (scriptCode, normalized code-point order) so
 * encodeNamePair(A, B) is strictly identical to encodeNamePair(B, A).
 */
export const COMBINED_TAG = 0b10;
export const EXTENDED_PAIR_TAG = 0b1111;
export const PAIR_HEADER_BITS = TAG_BITS + 1 + LENGTH_BITS + 1 + LENGTH_BITS; // 14
export const EXTENDED_PAIR_HEADER_BITS = 4 + 3 + LENGTH_BITS + 3 + LENGTH_BITS; // 20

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
  const caCode = SCRIPT_TO_CODE[a.script];
  const cbCode = SCRIPT_TO_CODE[b.script];
  if (caCode !== cbCode) return caCode - cbCode;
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

function isCompactScript(s: EncodedName['script']): boolean {
  return s === 'english' || s === 'kannada';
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

  const [first, second] =
    compareEncodedNames(resA.encoded, resB.encoded) <= 0
      ? ([resA.encoded, resB.encoded] as const)
      : ([resB.encoded, resA.encoded] as const);

  const useCompact = isCompactScript(first.script) && isCompactScript(second.script);
  const payloadBits: Bit[] = [...first.payloadBits, ...second.payloadBits];

  let headerBits: Bit[];
  let tagBits: Bit[];
  let tagValue: number;
  let headA: Bit[];
  let headB: Bit[];

  if (useCompact) {
    tagValue = COMBINED_TAG;
    tagBits = toBits(COMBINED_TAG, TAG_BITS);
    headA = [first.script === 'kannada' ? 1 : 0, ...toBits(first.length - 1, LENGTH_BITS)];
    headB = [second.script === 'kannada' ? 1 : 0, ...toBits(second.length - 1, LENGTH_BITS)];
    headerBits = [...tagBits, ...headA, ...headB];
  } else {
    tagValue = EXTENDED_PAIR_TAG;
    tagBits = toBits(EXTENDED_PAIR_TAG, 4);
    headA = [...toBits(SCRIPT_TO_CODE[first.script], 3), ...toBits(first.length - 1, LENGTH_BITS)];
    headB = [...toBits(SCRIPT_TO_CODE[second.script], 3), ...toBits(second.length - 1, LENGTH_BITS)];
    headerBits = [...tagBits, ...headA, ...headB];
  }

  const fields: BitFieldSegment[] = [
    {
      label: 'Mode',
      bits: tagBits,
      value: tagValue,
      description: `Two-name pair (${tagBits.join('')}, A+B = B+A)`,
    },
    {
      label: 'Name 1',
      bits: headA,
      value: first.length,
      description: `${first.normalizedName} (${first.script}, len ${first.length})`,
    },
    ...first.fields.slice(2),
    {
      label: 'Name 2',
      bits: headB,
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
 * Inverse of encodeNamePair, proving lossless recovery of any unordered pair across all 5 scripts.
 */
export function decodeNamePair(bits: readonly Bit[]): EncodedPair {
  if (bits.length < PAIR_HEADER_BITS) {
    throw new RangeError(`Pair bit stream too short (${bits.length} bits; minimum is ${PAIR_HEADER_BITS}).`);
  }

  const topTag = fromBits(bits, 0, TAG_BITS);
  let headerLen: number;
  let scriptA: EncodedName['script'];
  let lenA: number;
  let scriptB: EncodedName['script'];
  let lenB: number;
  let tagValue: number;
  let headA: Bit[];
  let headB: Bit[];
  let tagBits: Bit[];

  if (topTag === COMBINED_TAG) {
    headerLen = PAIR_HEADER_BITS;
    tagValue = COMBINED_TAG;
    tagBits = bits.slice(0, 2);
    headA = bits.slice(2, 8);
    headB = bits.slice(8, 14);
    scriptA = bits[2] === 1 ? 'kannada' : 'english';
    lenA = fromBits(bits, 3, LENGTH_BITS) + 1;
    scriptB = bits[8] === 1 ? 'kannada' : 'english';
    lenB = fromBits(bits, 9, LENGTH_BITS) + 1;
  } else if (bits.length >= EXTENDED_PAIR_HEADER_BITS && fromBits(bits, 0, 4) === EXTENDED_PAIR_TAG) {
    headerLen = EXTENDED_PAIR_HEADER_BITS;
    tagValue = EXTENDED_PAIR_TAG;
    tagBits = bits.slice(0, 4);
    headA = bits.slice(4, 12);
    headB = bits.slice(12, 20);
    const codeA = fromBits(bits, 4, 3);
    const codeB = fromBits(bits, 12, 3);
    const sa = CODE_TO_SCRIPT[codeA];
    const sb = CODE_TO_SCRIPT[codeB];
    if (!sa || !sb) {
      throw new RangeError(`Unknown script code in extended pair (${codeA}, ${codeB}).`);
    }
    scriptA = sa;
    scriptB = sb;
    lenA = fromBits(bits, 7, LENGTH_BITS) + 1;
    lenB = fromBits(bits, 15, LENGTH_BITS) + 1;
  } else {
    throw new RangeError(`Unsupported pair tag ${topTag.toString(2).padStart(2, '0')}.`);
  }

  const widthA = lenA * (scriptA === 'english' ? ENGLISH_BITS_PER_CHAR : KANNADA_BITS_PER_CHAR);
  const widthB = lenB * (scriptB === 'english' ? ENGLISH_BITS_PER_CHAR : KANNADA_BITS_PER_CHAR);
  const expected = headerLen + widthA + widthB;
  if (bits.length !== expected) {
    throw new RangeError(`Expected ${expected} bits for pair, received ${bits.length}.`);
  }

  const first = decodePayloadForScript(scriptA, bits.slice(headerLen, headerLen + widthA));
  const second = decodePayloadForScript(scriptB, bits.slice(headerLen + widthA));

  return {
    primary: first,
    secondary: second,
    displayLabel: `${first.normalizedName} + ${second.normalizedName}`,
    headerBits: bits.slice(0, headerLen),
    payloadBits: bits.slice(headerLen),
    bits: [...bits],
    fields: [
      {
        label: 'Mode',
        bits: tagBits,
        value: tagValue,
        description: `Two-name pair (${tagBits.join('')}, A+B = B+A)`,
      },
      {
        label: 'Name 1',
        bits: headA,
        value: lenA,
        description: `${first.normalizedName} (${first.script}, len ${lenA})`,
      },
      ...first.fields.slice(2),
      {
        label: 'Name 2',
        bits: headB,
        value: lenB,
        description: `${second.normalizedName} (${second.script}, len ${lenB})`,
      },
      ...second.fields.slice(2),
    ],
  };
}
