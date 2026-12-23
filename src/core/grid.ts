import type { Bit, MirrorGrid, MirrorPosition, SymmetryFlags, SymmetryOrbit } from './types';

function assertGridDimensions(rows: number, cols: number): void {
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || cols < 1) {
    throw new RangeError(`Grid dimensions must be positive integers, received (${rows} × ${cols}).`);
  }
}

export function createEmptyGrid(rows: number, cols: number): MirrorGrid {
  assertGridDimensions(rows, cols);
  const vertical: Bit[][] = Array.from({ length: rows }, () =>
    Array.from({ length: Math.max(0, cols - 1) }, () => 0 as Bit),
  );
  const horizontal: Bit[][] = Array.from({ length: Math.max(0, rows - 1) }, () =>
    Array.from({ length: cols }, () => 0 as Bit),
  );
  return { rows, cols, vertical, horizontal };
}

export function cloneGrid(grid: MirrorGrid): MirrorGrid {
  return {
    rows: grid.rows,
    cols: grid.cols,
    vertical: grid.vertical.map((row) => [...row]),
    horizontal: grid.horizontal.map((row) => [...row]),
  };
}

export function getMirror(grid: MirrorGrid, pos: MirrorPosition): Bit {
  const table = pos.orientation === 'vertical' ? grid.vertical : grid.horizontal;
  const row = table[pos.row];
  const value = row?.[pos.col];
  if (value === undefined) {
    throw new RangeError(
      `Mirror position ${pos.orientation}(${pos.row}, ${pos.col}) is out of bounds for ${grid.rows}×${grid.cols}.`,
    );
  }
  return value;
}

export function setMirror(grid: MirrorGrid, pos: MirrorPosition, value: Bit): void {
  const table = pos.orientation === 'vertical' ? grid.vertical : grid.horizontal;
  const row = table[pos.row];
  if (!row || pos.col < 0 || pos.col >= row.length) {
    throw new RangeError(
      `Mirror position ${pos.orientation}(${pos.row}, ${pos.col}) is out of bounds for ${grid.rows}×${grid.cols}.`,
    );
  }
  row[pos.col] = value;
}

/**
 * Total internal mirror positions on a rows × cols dot grid:
 * rows*(cols - 1) vertical + (rows - 1)*cols horizontal = 2*rows*cols - rows - cols.
 */
export function getInternalSiteCount(rows: number, cols: number): number {
  assertGridDimensions(rows, cols);
  return rows * (cols - 1) + (rows - 1) * cols;
}

/**
 * Number of distinct four-fold reflectional (D₂) mirror orbits on a rows × cols grid.
 */
export function getSymmetricOrbitCount(rows: number, cols: number): number {
  assertGridDimensions(rows, cols);
  return (
    Math.ceil(rows / 2) * Math.ceil((cols - 1) / 2) +
    Math.ceil((rows - 1) / 2) * Math.ceil(cols / 2)
  );
}

function uniquePositions(candidates: readonly MirrorPosition[]): MirrorPosition[] {
  const seen = new Set<string>();
  const result: MirrorPosition[] = [];
  for (const pos of candidates) {
    const key = `${pos.orientation}:${pos.row}:${pos.col}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(pos);
    }
  }
  return result;
}

function siteRingDistance(rows: number, cols: number, pos: MirrorPosition): number {
  const x = pos.orientation === 'vertical' ? 2 * pos.col + 2 : 2 * pos.col + 1;
  const y = pos.orientation === 'vertical' ? 2 * pos.row + 1 : 2 * pos.row + 2;
  return Math.min(x, 2 * cols - x, y, 2 * rows - y);
}

/**
 * Partition all internal mirror positions into four-fold (D₂) reflection orbits,
 * ordered concentrically from the outermost ring inward with vertical and horizontal
 * orbits interleaved so same-length names diverge right from their outer silhouettes.
 */
export function getSymmetricOrbits(rows: number, cols: number): SymmetryOrbit[] {
  assertGridDimensions(rows, cols);
  const rawOrbits: {
    orientation: 'vertical' | 'horizontal';
    row: number;
    col: number;
    ring: number;
    positions: MirrorPosition[];
  }[] = [];
  const halfRows = Math.ceil(rows / 2);
  const halfCols = Math.ceil(cols / 2);
  const halfVCols = Math.ceil((cols - 1) / 2);
  const halfHRows = Math.ceil((rows - 1) / 2);

  for (let r = 0; r < halfRows; r++) {
    for (let c = 0; c < halfCols; c++) {
      if (c < halfVCols) {
        const mr = rows - 1 - r;
        const mc = cols - 2 - c;
        const rep: MirrorPosition = { orientation: 'vertical', row: r, col: c };
        const positions = uniquePositions([
          rep,
          { orientation: 'vertical', row: r, col: mc },
          { orientation: 'vertical', row: mr, col: c },
          { orientation: 'vertical', row: mr, col: mc },
        ]);
        rawOrbits.push({
          orientation: 'vertical',
          row: r,
          col: c,
          ring: siteRingDistance(rows, cols, rep),
          positions,
        });
      }
      if (r < halfHRows) {
        const mr = rows - 2 - r;
        const mc = cols - 1 - c;
        const rep: MirrorPosition = { orientation: 'horizontal', row: r, col: c };
        const positions = uniquePositions([
          rep,
          { orientation: 'horizontal', row: r, col: mc },
          { orientation: 'horizontal', row: mr, col: c },
          { orientation: 'horizontal', row: mr, col: mc },
        ]);
        rawOrbits.push({
          orientation: 'horizontal',
          row: r,
          col: c,
          ring: siteRingDistance(rows, cols, rep),
          positions,
        });
      }
    }
  }

  rawOrbits.sort((a, b) => {
    if (a.ring !== b.ring) return a.ring - b.ring;
    if (a.row !== b.row) return a.row - b.row;
    if (a.col !== b.col) return a.col - b.col;
    return a.orientation === 'vertical' ? -1 : 1;
  });

  return rawOrbits.map((entry, id) => ({
    id,
    orientation: entry.orientation,
    positions: entry.positions,
  }));
}

/**
 * Deterministic concentric outer-to-inner listing of every individual internal mirror position
 * (used when symmetric mode is turned off).
 */
export function getDirectSites(rows: number, cols: number): MirrorPosition[] {
  assertGridDimensions(rows, cols);
  const sites: MirrorPosition[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c < cols - 1) {
        sites.push({ orientation: 'vertical', row: r, col: c });
      }
      if (r < rows - 1) {
        sites.push({ orientation: 'horizontal', row: r, col: c });
      }
    }
  }
  sites.sort((a, b) => {
    const ra = siteRingDistance(rows, cols, a);
    const rb = siteRingDistance(rows, cols, b);
    if (ra !== rb) return ra - rb;
    if (a.row !== b.row) return a.row - b.row;
    if (a.col !== b.col) return a.col - b.col;
    return a.orientation === 'vertical' ? -1 : 1;
  });
  return sites;
}

/**
 * Pick the smallest square dot grid (n × n, n >= 3) large enough to hold bitCount bits.
 */
export function chooseGridSize(bitCount: number, symmetric: boolean): { rows: number; cols: number } {
  if (!Number.isInteger(bitCount) || bitCount < 0) {
    throw new RangeError(`bitCount must be a non-negative integer, received ${bitCount}.`);
  }
  let n = 3;
  while (true) {
    const capacity = symmetric ? getSymmetricOrbitCount(n, n) : getInternalSiteCount(n, n);
    if (capacity >= bitCount) {
      return { rows: n, cols: n };
    }
    n++;
  }
}

/**
 * Map payload bits to the outermost orbits/sites and pin the header bits at the
 * innermost tail slots [capacity - headerBits.length .. capacity - 1].
 * Unused slots between payload and header remain 0 (crossing), guaranteeing zero
 * collisions even when two different name lengths share the same grid size.
 */
export function buildMirrorGridWithHeaderTail(
  rows: number,
  cols: number,
  payloadBits: readonly Bit[],
  headerBits: readonly Bit[],
  symmetric: boolean,
): { grid: MirrorGrid; orbits: SymmetryOrbit[]; capacity: number } {
  const grid = createEmptyGrid(rows, cols);
  const totalBits = payloadBits.length + headerBits.length;

  if (symmetric) {
    const orbits = getSymmetricOrbits(rows, cols);
    const capacity = orbits.length;
    if (totalBits > capacity) {
      throw new RangeError(
        `Grid ${rows}×${cols} has only ${capacity} symmetric orbits, cannot fit ${totalBits} bits.`,
      );
    }
    for (let i = 0; i < payloadBits.length; i++) {
      if (payloadBits[i] === 1) {
        for (const pos of orbits[i]!.positions) {
          setMirror(grid, pos, 1);
        }
      }
    }
    const headerStart = capacity - headerBits.length;
    for (let i = 0; i < headerBits.length; i++) {
      if (headerBits[i] === 1) {
        for (const pos of orbits[headerStart + i]!.positions) {
          setMirror(grid, pos, 1);
        }
      }
    }
    return { grid, orbits, capacity };
  }

  const sites = getDirectSites(rows, cols);
  const capacity = sites.length;
  if (totalBits > capacity) {
    throw new RangeError(
      `Grid ${rows}×${cols} has only ${capacity} mirror positions, cannot fit ${totalBits} bits.`,
    );
  }
  for (let i = 0; i < payloadBits.length; i++) {
    if (payloadBits[i] === 1) {
      setMirror(grid, sites[i]!, 1);
    }
  }
  const headerStart = capacity - headerBits.length;
  for (let i = 0; i < headerBits.length; i++) {
    if (headerBits[i] === 1) {
      setMirror(grid, sites[headerStart + i]!, 1);
    }
  }
  return { grid, orbits: [], capacity };
}

/**
 * Sequential bit-to-orbit mapping (useful for direct bit-grid tests and sandboxes).
 */
export function buildMirrorGridFromBits(
  rows: number,
  cols: number,
  bits: readonly Bit[],
  symmetric: boolean,
): { grid: MirrorGrid; orbits: SymmetryOrbit[] } {
  const { grid, orbits } = buildMirrorGridWithHeaderTail(rows, cols, bits, [], symmetric);
  return { grid, orbits };
}

/**
 * Check horizontal reflection, vertical reflection, and 180° rotational invariance.
 */
export function getSymmetryFlags(grid: MirrorGrid): SymmetryFlags {
  const { rows, cols, vertical, horizontal } = grid;
  let horiz = true; // left-right mirror invariance
  let vert = true; // top-bottom mirror invariance
  let rot180 = true;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const v = vertical[r]![c]!;
      if (horiz && v !== vertical[r]![cols - 2 - c]!) horiz = false;
      if (vert && v !== vertical[rows - 1 - r]![c]!) vert = false;
      if (rot180 && v !== vertical[rows - 1 - r]![cols - 2 - c]!) rot180 = false;
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const h = horizontal[r]![c]!;
      if (horiz && h !== horizontal[r]![cols - 1 - c]!) horiz = false;
      if (vert && h !== horizontal[rows - 2 - r]![c]!) vert = false;
      if (rot180 && h !== horizontal[rows - 2 - r]![cols - 1 - c]!) rot180 = false;
    }
  }

  return { horizontal: horiz, vertical: vert, rotational180: rot180 };
}

/**
 * Verify invariance under horizontal reflection, vertical reflection, and 180° rotation (D₂).
 */
export function isFourFoldSymmetric(grid: MirrorGrid): boolean {
  const flags = getSymmetryFlags(grid);
  return flags.horizontal && flags.vertical && flags.rotational180;
}
