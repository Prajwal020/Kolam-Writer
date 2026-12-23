import { clamp } from './math';
import type {
  CubicBezierSegment,
  LoopGeometry,
  LoopWaypoint,
  MirrorGrid,
  MirrorPosition,
  MirrorSegment,
  PatternGeometry,
  Point,
  TraceResult,
} from './types';

const INV_SQRT2 = Math.SQRT1_2;
/** Standard cubic Bézier handle factor for an exact quarter-circle arc: (4/3)*(sqrt(2) - 1). */
const QUARTER_CIRCLE_KAPPA = 0.5522847498307936;
const DEFAULT_MIRROR_GAP = 0.22;
const DEFAULT_BEZIER_SAMPLES = 24;

export interface GeometryOptions {
  /** Clearance offset pulling reflected turns away from mirror walls (in unit grid coords; dot spacing = 2). */
  readonly mirrorGap?: number;
  /** Sites that were toggled by one-line unification (annotated for optional educational display). */
  readonly flippedSites?: readonly MirrorPosition[];
  /** Polyline subdivision count used to estimate arc length per cubic Bézier segment. */
  readonly bezierSamples?: number;
}

interface Anchor {
  readonly point: Point;
  readonly tangent: Point;
  readonly reflected: boolean;
}

function waypointToAnchor(wp: LoopWaypoint, gap: number): Anchor {
  if (wp.kind === 'crossing') {
    return {
      point: { x: wp.x, y: wp.y },
      tangent: { x: wp.dxIn * INV_SQRT2, y: wp.dyIn * INV_SQRT2 },
      reflected: false,
    };
  }

  if (wp.kind === 'boundary-vertical' || wp.kind === 'mirror-vertical') {
    return {
      point: { x: wp.x - wp.dxIn * gap, y: wp.y },
      tangent: { x: 0, y: wp.dyIn },
      reflected: true,
    };
  }

  // boundary-horizontal or mirror-horizontal
  return {
    point: { x: wp.x, y: wp.y - wp.dyIn * gap },
    tangent: { x: wp.dxIn, y: 0 },
    reflected: true,
  };
}

/**
 * Evaluate a cubic Bézier curve at parameter t ∈ [0, 1].
 * Shared helper for both arc-length computation and Canvas stroke animation.
 */
export function sampleCubicBezier(seg: CubicBezierSegment, t: number): Point {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  const b0 = uu * u;
  const b1 = 3 * uu * t;
  const b2 = 3 * u * tt;
  const b3 = tt * t;
  return {
    x: b0 * seg.p0.x + b1 * seg.c1.x + b2 * seg.c2.x + b3 * seg.p1.x,
    y: b0 * seg.p0.y + b1 * seg.c1.y + b2 * seg.c2.y + b3 * seg.p1.y,
  };
}

function estimateBezierLength(
  p0: Point,
  c1: Point,
  c2: Point,
  p1: Point,
  samples: number,
): number {
  const seg: CubicBezierSegment = { p0, c1, c2, p1, length: 0, dotRow: 0, dotCol: 0 };
  let length = 0;
  let prev = p0;
  for (let i = 1; i <= samples; i++) {
    const curr = sampleCubicBezier(seg, i / samples);
    length += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    prev = curr;
  }
  return length;
}

function buildMirrorSegments(
  grid: MirrorGrid,
  flippedSites: readonly MirrorPosition[],
): MirrorSegment[] {
  const flippedSet = new Set(flippedSites.map((p) => `${p.orientation}:${p.row}:${p.col}`));
  const mirrors: MirrorSegment[] = [];
  const halfLen = 0.58;

  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols - 1; c++) {
      const x = 2 * c + 2;
      const y = 2 * r + 1;
      mirrors.push({
        orientation: 'vertical',
        row: r,
        col: c,
        x1: x,
        y1: y - halfLen,
        x2: x,
        y2: y + halfLen,
        active: grid.vertical[r]![c] === 1,
        flippedForOneLine: flippedSet.has(`vertical:${r}:${c}`),
      });
    }
  }

  for (let r = 0; r < grid.rows - 1; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const x = 2 * c + 1;
      const y = 2 * r + 2;
      mirrors.push({
        orientation: 'horizontal',
        row: r,
        col: c,
        x1: x - halfLen,
        y1: y,
        x2: x + halfLen,
        y2: y,
        active: grid.horizontal[r]![c] === 1,
        flippedForOneLine: flippedSet.has(`horizontal:${r}:${c}`),
      });
    }
  }

  return mirrors;
}

/**
 * Convert traced mirror-curve loops into exact cubic Bézier geometry in unit grid space
 * [0, 2*cols] × [0, 2*rows]. Both Canvas rendering and SVG export consume this output directly.
 */
export function buildPatternGeometry(
  grid: MirrorGrid,
  trace: TraceResult,
  options: GeometryOptions = {},
): PatternGeometry {
  const gap = clamp(options.mirrorGap ?? DEFAULT_MIRROR_GAP, 0, 0.45);
  const samples = Math.max(8, Math.round(options.bezierSamples ?? DEFAULT_BEZIER_SAMPLES));
  const arcHandle = QUARTER_CIRCLE_KAPPA * (1 - gap);

  const dots: Point[] = [];
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      dots.push({ x: 2 * c + 1, y: 2 * r + 1 });
    }
  }

  const loops: LoopGeometry[] = [];
  let totalLength = 0;

  for (const loop of trace.loops) {
    const wps = loop.waypoints;
    const count = wps.length;
    const segments: CubicBezierSegment[] = [];
    let loopLength = 0;

    for (let i = 0; i < count; i++) {
      const wp0 = wps[i]!;
      const wp1 = wps[(i + 1) % count]!;
      const a0 = waypointToAnchor(wp0, gap);
      const a1 = waypointToAnchor(wp1, gap);
      const dist = Math.hypot(a1.point.x - a0.point.x, a1.point.y - a0.point.y);

      let h0: number;
      let h1: number;
      if (!a0.reflected && !a1.reflected) {
        // Pure diagonal crossing-to-crossing: exact straight line.
        h0 = dist / 3;
        h1 = dist / 3;
      } else if (a0.reflected && a1.reflected) {
        // Pure reflection-to-reflection: smooth quarter-circle arc around the dot.
        h0 = arcHandle;
        h1 = arcHandle;
      } else {
        // Mixed crossing <-> reflection: C¹ blend preserving clearance around the dot.
        h0 = a0.reflected ? arcHandle : dist * 0.36;
        h1 = a1.reflected ? arcHandle : dist * 0.36;
      }

      const c1: Point = {
        x: a0.point.x + a0.tangent.x * h0,
        y: a0.point.y + a0.tangent.y * h0,
      };
      const c2: Point = {
        x: a1.point.x - a1.tangent.x * h1,
        y: a1.point.y - a1.tangent.y * h1,
      };
      const length = estimateBezierLength(a0.point, c1, c2, a1.point, samples);

      // The dot cell traversed from wp0 to wp1 using departure direction (dxOut, dyOut).
      const dotCol = Math.min(wp0.x, wp1.x) >> 1;
      const dotRow = Math.min(wp0.y, wp1.y) >> 1;

      segments.push({ p0: a0.point, c1, c2, p1: a1.point, length, dotRow, dotCol });
      loopLength += length;
    }

    loops.push({ id: loop.id, segments, totalLength: loopLength });
    totalLength += loopLength;
  }

  return {
    width: 2 * grid.cols,
    height: 2 * grid.rows,
    rows: grid.rows,
    cols: grid.cols,
    dots,
    loops,
    totalLength,
    mirrors: buildMirrorSegments(grid, options.flippedSites ?? []),
  };
}
