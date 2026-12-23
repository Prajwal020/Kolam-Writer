import { clamp } from '../core/math';
import type { CubicBezierSegment, LoopGeometry, Point } from '../core/types';

function lerpPoint(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Exact de Casteljau subdivision returning the prefix sub-curve [0, t] of a cubic Bézier.
 * Keeps stroke animation razor-smooth at any zoom or speed with zero polygonal faceting.
 */
export function splitCubicBezierPrefix(seg: CubicBezierSegment, t: number): CubicBezierSegment {
  const s = clamp(t, 0, 1);
  const p01 = lerpPoint(seg.p0, seg.c1, s);
  const p12 = lerpPoint(seg.c1, seg.c2, s);
  const p23 = lerpPoint(seg.c2, seg.p1, s);
  const p012 = lerpPoint(p01, p12, s);
  const p123 = lerpPoint(p12, p23, s);
  const p0123 = lerpPoint(p012, p123, s);
  return {
    p0: seg.p0,
    c1: p01,
    c2: p012,
    p1: p0123,
    length: seg.length * s,
    dotRow: seg.dotRow,
    dotCol: seg.dotCol,
  };
}

export interface SlicedLoopDraw {
  readonly loopId: number;
  readonly segments: readonly CubicBezierSegment[];
  readonly closed: boolean;
}

export interface SliceResult {
  readonly loops: readonly SlicedLoopDraw[];
  readonly nib: Point | null;
  readonly activeLoopId: number | null;
}

/**
 * Slice all loops up to normalized arc-length progress ∈ [0, 1], giving true
 * constant-speed drawing order across segments and loops.
 */
export function sliceLoopsByProgress(
  loops: readonly LoopGeometry[],
  totalLength: number,
  progress: number,
): SliceResult {
  const p = clamp(progress, 0, 1);
  if (p <= 0 || loops.length === 0 || totalLength <= 0) {
    return { loops: [], nib: null, activeLoopId: null };
  }

  if (p >= 1) {
    return {
      loops: loops.map((loop) => ({
        loopId: loop.id,
        segments: loop.segments,
        closed: true,
      })),
      nib: null,
      activeLoopId: null,
    };
  }

  let remaining = p * totalLength;
  const drawn: SlicedLoopDraw[] = [];
  let nib: Point | null = null;
  let activeLoopId: number | null = null;

  for (const loop of loops) {
    if (remaining <= 0) break;
    if (remaining >= loop.totalLength) {
      drawn.push({ loopId: loop.id, segments: loop.segments, closed: true });
      remaining -= loop.totalLength;
      continue;
    }

    const partial: CubicBezierSegment[] = [];
    for (const seg of loop.segments) {
      if (remaining <= 0) break;
      if (remaining >= seg.length) {
        partial.push(seg);
        remaining -= seg.length;
        nib = seg.p1;
      } else {
        const sub = splitCubicBezierPrefix(seg, seg.length > 0 ? remaining / seg.length : 1);
        partial.push(sub);
        nib = sub.p1;
        remaining = 0;
        break;
      }
    }
    drawn.push({ loopId: loop.id, segments: partial, closed: false });
    activeLoopId = loop.id;
    break;
  }

  return { loops: drawn, nib, activeLoopId };
}

/**
 * Format a loop of cubic Bézier segments into an SVG path `d` attribute string.
 * Shared geometry helper guaranteeing SVG matches Canvas segment-for-segment.
 */
export function loopSegmentsToSvgPath(
  segments: readonly CubicBezierSegment[],
  scale: number,
  offsetX: number,
  offsetY: number,
  closed: boolean,
): string {
  if (segments.length === 0) return '';
  const tx = (x: number) => (offsetX + x * scale).toFixed(2);
  const ty = (y: number) => (offsetY + y * scale).toFixed(2);

  const first = segments[0]!;
  let d = `M ${tx(first.p0.x)} ${ty(first.p0.y)}`;
  for (const seg of segments) {
    d += ` C ${tx(seg.c1.x)} ${ty(seg.c1.y)} ${tx(seg.c2.x)} ${ty(seg.c2.y)} ${tx(seg.p1.x)} ${ty(seg.p1.y)}`;
  }
  if (closed) {
    d += ' Z';
  }
  return d;
}
