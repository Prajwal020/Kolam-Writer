import { COMBINED_TAG, decodeNamePair, EXTENDED_PAIR_TAG, PAIR_HEADER_BITS, EXTENDED_PAIR_HEADER_BITS } from '../combine';
import {
  decodeName,
  ENGLISH_BITS_PER_CHAR,
  fromBits,
  INDIC_BLOCKS,
  KANNADA_BITS_PER_CHAR,
  LENGTH_BITS,
} from '../encoding';
import { cloneGrid, getMirror, getOrbitsForMode, setMirror } from '../grid';
import type {
  Bit,
  EncodedName,
  EncodedPair,
  MirrorFlip,
  MirrorGrid,
  SymmetryMode,
} from '../types';

export interface DecodeStep {
  readonly step: number;
  readonly title: string;
  readonly beginner: string;
  readonly advanced: string;
  readonly ok: boolean;
}

export type DecodeGridResult =
  | {
      readonly ok: true;
      readonly encodingVersion: 1 | 2;
      readonly isCombined: boolean;
      readonly normalizedName: string;
      readonly scriptLabel: string;
      readonly encoded?: EncodedName;
      readonly encodedPair?: EncodedPair;
      readonly headerBits: readonly Bit[];
      readonly payloadBits: readonly Bit[];
      readonly paddingBits: readonly Bit[];
      readonly capacity: number;
      readonly usedFlipsToInvert: number;
      readonly steps: readonly DecodeStep[];
    }
  | {
      readonly ok: false;
      readonly code:
        | 'SYMMETRY_MISMATCH'
        | 'ORBIT_BROKEN'
        | 'UNKNOWN_TAG'
        | 'TRUNCATED_HEADER'
        | 'BAD_PAYLOAD_LENGTH'
        | 'NONZERO_PADDING'
        | 'INVALID_SYMBOL'
        | 'BAD_FLIP_HISTORY';
      readonly error: string;
      readonly hint: string;
      readonly steps: readonly DecodeStep[];
    };

/**
 * Invert recorded one-line bridge flips in reverse order to reconstruct the base grid.
 */
export function reconstructBaseGridFromFlips(
  grid: MirrorGrid,
  flips: readonly MirrorFlip[],
): { ok: true; baseGrid: MirrorGrid } | { ok: false; error: string } {
  const working = cloneGrid(grid);
  for (let i = flips.length - 1; i >= 0; i--) {
    const f = flips[i]!;
    if (f.orientation !== 'vertical' && f.orientation !== 'horizontal') {
      return { ok: false, error: `Flip #${i} has invalid orientation.` };
    }
    const maxR = f.orientation === 'vertical' ? grid.rows : grid.rows - 1;
    const maxC = f.orientation === 'vertical' ? grid.cols - 1 : grid.cols;
    if (f.row < 0 || f.row >= maxR || f.col < 0 || f.col >= maxC) {
      return { ok: false, error: `Flip #${i} at (${f.row}, ${f.col}) is outside grid bounds.` };
    }
    const current = getMirror(working, f);
    if (current !== f.to) {
      return {
        ok: false,
        error: `Flip #${i} expected mirror=${f.to} at ${f.orientation}(${f.row},${f.col}), found ${current}.`,
      };
    }
    setMirror(working, f, f.from);
  }
  return { ok: true, baseGrid: working };
}

/**
 * Decode a Kolam Writer base mirror grid (or one-line grid + flip history) back into
 * the original normalized name(s) with a 7-step educational trace.
 * Never claims arbitrary patterns or photographs can be decoded.
 */
export function decodeKolamGrid(
  grid: MirrorGrid,
  symmetryMode: SymmetryMode,
  flips?: readonly MirrorFlip[],
): DecodeGridResult {
  const steps: DecodeStep[] = [];

  // Optional one-line flip inversion
  let workingGrid = grid;
  let usedFlipsToInvert = 0;
  if (flips && flips.length > 0) {
    const inv = reconstructBaseGridFromFlips(grid, flips);
    if (!inv.ok) {
      return {
        ok: false,
        code: 'BAD_FLIP_HISTORY',
        error: inv.error,
        hint: 'Ensure the flip history matches this exact one-line grid from start to finish.',
        steps: [
          {
            step: 1,
            title: 'Invert one-line flips',
            beginner: 'Could not undo the one-line bridge flips cleanly.',
            advanced: inv.error,
            ok: false,
          },
        ],
      };
    }
    workingGrid = inv.baseGrid;
    usedFlipsToInvert = flips.length;
  }

  // Step 1: Identify grid & symmetry compatibility
  if ((symmetryMode === 'c4' || symmetryMode === 'd4') && workingGrid.rows !== workingGrid.cols) {
    return {
      ok: false,
      code: 'SYMMETRY_MISMATCH',
      error: `${symmetryMode.toUpperCase()} decoding requires a square grid, got ${workingGrid.rows}×${workingGrid.cols}.`,
      hint: 'Try D₂ or Direct symmetry for rectangular grids.',
      steps: [
        {
          step: 1,
          title: 'Grid & symmetry mode',
          beginner: `A ${workingGrid.rows}×${workingGrid.cols} grid cannot use square ${symmetryMode.toUpperCase()} symmetry.`,
          advanced: `rows (${workingGrid.rows}) !== cols (${workingGrid.cols})`,
          ok: false,
        },
      ],
    };
  }

  const orbits = getOrbitsForMode(workingGrid.rows, workingGrid.cols, symmetryMode);
  const capacity = orbits.length;
  steps.push({
    step: 1,
    title: 'Grid & symmetry mode',
    beginner: `Found a ${workingGrid.rows}×${workingGrid.cols} dot grid using ${symmetryMode.toUpperCase()} grouping${usedFlipsToInvert > 0 ? ` (after reversing ${usedFlipsToInvert} one-line flips)` : ''}.`,
    advanced: `${workingGrid.rows}×${workingGrid.cols} dots · mode=${symmetryMode} · orbits=${capacity} · invertedFlips=${usedFlipsToInvert}`,
    ok: true,
  });

  // Step 2: Check orbit uniformity & extract bit slots
  const slots: Bit[] = [];
  for (const orbit of orbits) {
    const firstVal = getMirror(workingGrid, orbit.positions[0]!);
    for (let j = 1; j < orbit.positions.length; j++) {
      const otherVal = getMirror(workingGrid, orbit.positions[j]!);
      if (otherVal !== firstVal) {
        steps.push({
          step: 2,
          title: 'Ordered mirror-position groups',
          beginner: 'Some symmetric partner positions disagree, so this grid was edited outside its symmetry group (or is a one-line pattern missing flip history).',
          advanced: `Orbit ${orbit.id} mismatch: ${orbit.positions[0]!.orientation}(${orbit.positions[0]!.row},${orbit.positions[0]!.col})=${firstVal} vs ${orbit.positions[j]!.orientation}(${orbit.positions[j]!.row},${orbit.positions[j]!.col})=${otherVal}`,
          ok: false,
        });
        return {
          ok: false,
          code: 'ORBIT_BROKEN',
          error: `Symmetry orbit ${orbit.id} is inconsistent under ${symmetryMode.toUpperCase()}.`,
          hint: 'One-line patterns require their base grid or flip history to decode. Arbitrary patterns cannot be decoded into names.',
          steps,
        };
      }
    }
    slots.push(firstVal);
  }

  steps.push({
    step: 2,
    title: 'Ordered mirror-position groups',
    beginner: `Grouped all mirrors cleanly into ${capacity} concentric slots from outside inward.`,
    advanced: `Consistent orbit bits [0..${capacity - 1}]: ${slots.slice(0, 48).join('')}${capacity > 48 ? '…' : ''}`,
    ok: true,
  });

  // Step 3: Read tail-reversed header bits from innermost slot inward
  const readHead = (i: number): Bit => slots[capacity - 1 - i]!;
  if (capacity < 7) {
    steps.push({
      step: 3,
      title: 'Recover header bits',
      beginner: 'This grid is too small to hold a Kolam Writer header (needs at least 7 slots).',
      advanced: `capacity=${capacity} < 7`,
      ok: false,
    });
    return {
      ok: false,
      code: 'TRUNCATED_HEADER',
      error: `Grid capacity (${capacity}) is smaller than the minimum 7-bit header.`,
      hint: 'Kolam Writer names require grids of at least 3×3 (Direct) or larger for symmetric modes.',
      steps,
    };
  }

  const tailReversed: Bit[] = [];
  const maxHead = Math.min(20, capacity);
  for (let i = 0; i < maxHead; i++) tailReversed.push(readHead(i));
  const tag2 = fromBits(tailReversed, 0, 2);

  let encodingVersion: 1 | 2 = 1;
  let isCombined = false;
  let headerLen = 7;
  let payloadLen = 0;
  let scriptLabel = '';

  if (tag2 === 0b00) {
    const len = fromBits(tailReversed, 2, LENGTH_BITS) + 1;
    headerLen = 7;
    payloadLen = len * ENGLISH_BITS_PER_CHAR;
    scriptLabel = 'English';
  } else if (tag2 === 0b01) {
    const len = fromBits(tailReversed, 2, LENGTH_BITS) + 1;
    headerLen = 7;
    payloadLen = len * KANNADA_BITS_PER_CHAR;
    scriptLabel = 'Kannada';
  } else if (tag2 === COMBINED_TAG) {
    if (capacity < PAIR_HEADER_BITS) {
      return {
        ok: false,
        code: 'TRUNCATED_HEADER',
        error: 'Grid too small for compact two-name header (needs 14 slots).',
        hint: 'Check that the symmetry mode matches how the pattern was created.',
        steps,
      };
    }
    isCombined = true;
    headerLen = PAIR_HEADER_BITS;
    const sA = tailReversed[2] === 1 ? 'kannada' : 'english';
    const lenA = fromBits(tailReversed, 3, LENGTH_BITS) + 1;
    const sB = tailReversed[8] === 1 ? 'kannada' : 'english';
    const lenB = fromBits(tailReversed, 9, LENGTH_BITS) + 1;
    payloadLen =
      lenA * (sA === 'english' ? ENGLISH_BITS_PER_CHAR : KANNADA_BITS_PER_CHAR) +
      lenB * (sB === 'english' ? ENGLISH_BITS_PER_CHAR : KANNADA_BITS_PER_CHAR);
    scriptLabel = `Compact pair (${sA} + ${sB})`;
  } else {
    // Extended tag 11xx (v2)
    encodingVersion = 2;
    if (capacity < 9) {
      return {
        ok: false,
        code: 'TRUNCATED_HEADER',
        error: 'Grid too small for extended v2 header (needs >= 9 slots).',
        hint: 'Use a valid Kolam Writer v2 grid or spec JSON.',
        steps,
      };
    }
    const subTag = fromBits(tailReversed, 2, 2);
    if ((0b11 << 2 | subTag) === EXTENDED_PAIR_TAG) {
      if (capacity < EXTENDED_PAIR_HEADER_BITS) {
        return {
          ok: false,
          code: 'TRUNCATED_HEADER',
          error: 'Grid too small for extended two-name header (needs 20 slots).',
          hint: 'Check symmetry mode and grid dimensions.',
          steps,
        };
      }
      isCombined = true;
      headerLen = EXTENDED_PAIR_HEADER_BITS;
      const codeA = fromBits(tailReversed, 4, 3);
      const lenA = fromBits(tailReversed, 7, LENGTH_BITS) + 1;
      const codeB = fromBits(tailReversed, 12, 3);
      const lenB = fromBits(tailReversed, 15, LENGTH_BITS) + 1;
      if (codeA > 4 || codeB > 4) {
        return {
          ok: false,
          code: 'UNKNOWN_TAG',
          error: `Unknown script codes (${codeA}, ${codeB}) in extended pair header.`,
          hint: 'This pattern does not match the Kolam Writer v2 encoding.',
          steps,
        };
      }
      payloadLen =
        lenA * (codeA === 0 ? ENGLISH_BITS_PER_CHAR : KANNADA_BITS_PER_CHAR) +
        lenB * (codeB === 0 ? ENGLISH_BITS_PER_CHAR : KANNADA_BITS_PER_CHAR);
      scriptLabel = 'Extended pair (v2)';
    } else {
      const match = INDIC_BLOCKS.find((b) => b.extendedSubTag === subTag);
      if (!match) {
        return {
          ok: false,
          code: 'UNKNOWN_TAG',
          error: `Unsupported extended header tag 11${subTag.toString(2).padStart(2, '0')}.`,
          hint: 'Only Kolam Writer v1/v2 grids can be decoded.',
          steps,
        };
      }
      const len = fromBits(tailReversed, 4, LENGTH_BITS) + 1;
      headerLen = 9;
      payloadLen = len * KANNADA_BITS_PER_CHAR;
      scriptLabel = match.label;
    }
  }

  const headerBits = tailReversed.slice(0, headerLen);
  steps.push({
    step: 3,
    title: 'Recover header bits',
    beginner: `Read ${headerLen} header bits from the center of the pattern outward.`,
    advanced: `Tail-reversed slots [${capacity - 1} → ${capacity - headerLen}]: ${headerBits.join('')}`,
    ok: true,
  });

  steps.push({
    step: 4,
    title: 'Identify version & script',
    beginner: `Detected Kolam Writer v${encodingVersion} encoding for ${scriptLabel}.`,
    advanced: `version=${encodingVersion} · combined=${isCombined} · headerLen=${headerLen} · expectedPayloadLen=${payloadLen}`,
    ok: true,
  });

  if (payloadLen + headerLen > capacity) {
    steps.push({
      step: 5,
      title: 'Recover payload & verify padding',
      beginner: 'The header declares more characters than can fit inside this grid.',
      advanced: `payloadLen(${payloadLen}) + headerLen(${headerLen}) > capacity(${capacity})`,
      ok: false,
    });
    return {
      ok: false,
      code: 'BAD_PAYLOAD_LENGTH',
      error: `Header requires ${payloadLen + headerLen} bits, exceeding grid capacity ${capacity}.`,
      hint: 'Check symmetry mode or verify this grid was exported by Kolam Writer.',
      steps,
    };
  }

  const payloadBits = slots.slice(0, payloadLen);
  const paddingBits = slots.slice(payloadLen, capacity - headerLen);
  if (paddingBits.some((b) => b === 1)) {
    steps.push({
      step: 5,
      title: 'Recover payload & verify padding',
      beginner: 'Unexpected extra mirrors appear in the unused gap between payload and header — this looks like a custom/arbitrary design rather than an unmodified encoded name.',
      advanced: `Non-zero gap bits in [${payloadLen}..${capacity - headerLen - 1}]: ${paddingBits.join('')}`,
      ok: false,
    });
    return {
      ok: false,
      code: 'NONZERO_PADDING',
      error: 'Unused slots between payload and header contain mirrors (non-zero padding).',
      hint: 'Valid Kolam Writer base grids leave unused gap orbits empty (0). Provide the unmodified base grid or use a JSON spec.',
      steps,
    };
  }

  steps.push({
    step: 5,
    title: 'Recover payload & verify padding',
    beginner: `Extracted ${payloadLen} payload bits and confirmed ${paddingBits.length} unused padding slots are empty.`,
    advanced: `payload[0..${payloadLen - 1}]=${payloadBits.join('')} · zeroPad=${paddingBits.length} bits`,
    ok: true,
  });

  // Steps 6 & 7: Decode Unicode characters & reconstruct normalized name(s)
  try {
    const fullBits = [...headerBits, ...payloadBits];
    if (isCombined) {
      const pair = decodeNamePair(fullBits);
      steps.push({
        step: 6,
        title: 'Decode Unicode characters',
        beginner: `Decoded ${pair.primary.length} chars (${pair.primary.script}) and ${pair.secondary.length} chars (${pair.secondary.script}).`,
        advanced: pair.fields
          .slice(1)
          .map((f) => `${f.label}:${f.bits.join('')}`)
          .join(' · '),
        ok: true,
      });
      steps.push({
        step: 7,
        title: 'Reconstruct normalized name',
        beginner: `Decoded combined kolam-inspired name art: "${pair.displayLabel}".`,
        advanced: `Normalized pair: ["${pair.primary.normalizedName}", "${pair.secondary.normalizedName}"]`,
        ok: true,
      });
      return {
        ok: true,
        encodingVersion,
        isCombined: true,
        normalizedName: pair.displayLabel,
        scriptLabel,
        encodedPair: pair,
        headerBits,
        payloadBits,
        paddingBits,
        capacity,
        usedFlipsToInvert,
        steps,
      };
    }

    const encoded = decodeName(fullBits);
    steps.push({
      step: 6,
      title: 'Decode Unicode characters',
      beginner: `Decoded ${encoded.length} ${encoded.script} ${encoded.length === 1 ? 'character' : 'characters'} from ${payloadLen} payload bits.`,
      advanced: encoded.fields
        .slice(2)
        .map((f) => `${f.description} (${f.bits.join('')})`)
        .join(' · '),
      ok: true,
    });
    steps.push({
      step: 7,
      title: 'Reconstruct normalized name',
      beginner: `Decoded name: "${encoded.normalizedName}".`,
      advanced: `normalizedName="${encoded.normalizedName}" · script=${encoded.script} · symbols=[${encoded.symbols.join(',')}]`,
      ok: true,
    });
    return {
      ok: true,
      encodingVersion,
      isCombined: false,
      normalizedName: encoded.normalizedName,
      scriptLabel,
      encoded,
      headerBits,
      payloadBits,
      paddingBits,
      capacity,
      usedFlipsToInvert,
      steps,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid symbol in payload.';
    steps.push({
      step: 6,
      title: 'Decode Unicode characters',
      beginner: 'One or more decoded bit groups did not map to a valid character.',
      advanced: message,
      ok: false,
    });
    return {
      ok: false,
      code: 'INVALID_SYMBOL',
      error: message,
      hint: 'Verify the grid mirrors and symmetry mode match the original encoding.',
      steps,
    };
  }
}
