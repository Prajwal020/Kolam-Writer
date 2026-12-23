import { getInternalSiteCount } from '../grid';
import type { KolamPattern, MirrorPosition } from '../types';

export interface CharacterTraceEntry {
  readonly label: string;
  readonly codePointHex: string;
  readonly offsetValue: number;
  readonly bits: string;
  readonly payloadStart: number;
  readonly payloadEnd: number;
  readonly orbitIds: readonly number[];
  readonly positions: readonly MirrorPosition[];
}

export interface PatternMetricsReport {
  readonly rows: number;
  readonly cols: number;
  readonly dotCount: number;
  readonly availableSites: number;
  readonly activeMirrors: number;
  readonly mirrorDensityPct: number;
  readonly headerLength: number;
  readonly payloadLength: number;
  readonly capacity: number;
  readonly utilizationPct: number;
  readonly loopCount: number;
  readonly baseLoopCount: number;
  readonly loopLengths: readonly number[];
  readonly totalCurveLength: number;
  readonly requestedSymmetry: string;
  readonly achievedSymmetry: string;
  readonly flipCount: number;
  readonly independentOrbits: number;
  readonly charTraces: readonly CharacterTraceEntry[];
}

export function formatSymmetryLabel(pattern: Pick<KolamPattern, 'symmetryMode' | 'symmetryFlags' | 'isFourFoldSymmetric'>): {
  requested: string;
  achieved: string;
} {
  const requested =
    pattern.symmetryMode === 'd4'
      ? 'D₄ (8-fold)'
      : pattern.symmetryMode === 'c4'
        ? 'C₄ (Spin)'
        : pattern.symmetryMode === 'd2'
          ? 'D₂ (4-fold)'
          : 'Direct (none)';
  const achieved = pattern.symmetryFlags.eightFold
    ? 'D₄ (8-fold)'
    : pattern.symmetryFlags.rotational90
      ? 'C₄ (Spin)'
      : pattern.isFourFoldSymmetric
        ? 'D₂ (4-fold)'
        : pattern.symmetryFlags.horizontal ||
            pattern.symmetryFlags.vertical ||
            pattern.symmetryFlags.rotational180
          ? '2-fold'
          : 'Asymmetric';
  return { requested, achieved };
}

export function analyzePattern(pattern: KolamPattern): PatternMetricsReport {
  const availableSites = getInternalSiteCount(pattern.rows, pattern.cols);
  let activeMirrors = 0;
  for (const row of pattern.grid.vertical) for (const b of row) if (b === 1) activeMirrors++;
  for (const row of pattern.grid.horizontal) for (const b of row) if (b === 1) activeMirrors++;

  const { requested, achieved } = formatSymmetryLabel(pattern);
  const fields = pattern.encodedPair ? pattern.encodedPair.fields : pattern.encoded.fields;

  const charTraces: CharacterTraceEntry[] = [];
  let payloadCursor = 0;
  for (const seg of fields) {
    if (
      seg.label === 'Script' ||
      seg.label === 'Length' ||
      seg.label === 'Mode' ||
      seg.label === 'Name 1' ||
      seg.label === 'Name 2'
    ) {
      continue;
    }
    const width = seg.bits.length;
    const orbitIds: number[] = [];
    const positions: MirrorPosition[] = [];
    for (let k = 0; k < width; k++) {
      const idx = payloadCursor + k;
      if (idx < pattern.orbits.length) {
        orbitIds.push(idx);
        positions.push(...pattern.orbits[idx]!.positions);
      }
    }
    const cpHex =
      seg.label === 'Space'
        ? 'U+0020'
        : `U+${(seg.label.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`;
    charTraces.push({
      label: seg.label,
      codePointHex: cpHex,
      offsetValue: seg.value,
      bits: seg.bits.join(''),
      payloadStart: payloadCursor,
      payloadEnd: payloadCursor + width - 1,
      orbitIds,
      positions,
    });
    payloadCursor += width;
  }

  return {
    rows: pattern.rows,
    cols: pattern.cols,
    dotCount: pattern.rows * pattern.cols,
    availableSites,
    activeMirrors,
    mirrorDensityPct: availableSites > 0 ? Math.round((activeMirrors / availableSites) * 1000) / 10 : 0,
    headerLength: pattern.headerBits.length,
    payloadLength: pattern.payloadBits.length,
    capacity: pattern.capacity,
    utilizationPct:
      pattern.capacity > 0
        ? Math.round((pattern.bits.length / pattern.capacity) * 1000) / 10
        : 0,
    loopCount: pattern.loopCount,
    baseLoopCount: pattern.baseLoopCount,
    loopLengths: pattern.geometry.loops.map((l) => l.segments.length),
    totalCurveLength: Math.round(pattern.geometry.totalLength * 10) / 10,
    requestedSymmetry: requested,
    achievedSymmetry: achieved,
    flipCount: pattern.flips.length,
    independentOrbits: pattern.orbits.length || availableSites,
    charTraces,
  };
}
