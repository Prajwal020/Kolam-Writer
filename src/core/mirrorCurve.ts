import { buildPatternGeometry } from './geometry';
import { cloneGrid, getMirror, getSymmetryFlags, setMirror } from './grid';
import type {
  Bit,
  CurveLoop,
  LoopWaypoint,
  MirrorFlip,
  MirrorGrid,
  MirrorPosition,
  OneLineStepSnapshot,
  StepDir,
  TraceResult,
  WaypointKind,
} from './types';

interface BounceOutcome {
  readonly dxOut: StepDir;
  readonly dyOut: StepDir;
  readonly kind: WaypointKind;
  readonly reflected: boolean;
  readonly site?: MirrorPosition;
}

/**
 * Map a diagonal segment from (x, y) to (x + dx, y + dy) onto a unique ID in [0, 4*rows*cols).
 * Each dot cell (r, c) has 4 undirected diagonal segments:
 *   0 = Top–Right, 1 = Right–Bottom, 2 = Bottom–Left, 3 = Left–Top.
 */
function segmentId(cols: number, x: number, y: number, dx: StepDir, dy: StepDir): number {
  const nx = x + dx;
  const ny = y + dy;
  const c = Math.min(x, nx) >> 1;
  const r = Math.min(y, ny) >> 1;
  const mx = x + nx; // 2 * avgX = 4c + 1 (left) or 4c + 3 (right)
  const my = y + ny; // 2 * avgY = 4r + 1 (top)  or 4r + 3 (bottom)
  const isRight = mx - 4 * c === 3;
  const isBottom = my - 4 * r === 3;
  const corner = isBottom ? (isRight ? 1 : 2) : isRight ? 0 : 3;
  return (r * cols + c) * 4 + corner;
}

function bounceAt(
  grid: MirrorGrid,
  x: number,
  y: number,
  dxIn: StepDir,
  dyIn: StepDir,
): BounceOutcome {
  const maxX = 2 * grid.cols;
  const maxY = 2 * grid.rows;

  // Outer edges always reflect the diagonal line inward.
  if (x === 0 || x === maxX) {
    return {
      dxOut: (-dxIn) as StepDir,
      dyOut: dyIn,
      kind: 'boundary-vertical',
      reflected: true,
    };
  }
  if (y === 0 || y === maxY) {
    return {
      dxOut: dxIn,
      dyOut: (-dyIn) as StepDir,
      kind: 'boundary-horizontal',
      reflected: true,
    };
  }

  // Internal edge midpoint: even x means vertical wall between dot (r, c) and dot (r, c+1).
  if (x % 2 === 0) {
    const row = (y - 1) >> 1;
    const col = (x >> 1) - 1;
    const site: MirrorPosition = { orientation: 'vertical', row, col };
    if (grid.vertical[row]![col] === 1) {
      return {
        dxOut: (-dxIn) as StepDir,
        dyOut: dyIn,
        kind: 'mirror-vertical',
        reflected: true,
        site,
      };
    }
    return {
      dxOut: dxIn,
      dyOut: dyIn,
      kind: 'crossing',
      reflected: false,
      site,
    };
  }

  // Otherwise even y: horizontal wall between dot (r, c) and dot (r+1, c).
  const row = (y >> 1) - 1;
  const col = (x - 1) >> 1;
  const site: MirrorPosition = { orientation: 'horizontal', row, col };
  if (grid.horizontal[row]![col] === 1) {
    return {
      dxOut: dxIn,
      dyOut: (-dyIn) as StepDir,
      kind: 'mirror-horizontal',
      reflected: true,
      site,
    };
  }
  return {
    dxOut: dxIn,
    dyOut: dyIn,
    kind: 'crossing',
    reflected: false,
    site,
  };
}

/**
 * Starting midpoint and direction for each corner index of dot (r, c).
 * Corner 0 starts at Top edge heading down-right so Loop 0 begins cleanly at the top-left dot.
 */
function startForCorner(
  r: number,
  c: number,
  corner: number,
): { x: number; y: number; dx: StepDir; dy: StepDir } {
  const cx = 2 * c + 1;
  const cy = 2 * r + 1;
  switch (corner) {
    case 0:
      return { x: cx, y: cy - 1, dx: 1, dy: 1 }; // T -> R
    case 1:
      return { x: cx + 1, y: cy, dx: -1, dy: 1 }; // R -> B
    case 2:
      return { x: cx, y: cy + 1, dx: -1, dy: -1 }; // B -> L
    default:
      return { x: cx - 1, y: cy, dx: 1, dy: -1 }; // L -> T
  }
}

/**
 * Trace every closed diagonal mirror-curve loop on the grid.
 * Partitions all 4 * rows * cols diagonal segments into disjoint simple cycles.
 * With no internal mirrors, loopCount === gcd(rows, cols).
 */
export function traceMirrorLoops(grid: MirrorGrid): TraceResult {
  const { rows, cols } = grid;
  const totalSegments = 4 * rows * cols;
  const visited = new Uint8Array(totalSegments);

  const verticalLoops: [number, number][][] = Array.from({ length: rows }, () =>
    Array.from({ length: Math.max(0, cols - 1) }, () => [-1, -1] as [number, number]),
  );
  const horizontalLoops: [number, number][][] = Array.from({ length: Math.max(0, rows - 1) }, () =>
    Array.from({ length: cols }, () => [-1, -1] as [number, number]),
  );

  const recordSiteLoop = (site: MirrorPosition, loopId: number): void => {
    const slot =
      site.orientation === 'vertical'
        ? verticalLoops[site.row]![site.col]!
        : horizontalLoops[site.row]![site.col]!;
    if (slot[0] === -1) {
      slot[0] = loopId;
    } else if (slot[1] === -1) {
      slot[1] = loopId;
    } else {
      throw new Error(
        `Internal site ${site.orientation}(${site.row}, ${site.col}) was visited more than twice.`,
      );
    }
  };

  const loops: CurveLoop[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (let corner = 0; corner < 4; corner++) {
        const startId = (r * cols + c) * 4 + corner;
        if (visited[startId] === 1) {
          continue;
        }

        const loopId = loops.length;
        const start = startForCorner(r, c, corner);
        const startX = start.x;
        const startY = start.y;
        let x = start.x;
        let y = start.y;
        let dx = start.dx;
        let dy = start.dy;
        const waypoints: LoopWaypoint[] = [];
        let segCount = 0;

        while (true) {
          const id = segmentId(cols, x, y, dx, dy);
          if (segCount > 0 && x === startX && y === startY && id === startId) {
            break;
          }
          if (visited[id] === 1) {
            throw new Error(`Cycle tracer revisited segment ${id} before closing loop ${loopId}.`);
          }
          visited[id] = 1;
          segCount++;

          const nx = x + dx;
          const ny = y + dy;
          const outcome = bounceAt(grid, nx, ny, dx, dy);
          if (outcome.site) {
            recordSiteLoop(outcome.site, loopId);
          }

          waypoints.push({
            x: nx,
            y: ny,
            dxIn: dx,
            dyIn: dy,
            dxOut: outcome.dxOut,
            dyOut: outcome.dyOut,
            kind: outcome.kind,
            reflected: outcome.reflected,
            ...(outcome.site ? { site: outcome.site } : {}),
          });

          x = nx;
          y = ny;
          dx = outcome.dxOut;
          dy = outcome.dyOut;

          if (segCount > totalSegments) {
            throw new Error('Cycle tracer exceeded total segment count.');
          }
        }

        // Waypoints end at (startX, startY), so every segment connects waypoints[i] -> waypoints[(i + 1) % len].
        loops.push({
          id: loopId,
          segmentCount: segCount,
          waypoints,
        });
      }
    }
  }

  return {
    rows,
    cols,
    loops,
    loopCount: loops.length,
    totalSegments,
    siteLoops: {
      vertical: verticalLoops,
      horizontal: horizontalLoops,
    },
  };
}

function siteCoord(pos: MirrorPosition): { x: number; y: number } {
  return {
    x: pos.orientation === 'vertical' ? 2 * pos.col + 2 : 2 * pos.col + 1,
    y: pos.orientation === 'vertical' ? 2 * pos.row + 1 : 2 * pos.row + 2,
  };
}

function siteDistanceSqToCenter(rows: number, cols: number, pos: MirrorPosition): number {
  const { x, y } = siteCoord(pos);
  const dx = x - cols;
  const dy = y - rows;
  return dx * dx + dy * dy;
}

function isOnCenterAxis(rows: number, cols: number, pos: MirrorPosition): boolean {
  const { x, y } = siteCoord(pos);
  return x === cols || y === rows;
}

function posKey(pos: MirrorPosition): string {
  return `${pos.orientation}:${pos.row}:${pos.col}`;
}

function mirrorH(cols: number, pos: MirrorPosition): MirrorPosition {
  return pos.orientation === 'vertical'
    ? { orientation: 'vertical', row: pos.row, col: cols - 2 - pos.col }
    : { orientation: 'horizontal', row: pos.row, col: cols - 1 - pos.col };
}

function mirrorV(rows: number, pos: MirrorPosition): MirrorPosition {
  return pos.orientation === 'vertical'
    ? { orientation: 'vertical', row: rows - 1 - pos.row, col: pos.col }
    : { orientation: 'horizontal', row: rows - 2 - pos.row, col: pos.col };
}

function uniquePositions(list: readonly MirrorPosition[]): MirrorPosition[] {
  const seen = new Set<string>();
  const out: MirrorPosition[] = [];
  for (const p of list) {
    const k = posKey(p);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(p);
    }
  }
  return out;
}

function siteLoopsAt(trace: TraceResult, pos: MirrorPosition): [number, number] {
  return pos.orientation === 'vertical'
    ? trace.siteLoops.vertical[pos.row]![pos.col]!
    : trace.siteLoops.horizontal[pos.row]![pos.col]!;
}

/**
 * Returns true when flipping every site in `group` merges loop components strictly
 * (an acyclic forest of bridge edges between distinct loop IDs).
 */
function isAcyclicBridgeGroup(trace: TraceResult, group: readonly MirrorPosition[]): boolean {
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    let curr = x;
    while (parent.has(curr) && parent.get(curr) !== curr) {
      curr = parent.get(curr)!;
    }
    return curr;
  };
  for (const pos of group) {
    const [a, b] = siteLoopsAt(trace, pos);
    if (a === b) return false;
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return false;
    parent.set(ra, rb);
  }
  return true;
}

interface MergeMove {
  readonly sites: MirrorPosition[];
  readonly stepSymmetry: 'four-fold' | 'two-fold' | 'single';
}

function compareSites(rows: number, cols: number, a: MirrorPosition, b: MirrorPosition): number {
  const da = siteDistanceSqToCenter(rows, cols, a);
  const db = siteDistanceSqToCenter(rows, cols, b);
  if (da !== db) return da - db;
  const aa = isOnCenterAxis(rows, cols, a) ? 0 : 1;
  const ab = isOnCenterAxis(rows, cols, b) ? 0 : 1;
  if (aa !== ab) return aa - ab;
  if (a.orientation !== b.orientation) return a.orientation === 'vertical' ? -1 : 1;
  if (a.row !== b.row) return a.row - b.row;
  return a.col - b.col;
}

function findBestMergeMove(grid: MirrorGrid, trace: TraceResult): MergeMove | null {
  const { rows, cols } = trace;
  const sym = getSymmetryFlags(grid);
  const isFourFold = sym.horizontal && sym.vertical && sym.rotational180;

  const bridges: MirrorPosition[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const pos: MirrorPosition = { orientation: 'vertical', row: r, col: c };
      const pair = siteLoopsAt(trace, pos);
      if (pair[0] !== pair[1]) bridges.push(pos);
    }
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols; c++) {
      const pos: MirrorPosition = { orientation: 'horizontal', row: r, col: c };
      const pair = siteLoopsAt(trace, pos);
      if (pair[0] !== pair[1]) bridges.push(pos);
    }
  }
  if (bridges.length === 0) return null;

  bridges.sort((a, b) => compareSites(rows, cols, a, b));

  // Priority 1: preserve full four-fold (D₂) symmetry using an acyclic orbit flip.
  if (isFourFold) {
    const tried = new Set<string>();
    for (const pos of bridges) {
      const orbit = uniquePositions([
        pos,
        mirrorH(cols, pos),
        mirrorV(rows, pos),
        mirrorV(rows, mirrorH(cols, pos)),
      ]);
      const key = orbit.map(posKey).sort().join('|');
      if (tried.has(key)) continue;
      tried.add(key);
      if (orbit.length <= trace.loopCount - 1 && isAcyclicBridgeGroup(trace, orbit)) {
        return { sites: orbit, stepSymmetry: 'four-fold' };
      }
    }
  }

  // Priority 2: preserve an active reflection axis by flipping a single bridge on that axis.
  for (const pos of bridges) {
    const { x, y } = siteCoord(pos);
    if ((sym.horizontal && x === cols) || (sym.vertical && y === rows)) {
      return { sites: [pos], stepSymmetry: 'two-fold' };
    }
  }

  // Priority 3: preserve an active two-fold symmetry (H, V, or 180°) with an acyclic pair flip.
  if (sym.horizontal || sym.vertical || sym.rotational180) {
    for (const pos of bridges) {
      const candidates: MirrorPosition[][] = [];
      if (sym.horizontal) candidates.push(uniquePositions([pos, mirrorH(cols, pos)]));
      if (sym.vertical) candidates.push(uniquePositions([pos, mirrorV(rows, pos)]));
      if (sym.rotational180) {
        candidates.push(uniquePositions([pos, mirrorV(rows, mirrorH(cols, pos))]));
      }
      for (const group of candidates) {
        if (group.length === 2 && isAcyclicBridgeGroup(trace, group)) {
          return { sites: group, stepSymmetry: 'two-fold' };
        }
      }
    }
  }

  // Priority 4: guaranteed fallback single bridge closest to center (axis ties first).
  return { sites: [bridges[0]!], stepSymmetry: 'single' };
}

/**
 * Unify all loops into a single continuous line while preserving four-fold and two-fold
 * symmetry whenever an acyclic mirrored bridge group exists, falling back cleanly to
 * the closest center-axis-preferring single bridge. Always terminates at loopCount === 1.
 */
export function makeOneLine(baseGrid: MirrorGrid): {
  grid: MirrorGrid;
  initialLoopCount: number;
  finalLoopCount: number;
  flips: MirrorFlip[];
  trace: TraceResult;
} {
  const grid = cloneGrid(baseGrid);
  let trace = traceMirrorLoops(grid);
  const initialLoopCount = trace.loopCount;
  const flips: MirrorFlip[] = [];
  let stepIndex = 0;

  while (trace.loopCount > 1) {
    const move = findBestMergeMove(grid, trace);
    if (!move) {
      throw new Error(
        `Unable to find a bridge site between ${trace.loopCount} remaining loops.`,
      );
    }

    const loopsBefore = trace.loopCount;
    const saved = move.sites.map((pos) => ({ pos, from: getMirror(grid, pos) }));
    for (const entry of saved) {
      setMirror(grid, entry.pos, (entry.from === 1 ? 0 : 1) as Bit);
    }
    let nextTrace = traceMirrorLoops(grid);

    if (nextTrace.loopCount !== loopsBefore - saved.length) {
      // Defensive fallback if an exotic paired flip ever interacted unexpectedly.
      for (const entry of saved) {
        setMirror(grid, entry.pos, entry.from);
      }
      const single = move.sites[0]!;
      const from = getMirror(grid, single);
      const to: Bit = from === 1 ? 0 : 1;
      setMirror(grid, single, to);
      nextTrace = traceMirrorLoops(grid);
      if (nextTrace.loopCount !== loopsBefore - 1) {
        throw new Error(
          `Expected single flip at ${posKey(single)} to drop loops from ${loopsBefore} to ${loopsBefore - 1}, got ${nextTrace.loopCount}.`,
        );
      }
      flips.push({
        orientation: single.orientation,
        row: single.row,
        col: single.col,
        from,
        to,
        loopsBefore,
        loopsAfter: nextTrace.loopCount,
        stepIndex,
        stepSymmetry: 'single',
      });
    } else {
      for (const entry of saved) {
        flips.push({
          orientation: entry.pos.orientation,
          row: entry.pos.row,
          col: entry.pos.col,
          from: entry.from,
          to: (entry.from === 1 ? 0 : 1) as Bit,
          loopsBefore,
          loopsAfter: nextTrace.loopCount,
          stepIndex,
          stepSymmetry: move.stepSymmetry,
        });
      }
    }

    trace = nextTrace;
    stepIndex++;
  }

  return {
    grid,
    initialLoopCount,
    finalLoopCount: trace.loopCount,
    flips,
    trace,
  };
}

/**
 * Rebuild step-by-step snapshots of the one-line merge process (starting at step 0 = base grid)
 * so the UI can animate loops merging into a single continuous line.
 */
export function buildOneLineTimeline(
  baseGrid: MirrorGrid,
  flips: readonly MirrorFlip[],
  mirrorGap?: number,
): OneLineStepSnapshot[] {
  const working = cloneGrid(baseGrid);
  const baseTrace = traceMirrorLoops(working);
  const snapshots: OneLineStepSnapshot[] = [
    {
      stepIndex: 0,
      loopCount: baseTrace.loopCount,
      flippedSites: [],
      stepSymmetry: 'base',
      grid: cloneGrid(working),
      trace: baseTrace,
      geometry: buildPatternGeometry(working, baseTrace, {
        ...(mirrorGap !== undefined ? { mirrorGap } : {}),
      }),
    },
  ];

  if (flips.length === 0) return snapshots;

  const grouped = new Map<number, MirrorFlip[]>();
  for (const flip of flips) {
    const bucket = grouped.get(flip.stepIndex) ?? [];
    bucket.push(flip);
    grouped.set(flip.stepIndex, bucket);
  }

  const orderedSteps = Array.from(grouped.keys()).sort((a, b) => a - b);
  for (const sIdx of orderedSteps) {
    const stepFlips = grouped.get(sIdx)!;
    const positions: MirrorPosition[] = [];
    for (const flip of stepFlips) {
      setMirror(working, flip, flip.to);
      positions.push({ orientation: flip.orientation, row: flip.row, col: flip.col });
    }
    const trace = traceMirrorLoops(working);
    snapshots.push({
      stepIndex: sIdx + 1,
      loopCount: trace.loopCount,
      flippedSites: positions,
      stepSymmetry: stepFlips[0]!.stepSymmetry,
      grid: cloneGrid(working),
      trace,
      geometry: buildPatternGeometry(working, trace, {
        ...(mirrorGap !== undefined ? { mirrorGap } : {}),
        flippedSites: positions,
      }),
    });
  }

  return snapshots;
}
