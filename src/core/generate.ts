import { encodeNamePair } from './combine';
import { encodeName } from './encoding';
import { buildPatternGeometry } from './geometry';
import {
  buildMirrorGridWithHeaderTail,
  chooseGridSize,
  getSymmetryFlags,
  isFourFoldSymmetric,
} from './grid';
import { makeOneLine, traceMirrorLoops } from './mirrorCurve';
import type {
  Bit,
  EncodedName,
  EncodedPair,
  GenerateResult,
  KolamOptions,
  MirrorFlip,
  MirrorGrid,
  Script,
  SymmetryMode,
  TraceResult,
} from './types';

function resolveSymmetryMode(options: KolamOptions): SymmetryMode {
  if (options.symmetryMode) return options.symmetryMode;
  if (options.symmetric === false) return 'none';
  return 'd2';
}

function assemblePattern(params: {
  normalizedName: string;
  script: Script | 'combined';
  isCombined: boolean;
  partnerNames?: readonly [string, string];
  encoded: EncodedName;
  encodedPair?: EncodedPair;
  headerBits: readonly Bit[];
  payloadBits: readonly Bit[];
  bits: readonly Bit[];
  options: KolamOptions;
}): GenerateResult {
  const symmetryMode = resolveSymmetryMode(params.options);
  const symmetric = symmetryMode !== 'none';
  const oneLine = params.options.oneLine ?? false;

  const { rows, cols } = chooseGridSize(
    params.payloadBits.length + params.headerBits.length,
    symmetryMode,
  );
  const { grid: baseGrid, orbits, capacity } = buildMirrorGridWithHeaderTail(
    rows,
    cols,
    params.payloadBits,
    params.headerBits,
    symmetryMode,
  );
  const baseTrace = traceMirrorLoops(baseGrid);
  const baseLoopCount = baseTrace.loopCount;

  let grid: MirrorGrid = baseGrid;
  let trace: TraceResult = baseTrace;
  let flips: MirrorFlip[] = [];

  if (oneLine && baseLoopCount > 1) {
    const unified = makeOneLine(baseGrid);
    grid = unified.grid;
    trace = unified.trace;
    flips = unified.flips;
  }

  const geometry = buildPatternGeometry(grid, trace, {
    ...(params.options.mirrorGap !== undefined ? { mirrorGap: params.options.mirrorGap } : {}),
    flippedSites: flips,
  });

  const symmetryFlags = getSymmetryFlags(grid);

  return {
    ok: true,
    pattern: {
      normalizedName: params.normalizedName,
      script: params.script,
      isCombined: params.isCombined,
      ...(params.partnerNames ? { partnerNames: params.partnerNames } : {}),
      encoded: params.encoded,
      ...(params.encodedPair ? { encodedPair: params.encodedPair } : {}),
      bits: params.bits,
      headerBits: params.headerBits,
      payloadBits: params.payloadBits,
      rows,
      cols,
      capacity,
      baseGrid,
      grid,
      symmetric,
      symmetryMode,
      oneLine,
      isFourFoldSymmetric: isFourFoldSymmetric(grid),
      symmetryFlags,
      orbits,
      headerOrbitCount: params.headerBits.length,
      baseLoopCount,
      loopCount: trace.loopCount,
      flips,
      trace,
      geometry,
    },
  };
}

/**
 * Pure end-to-end generator turning a single English, Kannada, Devanagari, Tamil, or Telugu name
 * into a kolam-inspired mirror curve.
 */
export function generateKolam(name: string, options: KolamOptions = {}): GenerateResult {
  const encoding = encodeName(name);
  if (!encoding.ok) {
    return encoding;
  }
  const { encoded } = encoding;
  return assemblePattern({
    normalizedName: encoded.normalizedName,
    script: encoded.script,
    isCombined: false,
    encoded,
    headerBits: encoded.headerBits,
    payloadBits: encoded.payloadBits,
    bits: encoded.bits,
    options,
  });
}

/**
 * Pure commutative two-name generator: generateCombinedKolam(A, B) produces the exact
 * same pattern as generateCombinedKolam(B, A), supporting any combination of the 5 scripts.
 */
export function generateCombinedKolam(
  nameA: string,
  nameB: string,
  options: KolamOptions = {},
): GenerateResult {
  const result = encodeNamePair(nameA, nameB);
  if (!result.ok) {
    return {
      ok: false,
      code: result.code,
      error: result.error,
      ...(result.invalidChars ? { invalidChars: result.invalidChars } : {}),
    };
  }
  const { pair } = result;
  return assemblePattern({
    normalizedName: pair.displayLabel,
    script: 'combined',
    isCombined: true,
    partnerNames: [pair.primary.normalizedName, pair.secondary.normalizedName],
    encoded: pair.primary,
    encodedPair: pair,
    headerBits: pair.headerBits,
    payloadBits: pair.payloadBits,
    bits: pair.bits,
    options,
  });
}
