import { describe, expect, it } from 'vitest';
import { generateKolam } from '../core/generate';
import { sampleCubicBezier } from '../core/geometry';
import type { Point } from '../core/types';

function reflectKey(p: Point): string {
  return `${p.x.toFixed(6)},${p.y.toFixed(6)}`;
}

describe('buildPatternGeometry', () => {
  it('produces closed, C0-continuous cubic Bézier loops covering every dot cell', () => {
    for (const name of ['A', 'ADA', 'PRIYA', 'KARNATAKA', 'ರಾಮ', 'ಕನ್ನಡ']) {
      const res = generateKolam(name);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;

      const { geometry, rows, cols } = res.pattern;
      expect(geometry.width).toBe(2 * cols);
      expect(geometry.height).toBe(2 * rows);
      expect(geometry.dots.length).toBe(rows * cols);
      expect(geometry.loops.length).toBe(res.pattern.loopCount);
      expect(geometry.totalLength).toBeGreaterThan(0);

      for (const loop of geometry.loops) {
        const segs = loop.segments;
        expect(segs.length).toBeGreaterThan(0);
        for (let i = 0; i < segs.length; i++) {
          const curr = segs[i]!;
          const next = segs[(i + 1) % segs.length]!;
          expect(curr.length).toBeGreaterThan(0);
          expect(Math.hypot(curr.p1.x - next.p0.x, curr.p1.y - next.p0.y)).toBeLessThan(1e-9);
        }
      }

      // Check curves never touch or clip any dot center.
      for (const loop of geometry.loops) {
        for (const seg of loop.segments) {
          const dot = geometry.dots[seg.dotRow * cols + seg.dotCol]!;
          for (let s = 0; s <= 10; s++) {
            const pt = sampleCubicBezier(seg, s / 10);
            expect(Math.hypot(pt.x - dot.x, pt.y - dot.y)).toBeGreaterThan(0.5);
          }
        }
      }
    }
  });

  it('maintains C1 tangent continuity at every junction and keeps one-line geometry dot-free', () => {
    for (const name of ['ADA', 'KAVYA', 'ರಾಮ', 'ಕನ್ನಡ']) {
      for (const oneLine of [false, true]) {
        const res = generateKolam(name, { symmetric: true, oneLine });
        expect(res.ok).toBe(true);
        if (!res.ok) continue;

        const { geometry, rows, cols } = res.pattern;
        for (const loop of geometry.loops) {
          const segs = loop.segments;
          for (let i = 0; i < segs.length; i++) {
            const curr = segs[i]!;
            const next = segs[(i + 1) % segs.length]!;
            // Incoming tangent at curr.p1: 3 * (p1 - c2)
            const t1x = curr.p1.x - curr.c2.x;
            const t1y = curr.p1.y - curr.c2.y;
            const m1 = Math.hypot(t1x, t1y);
            // Outgoing tangent at next.p0: 3 * (c1 - p0)
            const t2x = next.c1.x - next.p0.x;
            const t2y = next.c1.y - next.p0.y;
            const m2 = Math.hypot(t2x, t2y);
            expect(m1).toBeGreaterThan(0);
            expect(m2).toBeGreaterThan(0);
            const dotProduct = (t1x * t2x + t1y * t2y) / (m1 * m2);
            expect(dotProduct).toBeGreaterThan(0.9999);

            // Clearance from dot centers after one-line flips as well
            const dot = geometry.dots[curr.dotRow * cols + curr.dotCol]!;
            for (let s = 0; s <= 8; s++) {
              const pt = sampleCubicBezier(curr, s / 8);
              expect(Math.hypot(pt.x - dot.x, pt.y - dot.y)).toBeGreaterThan(0.5);
            }
          }
        }

        // Grid bounds
        expect(geometry.width).toBe(2 * cols);
        expect(geometry.height).toBe(2 * rows);
        const flippedCount = geometry.mirrors.filter((m) => m.flippedForOneLine).length;
        expect(flippedCount).toBe(res.pattern.flips.length);
      }
    }
  });

  it('produces exact four-fold (D2) symmetric curve geometry in symmetric mode', () => {
    for (const name of ['ADA', 'KAVYA', 'ಕನ್ನಡ', 'ಬೆಂಗಳೂರು']) {
      const res = generateKolam(name, { symmetric: true, oneLine: false });
      expect(res.ok).toBe(true);
      if (!res.ok) continue;

      const { width, height, loops } = res.pattern.geometry;
      const sampleSet = new Set<string>();
      const points: Point[] = [];

      for (const loop of loops) {
        for (const seg of loop.segments) {
          const mid = sampleCubicBezier(seg, 0.5);
          points.push(seg.p0, mid);
          sampleSet.add(reflectKey(seg.p0));
          sampleSet.add(reflectKey(mid));
        }
      }

      for (const pt of points) {
        expect(sampleSet.has(reflectKey({ x: width - pt.x, y: pt.y }))).toBe(true);
        expect(sampleSet.has(reflectKey({ x: pt.x, y: height - pt.y }))).toBe(true);
        expect(sampleSet.has(reflectKey({ x: width - pt.x, y: height - pt.y }))).toBe(true);
      }
    }
  });
});
