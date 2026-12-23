import { sampleCubicBezier } from '../core/geometry';
import type { LoopGeometry, PatternGeometry } from '../core/types';

export interface LoopHit {
  readonly loopId: number;
  readonly segmentCount: number;
  readonly distance: number;
}

/**
 * Find the closed loop closest to a point in unit grid coordinates [0, width] × [0, height].
 * Used for hover-to-highlight and click-to-inspect interactions on the Canvas.
 */
export function findClosestLoop(
  geometry: PatternGeometry,
  gridX: number,
  gridY: number,
  maxDistance = 0.55,
  samplesPerSegment = 8,
): LoopHit | null {
  let best: LoopHit | null = null;
  let bestDist = maxDistance;

  const checkLoop = (loop: LoopGeometry): void => {
    let minD = Infinity;
    for (const seg of loop.segments) {
      for (let i = 0; i <= samplesPerSegment; i++) {
        const pt = sampleCubicBezier(seg, i / samplesPerSegment);
        const d = Math.hypot(pt.x - gridX, pt.y - gridY);
        if (d < minD) minD = d;
      }
    }
    if (minD < bestDist) {
      bestDist = minD;
      best = {
        loopId: loop.id,
        segmentCount: loop.segments.length,
        distance: minD,
      };
    }
  };

  for (const loop of geometry.loops) {
    checkLoop(loop);
  }

  return best;
}
