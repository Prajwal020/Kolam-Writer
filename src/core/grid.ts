import type { Bit, MirrorGrid, MirrorPosition, SymmetryFlags, SymmetryMode, SymmetryOrbit } from './types';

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

function posKey(pos: MirrorPosition): string {
  return `${pos.orientation}:${pos.row}:${pos.col}`;
}

function uniquePositions(candidates: readonly MirrorPosition[]): MirrorPosition[] {
  const seen = new Set<string>();
  const result: MirrorPosition[] = [];
  for (const pos of candidates) {
    const key = posKey(pos);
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

function rotate90Square(n: number, pos: MirrorPosition): MirrorPosition {
  if (pos.orientation === 'vertical') {
    return { orientation: 'horizontal', row: pos.col, col: n - 1 - pos.row };
  }
  return { orientation: 'vertical', row: pos.col, col: n - 2 - pos.row };
}

function mirrorHorizontal(cols: number, pos: MirrorPosition): MirrorPosition {
  return pos.orientation === 'vertical'
    ? { orientation: 'vertical', row: pos.row, col: cols - 2 - pos.col }
    : { orientation: 'horizontal', row: pos.row, col: cols - 1 - pos.col };
}

function mirrorVertical(rows: number, pos: MirrorPosition): MirrorPosition {
  return pos.orientation === 'vertical'
    ? { orientation: 'vertical', row: rows - 1 - pos.row, col: pos.col }
    : { orientation: 'horizontal', row: rows - 2 - pos.row, col: pos.col };
}

function sortOrbitsConcentric(
  rows: number,
  cols: number,
  raw: { rep: MirrorPosition; positions: MirrorPosition[] }[],
): SymmetryOrbit[] {
  raw.sort((a, b) => {
    const ra = siteRingDistance(rows, cols, a.rep);
    const rb = siteRingDistance(rows, cols, b.rep);
    if (ra !== rb) return ra - rb;
    if (a.rep.row !== b.rep.row) return a.rep.row - b.rep.row;
    if (a.rep.col !== b.rep.col) return a.rep.col - b.rep.col;
    return a.rep.orientation === 'vertical' ? -1 : 1;
  });
  return raw.map((entry, id) => ({
    id,
    orientation: entry.rep.orientation,
    positions: entry.positions,
  }));
}

/**
 * Partition all internal mirror positions into four-fold (D₂) reflection orbits,
 * ordered concentrically from the outermost ring inward.
 */
export function getSymmetricOrbits(rows: number, cols: number): SymmetryOrbit[] {
  assertGridDimensions(rows, cols);
  const rawOrbits: { rep: MirrorPosition; positions: MirrorPosition[] }[] = [];
  const halfRows = Math.ceil(rows / 2);
  const halfCols = Math.ceil(cols / 2);
  const halfVCols = Math.ceil((cols - 1) / 2);
  const halfHRows = Math.ceil((rows - 1) / 2);

  for (let r = 0; r < halfRows; r++) {
    for (let c = 0; c < halfCols; c++) {
      if (c < halfVCols) {
        const rep: MirrorPosition = { orientation: 'vertical', row: r, col: c };
        const positions = uniquePositions([
          rep,
          mirrorHorizontal(cols, rep),
          mirrorVertical(rows, rep),
          mirrorVertical(rows, mirrorHorizontal(cols, rep)),
        ]);
        rawOrbits.push({ rep, positions });
      }
      if (r < halfHRows) {
        const rep: MirrorPosition = { orientation: 'horizontal', row: r, col: c };
        const positions = uniquePositions([
          rep,
          mirrorHorizontal(cols, rep),
          mirrorVertical(rows, rep),
          mirrorVertical(rows, mirrorHorizontal(cols, rep)),
        ]);
        rawOrbits.push({ rep, positions });
      }
    }
  }

  return sortOrbitsConcentric(rows, cols, rawOrbits);
}

/**
 * Partition all internal mirror positions into four-fold rotational (C₄) orbits on a square grid.
 */
export function getRotationalC4Orbits(n: number): SymmetryOrbit[] {
  assertGridDimensions(n, n);
  const visited = new Set<string>();
  const rawOrbits: { rep: MirrorPosition; positions: MirrorPosition[] }[] = [];

  for (const site of getDirectSites(n, n)) {
    const key = posKey(site);
    if (visited.has(key)) continue;
    const r1 = rotate90Square(n, site);
    const r2 = rotate90Square(n, r1);
    const r3 = rotate90Square(n, r2);
    const positions = uniquePositions([site, r1, r2, r3]);
    for (const p of positions) visited.add(posKey(p));
    rawOrbits.push({ rep: site, positions });
  }

  return sortOrbitsConcentric(n, n, rawOrbits);
}

/**
 * Partition all internal mirror positions into eight-fold dihedral (D₄) mandala orbits on a square grid.
 */
export function getDihedralD4Orbits(n: number): SymmetryOrbit[] {
  assertGridDimensions(n, n);
  const visited = new Set<string>();
  const rawOrbits: { rep: MirrorPosition; positions: MirrorPosition[] }[] = [];

  for (const site of getDirectSites(n, n)) {
    const key = posKey(site);
    if (visited.has(key)) continue;
    const r0 = site;
    const r1 = rotate90Square(n, r0);
    const r2 = rotate90Square(n, r1);
    const r3 = rotate90Square(n, r2);
    const m0 = mirrorHorizontal(n, r0);
    const m1 = rotate90Square(n, m0);
    const m2 = rotate90Square(n, m1);
    const m3 = rotate90Square(n, m2);
    const positions = uniquePositions([r0, r1, r2, r3, m0, m1, m2, m3]);
    for (const p of positions) visited.add(posKey(p));
    rawOrbits.push({ rep: site, positions });
  }

  return sortOrbitsConcentric(n, n, rawOrbits);
}

/**
 * Deterministic concentric outer-to-inner listing of every individual internal mirror position.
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

export function getOrbitsForMode(rows: number, cols: number, mode: SymmetryMode): SymmetryOrbit[] {
  if (mode === 'd2') return getSymmetricOrbits(rows, cols);
  if (mode === 'c4') {
    if (rows !== cols) throw new RangeError('C₄ symmetry requires a square grid.');
    return getRotationalC4Orbits(rows);
  }
  if (mode === 'd4') {
    if (rows !== cols) throw new RangeError('D₄ symmetry requires a square grid.');
    return getDihedralD4Orbits(rows);
  }
  return getDirectSites(rows, cols).map((pos, id) => ({
    id,
    orientation: pos.orientation,
    positions: [pos],
  }));
}

export function getModeCapacity(n: number, mode: SymmetryMode): number {
  if (mode === 'none') return getInternalSiteCount(n, n);
  if (mode === 'd2') return getSymmetricOrbitCount(n, n);
  if (mode === 'c4') return (n * (n - 1)) / 2;
  return getDihedralD4Orbits(n).length;
}

/**
 * Pick the smallest square dot grid (n × n, n >= 3) large enough to hold bitCount bits.
 */
export function chooseGridSize(
  bitCount: number,
  symmetryOrMode: boolean | SymmetryMode,
): { rows: number; cols: number } {
  const mode: SymmetryMode =
    typeof symmetryOrMode === 'boolean' ? (symmetryOrMode ? 'd2' : 'none') : symmetryOrMode;
  if (!Number.isInteger(bitCount) || bitCount < 0) {
    throw new RangeError(`bitCount must be a non-negative integer, received ${bitCount}.`);
  }
  let n = 3;
  while (true) {
    if (getModeCapacity(n, mode) >= bitCount) {
      return { rows: n, cols: n };
    }
    n++;
  }
}

/**
 * Map payload bits to the outermost orbits/sites (0, 1, ...) and pin header bits reversed
 * from the innermost tail slot inward (headerBits[0] at capacity-1, headerBits[1] at capacity-2, ...).
 * That keeps variable-length prefix-free tags (00, 01, 10, 1100, 1101, 1110, 1111) anchored at the
 * exact same slots across all scripts and lengths, guaranteeing zero collisions.
 */
export function buildMirrorGridWithHeaderTail(
  rows: number,
  cols: number,
  payloadBits: readonly Bit[],
  headerBits: readonly Bit[],
  symmetryOrMode: boolean | SymmetryMode,
): { grid: MirrorGrid; orbits: SymmetryOrbit[]; capacity: number } {
  const mode: SymmetryMode =
    typeof symmetryOrMode === 'boolean' ? (symmetryOrMode ? 'd2' : 'none') : symmetryOrMode;
  const grid = createEmptyGrid(rows, cols);
  const orbits = getOrbitsForMode(rows, cols, mode);
  const capacity = orbits.length;
  const totalBits = payloadBits.length + headerBits.length;

  if (totalBits > capacity) {
    throw new RangeError(
      `Grid ${rows}×${cols} (${mode}) has only ${capacity} slots, cannot fit ${totalBits} bits.`,
    );
  }

  for (let i = 0; i < payloadBits.length; i++) {
    if (payloadBits[i] === 1) {
      for (const pos of orbits[i]!.positions) {
        setMirror(grid, pos, 1);
      }
    }
  }

  for (let i = 0; i < headerBits.length; i++) {
    if (headerBits[i] === 1) {
      for (const pos of orbits[capacity - 1 - i]!.positions) {
        setMirror(grid, pos, 1);
      }
    }
  }

  return { grid, orbits: mode === 'none' ? [] : orbits, capacity };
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
 * Check horizontal reflection, vertical reflection, 180° rotation, 90° rotation (C₄),
 * and full 8-fold dihedral (D₄) invariance.
 */
export function getSymmetryFlags(grid: MirrorGrid): SymmetryFlags {
  const { rows, cols, vertical, horizontal } = grid;
  let horiz = true;
  let vert = true;
  let rot180 = true;
  let rot90 = rows === cols;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const v = vertical[r]![c]!;
      if (horiz && v !== vertical[r]![cols - 2 - c]!) horiz = false;
      if (vert && v !== vertical[rows - 1 - r]![c]!) vert = false;
      if (rot180 && v !== vertical[rows - 1 - r]![cols - 2 - c]!) rot180 = false;
      if (rot90) {
        const target = rotate90Square(rows, { orientation: 'vertical', row: r, col: c });
        if (v !== getMirror(grid, target)) rot90 = false;
      }
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const h = horizontal[r]![c]!;
      if (horiz && h !== horizontal[r]![cols - 1 - c]!) horiz = false;
      if (vert && h !== horizontal[rows - 2 - r]![c]!) vert = false;
      if (rot180 && h !== horizontal[rows - 2 - r]![cols - 1 - c]!) rot180 = false;
      if (rot90) {
        const target = rotate90Square(rows, { orientation: 'horizontal', row: r, col: c });
        if (h !== getMirror(grid, target)) rot90 = false;
      }
    }
  }

  return {
    horizontal: horiz,
    vertical: vert,
    rotational180: rot180,
    rotational90: rot90,
    eightFold: rot90 && horiz && vert,
  };
}

/**
 * Verify invariance under four-fold reflectional symmetry (D₂).
 */
export function isFourFoldSymmetric(grid: MirrorGrid): boolean {
  const flags = getSymmetryFlags(grid);
  return flags.horizontal && flags.vertical && flags.rotational180;
}
