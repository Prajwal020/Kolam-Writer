/**
 * Independent dot-grid families documented in South Indian kolam/muggu/rangoli literature.
 * Non-rectangular grids never assume the rectangular gcd(m, n) mirror-curve theorem.
 */

export type TraditionalGridKind =
  | 'ner-pulli'
  | 'idu-pulli-diamond'
  | 'staggered-hex'
  | 'radial-rings';

export interface DotPoint {
  readonly x: number;
  readonly y: number;
  readonly row: number;
  readonly col: number;
}

export interface TraditionalDotGrid {
  readonly kind: TraditionalGridKind;
  readonly label: string;
  readonly rowCounts: readonly number[];
  readonly dots: readonly DotPoint[];
  readonly width: number;
  readonly height: number;
  readonly note: string;
}

/**
 * Square/rectangular straight grid (Tamil: ner pulli / நேர் புள்ளி).
 */
export function buildNerPulliGrid(rows: number, cols: number): TraditionalDotGrid {
  const rCount = Math.max(2, Math.min(11, Math.round(rows)));
  const cCount = Math.max(2, Math.min(11, Math.round(cols)));
  const dots: DotPoint[] = [];
  for (let r = 0; r < rCount; r++) {
    for (let c = 0; c < cCount; c++) {
      dots.push({ x: 2 * c + 1, y: 2 * r + 1, row: r, col: c });
    }
  }
  return {
    kind: 'ner-pulli',
    label: `Ner Pulli (${rCount}×${cCount} straight)`,
    rowCounts: Array.from({ length: rCount }, () => cCount),
    dots,
    width: cCount * 2,
    height: rCount * 2,
    note: 'Rows and columns align straight vertically and horizontally; supports rectangular mirror-curve tracing.',
  };
}

/**
 * Diamond decreasing-row staggered grid (Tamil: idu / sandhi pulli, e.g. 1-3-5-3-1).
 * `maxWidth` must be odd >= 3.
 */
export function buildDiamondIduPulliGrid(maxWidth = 5): TraditionalDotGrid {
  const peak = Math.max(3, Math.min(9, maxWidth % 2 === 0 ? maxWidth + 1 : maxWidth));
  const rowCounts: number[] = [];
  for (let w = 1; w <= peak; w += 2) rowCounts.push(w);
  for (let w = peak - 2; w >= 1; w -= 2) rowCounts.push(w);

  const dots: DotPoint[] = [];
  const totalRows = rowCounts.length;
  for (let r = 0; r < totalRows; r++) {
    const count = rowCounts[r]!;
    const offsetX = (peak - count) + 1;
    for (let c = 0; c < count; c++) {
      dots.push({
        x: offsetX + c * 2,
        y: 2 * r + 1,
        row: r,
        col: c,
      });
    }
  }
  return {
    kind: 'idu-pulli-diamond',
    label: `Idu/Sandhi Pulli Diamond (${rowCounts.join('-')})`,
    rowCounts,
    dots,
    width: peak * 2,
    height: totalRows * 2,
    note: 'Symmetric staggered rows increasing by +2 then decreasing by −2. Does not use rectangular gcd(m, n).',
  };
}

/**
 * Alternating staggered lattice (n, n-1, n, ...) creating triangular sandhi gaps.
 */
export function buildStaggeredHexGrid(rows = 5, baseCols = 5): TraditionalDotGrid {
  const rCount = Math.max(3, Math.min(9, Math.round(rows)));
  const cBase = Math.max(3, Math.min(9, Math.round(baseCols)));
  const rowCounts: number[] = [];
  const dots: DotPoint[] = [];
  const rowSpacing = Math.sqrt(3);

  for (let r = 0; r < rCount; r++) {
    const count = r % 2 === 0 ? cBase : Math.max(2, cBase - 1);
    rowCounts.push(count);
    const shift = r % 2 === 0 ? 1 : 2;
    for (let c = 0; c < count; c++) {
      dots.push({
        x: shift + c * 2,
        y: 1 + r * rowSpacing,
        row: r,
        col: c,
      });
    }
  }
  return {
    kind: 'staggered-hex',
    label: `Staggered Triangular (${rowCounts.join('-')})`,
    rowCounts,
    dots,
    width: cBase * 2,
    height: 2 + (rCount - 1) * rowSpacing,
    note: 'Alternate rows offset by half a column spacing to form triangular junctions (sandhi).',
  };
}

/**
 * Concentric polar ring layout used for floral pookalam and radial rangoli compositions.
 */
export function buildRadialRingGrid(rings = 3, basePetals = 8): TraditionalDotGrid {
  const ringCount = Math.max(2, Math.min(6, Math.round(rings)));
  const size = ringCount * 4 + 2;
  const cx = size / 2;
  const cy = size / 2;
  const dots: DotPoint[] = [{ x: cx, y: cy, row: 0, col: 0 }];
  const rowCounts: number[] = [1];

  for (let r = 1; r <= ringCount; r++) {
    const count = basePetals * r;
    rowCounts.push(count);
    const radius = r * 2;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 - Math.PI / 2;
      dots.push({
        x: cx + Math.cos(ang) * radius,
        y: cy + Math.sin(ang) * radius,
        row: r,
        col: i,
      });
    }
  }

  return {
    kind: 'radial-rings',
    label: `Concentric Rings (${ringCount} rings)`,
    rowCounts,
    dots,
    width: size,
    height: size,
    note: 'Polar concentric guide used for Kerala pookalam floral carpets and radial rangoli — not a pulli mirror-curve grid.',
  };
}

export function validateDotGridSymmetry(grid: TraditionalDotGrid): {
  horizontal: boolean;
  vertical: boolean;
  dotCount: number;
} {
  const eps = 1e-3;
  const hasDot = (x: number, y: number): boolean =>
    grid.dots.some((d) => Math.abs(d.x - x) < eps && Math.abs(d.y - y) < eps);

  let horizontal = true;
  let vertical = true;
  for (const d of grid.dots) {
    if (!hasDot(grid.width - d.x, d.y)) horizontal = false;
    if (!hasDot(d.x, grid.height - d.y)) vertical = false;
  }
  return { horizontal, vertical, dotCount: grid.dots.length };
}
