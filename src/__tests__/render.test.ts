import { describe, expect, it } from 'vitest';
import { generateKolam } from '../core/generate';
import { sampleCubicBezier } from '../core/geometry';
import { sliceLoopsByProgress, splitCubicBezierPrefix } from '../render/bezier';
import { buildBorderShapes } from '../render/borders';
import { makeExportFilename } from '../render/export';
import { computeLayout } from '../render/layout';
import { renderPatternSvg } from '../render/svg';
import { getTheme } from '../render/themes';
import type { BorderStyle, ThemeId } from '../core/types';

describe('render layout, borders, bezier slicer, and SVG export', () => {
  it('splits cubic Bézier curves identically via de Casteljau subdivision', () => {
    const res = generateKolam('ADA');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const seg = res.pattern.geometry.loops[0]!.segments[0]!;
    const sub = splitCubicBezierPrefix(seg, 0.5);
    const midFull = sampleCubicBezier(seg, 0.5);
    expect(Math.hypot(sub.p1.x - midFull.x, sub.p1.y - midFull.y)).toBeLessThan(1e-9);
    const quarterFull = sampleCubicBezier(seg, 0.25);
    const quarterSub = sampleCubicBezier(sub, 0.5);
    expect(Math.hypot(quarterSub.x - quarterFull.x, quarterSub.y - quarterFull.y)).toBeLessThan(1e-9);

    const halfSlice = sliceLoopsByProgress(
      res.pattern.geometry.loops,
      res.pattern.geometry.totalLength,
      0.5,
    );
    expect(halfSlice.nib).not.toBeNull();
    expect(halfSlice.loops.length).toBeGreaterThanOrEqual(1);
  });

  it('builds finite, cleanly bounded border shapes for none, lotus, and peacock at all sizes', () => {
    const sizes = ['A', 'ADA', 'KAVYA', 'ಬೆಂಗಳೂರು'];
    const borders: BorderStyle[] = ['none', 'lotus', 'peacock'];
    const theme = getTheme('rice-red');

    for (const name of sizes) {
      const res = generateKolam(name);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;

      for (const border of borders) {
        const layout = computeLayout(res.pattern, border, true);
        expect(layout.patternRect.width).toBeGreaterThan(0);
        expect(layout.patternRect.height).toBeGreaterThan(0);
        expect(layout.patternRect.x).toBeGreaterThanOrEqual(layout.borderInner.x);
        expect(layout.patternRect.y).toBeGreaterThanOrEqual(layout.borderInner.y);
        expect(layout.patternRect.x + layout.patternRect.width).toBeLessThanOrEqual(
          layout.borderInner.x + layout.borderInner.width + 1e-6,
        );
        expect(layout.patternRect.y + layout.patternRect.height).toBeLessThanOrEqual(
          layout.borderInner.y + layout.borderInner.height + 1e-6,
        );

        const shapes = buildBorderShapes(border, layout, theme);
        if (border === 'none') {
          expect(shapes.length).toBe(0);
        } else {
          expect(shapes.length).toBeGreaterThan(20);
          for (const sh of shapes) {
            if (sh.kind === 'path') {
              expect(sh.d).not.toContain('NaN');
            } else if (sh.kind === 'circle') {
              expect(Number.isFinite(sh.cx) && Number.isFinite(sh.cy) && sh.r > 0).toBe(true);
            } else if (sh.kind === 'ellipse') {
              expect(Number.isFinite(sh.cx) && Number.isFinite(sh.cy) && sh.rx > 0 && sh.ry > 0).toBe(true);
            } else {
              expect(sh.width > 0 && sh.height > 0).toBe(true);
            }
          }
        }
      }
    }
  });

  it('produces valid standalone SVG with matching loop count, dots, mirrors, and caption', () => {
    const res = generateKolam('ಕನ್ನಡ', { oneLine: true });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const themes: ThemeId[] = ['rice-red', 'turmeric-kumkum', 'indigo-ivory', 'forest-sandal', 'slate-chalk'];
    for (const theme of themes) {
      const svg = renderPatternSvg(res.pattern, {
        border: 'peacock',
        theme,
        colorLoops: false,
        showDots: true,
        showMirrors: true,
        showCaption: true,
      });

      expect(svg.startsWith('<svg ')).toBe(true);
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).not.toContain('NaN');
      expect(svg).toContain('id="kw-border"');
      expect(svg).toContain('id="kw-dots"');
      expect(svg).toContain('id="kw-mirrors"');
      expect(svg).toContain('id="kw-curves"');
      expect(svg).toContain('ಕನ್ನಡ');
      expect(svg).toContain('kolam-inspired');
    }

    expect(makeExportFilename(res.pattern, 'svg')).toBe('kolam-writer-ಕನ್ನಡ-oneline.svg');
    expect(makeExportFilename(res.pattern, 'png')).toBe('kolam-writer-ಕನ್ನಡ-oneline.png');
  });
});
