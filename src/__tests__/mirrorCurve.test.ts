import { describe, expect, it } from 'vitest';
import {
  buildMirrorGridFromBits,
  createEmptyGrid,
  getDirectSites,
  getInternalSiteCount,
  getSymmetricOrbitCount,
  getSymmetricOrbits,
  isFourFoldSymmetric,
  setMirror,
} from '../core/grid';
import { gcd } from '../core/math';
import { makeOneLine, traceMirrorLoops } from '../core/mirrorCurve';
import type { Bit } from '../core/types';

describe('gcd', () => {
  it('computes greatest common divisor for positive integers', () => {
    expect(gcd(1, 1)).toBe(1);
    expect(gcd(2, 3)).toBe(1);
    expect(gcd(4, 6)).toBe(2);
    expect(gcd(9, 12)).toBe(3);
    expect(gcd(12, 8)).toBe(4);
    expect(gcd(7, 7)).toBe(7);
  });
});

describe('grid and symmetry orbits', () => {
  it('partitions all internal mirror sites cleanly into D2 orbits across odd/even rectangular sizes', () => {
    for (let rows = 1; rows <= 10; rows++) {
      for (let cols = 1; cols <= 10; cols++) {
        const orbits = getSymmetricOrbits(rows, cols);
        expect(orbits.length).toBe(getSymmetricOrbitCount(rows, cols));

        const seen = new Set<string>();
        for (const orbit of orbits) {
          expect(orbit.positions.length).toBeGreaterThanOrEqual(1);
          expect(orbit.positions.length).toBeLessThanOrEqual(4);
          for (const pos of orbit.positions) {
            const key = `${pos.orientation}:${pos.row}:${pos.col}`;
            expect(seen.has(key), `duplicate site ${key} on ${rows}x${cols}`).toBe(false);
            seen.add(key);
          }
        }
        expect(seen.size).toBe(getInternalSiteCount(rows, cols));
        expect(getDirectSites(rows, cols).length).toBe(getInternalSiteCount(rows, cols));
      }
    }
  });

  it('always produces four-fold symmetric grids in symmetric mode', () => {
    for (const [rows, cols] of [[5, 5], [6, 6], [7, 7], [6, 9], [8, 7]] as const) {
      const count = getSymmetricOrbitCount(rows, cols);
      const bits: Bit[] = Array.from({ length: count }, (_, i) => ((i * 7 + 3) % 2) as Bit);
      const { grid } = buildMirrorGridFromBits(rows, cols, bits, true);
      expect(isFourFoldSymmetric(grid)).toBe(true);
    }
  });
});

describe('traceMirrorLoops', () => {
  it('yields exactly gcd(m, n) loops when there are no internal mirrors', () => {
    for (let m = 1; m <= 12; m++) {
      for (let n = 1; n <= 12; n++) {
        const grid = createEmptyGrid(m, n);
        const trace = traceMirrorLoops(grid);

        expect(trace.loopCount, `empty ${m}x${n} grid`).toBe(gcd(m, n));
        expect(trace.totalSegments).toBe(4 * m * n);

        const segSum = trace.loops.reduce((acc, loop) => acc + loop.segmentCount, 0);
        expect(segSum).toBe(4 * m * n);

        // Every internal site must be visited exactly twice across all loops.
        for (const row of trace.siteLoops.vertical) {
          for (const pair of row) {
            expect(pair[0]).toBeGreaterThanOrEqual(0);
            expect(pair[1]).toBeGreaterThanOrEqual(0);
          }
        }
        for (const row of trace.siteLoops.horizontal) {
          for (const pair of row) {
            expect(pair[0]).toBeGreaterThanOrEqual(0);
            expect(pair[1]).toBeGreaterThanOrEqual(0);
          }
        }
      }
    }
  });

  it('turns every dot into its own isolated loop when all internal mirrors are placed', () => {
    for (const [m, n] of [[2, 2], [3, 4], [5, 5]] as const) {
      const grid = createEmptyGrid(m, n);
      for (let r = 0; r < m; r++) {
        for (let c = 0; c < n - 1; c++) {
          setMirror(grid, { orientation: 'vertical', row: r, col: c }, 1);
        }
      }
      for (let r = 0; r < m - 1; r++) {
        for (let c = 0; c < n; c++) {
          setMirror(grid, { orientation: 'horizontal', row: r, col: c }, 1);
        }
      }
      const trace = traceMirrorLoops(grid);
      expect(trace.loopCount).toBe(m * n);
      for (const loop of trace.loops) {
        expect(loop.segmentCount).toBe(4);
      }
    }
  });

  it('merges distinct loops strictly by 1 on a 2x2 grid when a single mirror is added', () => {
    const grid = createEmptyGrid(2, 2);
    expect(traceMirrorLoops(grid).loopCount).toBe(2);

    setMirror(grid, { orientation: 'vertical', row: 0, col: 0 }, 1);
    const trace = traceMirrorLoops(grid);
    expect(trace.loopCount).toBe(1);
    expect(trace.loops[0]?.segmentCount).toBe(16);
  });
});

describe('makeOneLine', () => {
  it('reduces empty grids with gcd(m, n) > 1 to exactly 1 loop in gcd(m, n) - 1 flips', () => {
    for (const [m, n] of [[2, 2], [3, 3], [4, 6], [6, 6], [6, 9], [8, 8]] as const) {
      const grid = createEmptyGrid(m, n);
      const res = makeOneLine(grid);
      expect(res.initialLoopCount).toBe(gcd(m, n));
      expect(res.finalLoopCount).toBe(1);
      expect(res.flips.length).toBe(gcd(m, n) - 1);
      expect(res.trace.loopCount).toBe(1);
      expect(res.trace.loops[0]?.segmentCount).toBe(4 * m * n);
    }
  });

  it('reduces an all-mirrors grid (m*n isolated loops) into a single continuous line', () => {
    const m = 4;
    const n = 5;
    const grid = createEmptyGrid(m, n);
    for (let r = 0; r < m; r++) {
      for (let c = 0; c < n - 1; c++) {
        setMirror(grid, { orientation: 'vertical', row: r, col: c }, 1);
      }
    }
    for (let r = 0; r < m - 1; r++) {
      for (let c = 0; c < n; c++) {
        setMirror(grid, { orientation: 'horizontal', row: r, col: c }, 1);
      }
    }

    const res = makeOneLine(grid);
    expect(res.initialLoopCount).toBe(m * n);
    expect(res.finalLoopCount).toBe(1);
    expect(res.flips.length).toBe(m * n - 1);
    expect(res.trace.loops[0]?.segmentCount).toBe(4 * m * n);
    // Does not mutate input grid.
    expect(traceMirrorLoops(grid).loopCount).toBe(m * n);
  });
});
