import type { BorderStyle } from '../core/types';
import type { LayoutPlan, RenderRect } from './layout';
import type { ThemePalette } from './themes';

export type BorderShape =
  | {
      readonly kind: 'path';
      readonly d: string;
      readonly stroke?: string;
      readonly strokeWidth?: number;
      readonly fill?: string;
      readonly opacity?: number;
    }
  | {
      readonly kind: 'circle';
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
      readonly stroke?: string;
      readonly strokeWidth?: number;
      readonly fill?: string;
      readonly opacity?: number;
    }
  | {
      readonly kind: 'ellipse';
      readonly cx: number;
      readonly cy: number;
      readonly rx: number;
      readonly ry: number;
      readonly rotateDeg?: number;
      readonly stroke?: string;
      readonly strokeWidth?: number;
      readonly fill?: string;
      readonly opacity?: number;
    }
  | {
      readonly kind: 'rect';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly rx?: number;
      readonly stroke?: string;
      readonly strokeWidth?: number;
      readonly fill?: string;
      readonly opacity?: number;
    };

function fmt(n: number): string {
  return n.toFixed(2);
}

/**
 * Generate a single lotus petal path pointing along angleRad (0 = right, -pi/2 = up).
 */
function petalPath(
  cx: number,
  cy: number,
  angleRad: number,
  length: number,
  halfWidth: number,
): string {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const px = -sin;
  const py = cos;

  const tipX = cx + cos * length;
  const tipY = cy + sin * length;
  const c1X = cx + cos * (length * 0.34) + px * halfWidth;
  const c1Y = cy + sin * (length * 0.34) + py * halfWidth;
  const c2X = cx + cos * (length * 0.72) + px * (halfWidth * 0.72);
  const c2Y = cy + sin * (length * 0.72) + py * (halfWidth * 0.72);
  const c3X = cx + cos * (length * 0.72) - px * (halfWidth * 0.72);
  const c3Y = cy + sin * (length * 0.72) - py * (halfWidth * 0.72);
  const c4X = cx + cos * (length * 0.34) - px * halfWidth;
  const c4Y = cy + sin * (length * 0.34) - py * halfWidth;

  return (
    `M ${fmt(cx)} ${fmt(cy)} ` +
    `C ${fmt(c1X)} ${fmt(c1Y)} ${fmt(c2X)} ${fmt(c2Y)} ${fmt(tipX)} ${fmt(tipY)} ` +
    `C ${fmt(c3X)} ${fmt(c3Y)} ${fmt(c4X)} ${fmt(c4Y)} ${fmt(cx)} ${fmt(cy)} Z`
  );
}

function buildLotusCorner(
  shapes: BorderShape[],
  cx: number,
  cy: number,
  baseAngle: number,
  size: number,
  theme: ThemePalette,
): void {
  // Five fanned outer petals radiating outward around the corner
  for (let i = -2; i <= 2; i++) {
    const angle = baseAngle + i * 0.36;
    const scale = i === 0 ? 1.0 : Math.abs(i) === 1 ? 0.88 : 0.72;
    shapes.push({
      kind: 'path',
      d: petalPath(cx, cy, angle, size * scale, size * 0.25 * scale),
      stroke: theme.borderPrimary,
      strokeWidth: 2,
      fill: theme.borderFill,
    });
  }
  // Inner secondary petals
  for (let i = -1; i <= 1; i++) {
    const angle = baseAngle + i * 0.34;
    shapes.push({
      kind: 'path',
      d: petalPath(cx, cy, angle, size * 0.56, size * 0.16),
      stroke: theme.borderSecondary,
      strokeWidth: 1.8,
      fill: theme.floorBgInner,
    });
  }
  // Rosette hub
  shapes.push({
    kind: 'circle',
    cx,
    cy,
    r: size * 0.22,
    stroke: theme.borderPrimary,
    strokeWidth: 2,
    fill: theme.floorBg,
  });
  shapes.push({
    kind: 'circle',
    cx,
    cy,
    r: size * 0.1,
    fill: theme.borderAccent,
  });
}

function buildLotusBorder(outer: RenderRect, inner: RenderRect, theme: ThemePalette): BorderShape[] {
  const shapes: BorderShape[] = [];
  const band = inner.x - outer.x;

  // Double framing rules
  shapes.push({
    kind: 'rect',
    x: outer.x,
    y: outer.y,
    width: outer.width,
    height: outer.height,
    rx: 12,
    stroke: theme.borderSecondary,
    strokeWidth: 2,
    opacity: 0.75,
  });
  shapes.push({
    kind: 'rect',
    x: inner.x,
    y: inner.y,
    width: inner.width,
    height: inner.height,
    rx: 8,
    stroke: theme.borderPrimary,
    strokeWidth: 2.2,
  });

  // Edge lotus petals spaced evenly along each side between the corner medallions
  const cornerClear = band * 0.88;
  const hSpan = inner.width - cornerClear * 1.1;
  const vSpan = inner.height - cornerClear * 1.1;
  const idealStep = Math.max(46, band * 0.68);
  const hCount = Math.max(4, Math.round(hSpan / idealStep));
  const vCount = Math.max(4, Math.round(vSpan / idealStep));
  const hStep = hSpan / hCount;
  const vStep = vSpan / vCount;
  const pLen = band * 0.72;
  const pHalf = Math.min(band * 0.24, Math.min(hStep, vStep) * 0.38);

  const hStart = inner.x + (inner.width - hSpan) / 2;
  for (let i = 0; i < hCount; i++) {
    const px = hStart + (i + 0.5) * hStep;
    // Top edge (pointing up)
    shapes.push({
      kind: 'path',
      d: petalPath(px, inner.y - 4, -Math.PI / 2, pLen, pHalf),
      stroke: theme.borderPrimary,
      strokeWidth: 1.9,
      fill: theme.borderFill,
    });
    shapes.push({
      kind: 'circle',
      cx: px,
      cy: inner.y - pLen * 0.42,
      r: 3.1,
      fill: theme.borderAccent,
    });
    // Bottom edge (pointing down)
    shapes.push({
      kind: 'path',
      d: petalPath(px, inner.y + inner.height + 4, Math.PI / 2, pLen, pHalf),
      stroke: theme.borderPrimary,
      strokeWidth: 1.9,
      fill: theme.borderFill,
    });
    shapes.push({
      kind: 'circle',
      cx: px,
      cy: inner.y + inner.height + pLen * 0.42,
      r: 3.1,
      fill: theme.borderAccent,
    });
    // Tiny interstitial buds
    if (i < hCount - 1) {
      const bx = hStart + (i + 1) * hStep;
      shapes.push({
        kind: 'path',
        d: petalPath(bx, inner.y - 3, -Math.PI / 2, pLen * 0.55, pHalf * 0.48),
        stroke: theme.borderSecondary,
        strokeWidth: 1.5,
      });
      shapes.push({
        kind: 'path',
        d: petalPath(bx, inner.y + inner.height + 3, Math.PI / 2, pLen * 0.55, pHalf * 0.48),
        stroke: theme.borderSecondary,
        strokeWidth: 1.5,
      });
    }
  }

  const vStart = inner.y + (inner.height - vSpan) / 2;
  for (let i = 0; i < vCount; i++) {
    const py = vStart + (i + 0.5) * vStep;
    // Left edge (pointing left)
    shapes.push({
      kind: 'path',
      d: petalPath(inner.x - 4, py, Math.PI, pLen, pHalf),
      stroke: theme.borderPrimary,
      strokeWidth: 1.9,
      fill: theme.borderFill,
    });
    shapes.push({
      kind: 'circle',
      cx: inner.x - pLen * 0.42,
      cy: py,
      r: 3.1,
      fill: theme.borderAccent,
    });
    // Right edge (pointing right)
    shapes.push({
      kind: 'path',
      d: petalPath(inner.x + inner.width + 4, py, 0, pLen, pHalf),
      stroke: theme.borderPrimary,
      strokeWidth: 1.9,
      fill: theme.borderFill,
    });
    shapes.push({
      kind: 'circle',
      cx: inner.x + inner.width + pLen * 0.42,
      cy: py,
      r: 3.1,
      fill: theme.borderAccent,
    });
    if (i < vCount - 1) {
      const by = vStart + (i + 1) * vStep;
      shapes.push({
        kind: 'path',
        d: petalPath(inner.x - 3, by, Math.PI, pLen * 0.55, pHalf * 0.48),
        stroke: theme.borderSecondary,
        strokeWidth: 1.5,
      });
      shapes.push({
        kind: 'path',
        d: petalPath(inner.x + inner.width + 3, by, 0, pLen * 0.55, pHalf * 0.48),
        stroke: theme.borderSecondary,
        strokeWidth: 1.5,
      });
    }
  }

  // Four corner lotus medallions centered cleanly on inner corners
  const cornerSize = band * 0.82;
  buildLotusCorner(shapes, inner.x - 4, inner.y - 4, (-3 * Math.PI) / 4, cornerSize, theme);
  buildLotusCorner(shapes, inner.x + inner.width + 4, inner.y - 4, -Math.PI / 4, cornerSize, theme);
  buildLotusCorner(shapes, inner.x + inner.width + 4, inner.y + inner.height + 4, Math.PI / 4, cornerSize, theme);
  buildLotusCorner(shapes, inner.x - 4, inner.y + inner.height + 4, (3 * Math.PI) / 4, cornerSize, theme);

  return shapes;
}

/**
 * Draw a stylized peacock-feather eye medallion radiating from (cx, cy) along angleRad.
 */
function buildPeacockFeather(
  shapes: BorderShape[],
  cx: number,
  cy: number,
  angleRad: number,
  length: number,
  theme: ThemePalette,
): void {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const px = -sin;
  const py = cos;

  // Delicate stem
  const eyeX = cx + cos * (length * 0.56);
  const eyeY = cy + sin * (length * 0.56);
  shapes.push({
    kind: 'path',
    d: `M ${fmt(cx)} ${fmt(cy)} L ${fmt(eyeX)} ${fmt(eyeY)}`,
    stroke: theme.borderSecondary,
    strokeWidth: 2,
  });

  // Outer feather barbs (graceful fan of 7 thin curved strokes around the eye)
  for (let i = -3; i <= 3; i++) {
    const spread = i * 0.24;
    const tipA = angleRad + spread;
    const tipLen = length * (1 - Math.abs(i) * 0.08);
    const tx = cx + Math.cos(tipA) * tipLen;
    const ty = cy + Math.sin(tipA) * tipLen;
    const mx = cx + Math.cos(tipA * 0.65 + angleRad * 0.35) * (tipLen * 0.58) + px * i * 2;
    const my = cy + Math.sin(tipA * 0.65 + angleRad * 0.35) * (tipLen * 0.58) + py * i * 2;
    shapes.push({
      kind: 'path',
      d: `M ${fmt(eyeX)} ${fmt(eyeY)} Q ${fmt(mx)} ${fmt(my)} ${fmt(tx)} ${fmt(ty)}`,
      stroke: theme.borderSecondary,
      strokeWidth: 1.3,
      opacity: 0.72,
    });
  }

  // Outer teardrop plume outline
  shapes.push({
    kind: 'path',
    d: petalPath(
      cx + cos * (length * 0.14),
      cy + sin * (length * 0.14),
      angleRad,
      length * 0.78,
      length * 0.29,
    ),
    stroke: theme.borderPrimary,
    strokeWidth: 2.1,
    fill: theme.borderFill,
  });

  const deg = (angleRad * 180) / Math.PI;
  // Concentric peacock eye rings (outer gold/secondary, mid accent, inner dark pupil with highlight dot)
  shapes.push({
    kind: 'ellipse',
    cx: eyeX,
    cy: eyeY,
    rx: length * 0.17,
    ry: length * 0.125,
    rotateDeg: deg,
    stroke: theme.borderSecondary,
    strokeWidth: 1.8,
    fill: theme.floorBg,
  });
  shapes.push({
    kind: 'ellipse',
    cx: eyeX + cos * (length * 0.02),
    cy: eyeY + sin * (length * 0.02),
    rx: length * 0.1,
    ry: length * 0.075,
    rotateDeg: deg,
    fill: theme.borderAccent,
  });
  shapes.push({
    kind: 'circle',
    cx: eyeX + cos * (length * 0.03),
    cy: eyeY + sin * (length * 0.03),
    r: length * 0.044,
    fill: theme.borderPrimary,
  });
}

function buildPeacockBorder(outer: RenderRect, inner: RenderRect, theme: ThemePalette): BorderShape[] {
  const shapes: BorderShape[] = [];
  const band = inner.x - outer.x;

  // Outer and inner crisp borders
  shapes.push({
    kind: 'rect',
    x: outer.x,
    y: outer.y,
    width: outer.width,
    height: outer.height,
    rx: 18,
    stroke: theme.borderSecondary,
    strokeWidth: 2,
    opacity: 0.78,
  });
  shapes.push({
    kind: 'rect',
    x: outer.x + 8,
    y: outer.y + 8,
    width: outer.width - 16,
    height: outer.height - 16,
    rx: 14,
    stroke: theme.borderPrimary,
    strokeWidth: 1.2,
    opacity: 0.45,
  });
  shapes.push({
    kind: 'rect',
    x: inner.x,
    y: inner.y,
    width: inner.width,
    height: inner.height,
    rx: 10,
    stroke: theme.borderPrimary,
    strokeWidth: 2.3,
  });

  // Scalloped feather-vine arches with tiny eye droplets along all 4 sides
  const cornerClear = band * 0.92;
  const hSpan = inner.width - cornerClear * 1.15;
  const vSpan = inner.height - cornerClear * 1.15;
  const idealStep = Math.max(58, band * 0.76);
  const hCount = Math.max(4, Math.round(hSpan / idealStep));
  const vCount = Math.max(4, Math.round(vSpan / idealStep));
  const hStep = hSpan / hCount;
  const vStep = vSpan / vCount;
  const crestH = band * 0.62;

  const hStart = inner.x + (inner.width - hSpan) / 2;
  for (let i = 0; i < hCount; i++) {
    const x0 = hStart + i * hStep;
    const xm = x0 + hStep / 2;
    const x1 = x0 + hStep;

    // Top arch & small feather eye
    shapes.push({
      kind: 'path',
      d: `M ${fmt(x0)} ${fmt(inner.y - 4)} Q ${fmt(xm)} ${fmt(inner.y - 4 - crestH * 1.35)} ${fmt(x1)} ${fmt(inner.y - 4)}`,
      stroke: theme.borderPrimary,
      strokeWidth: 2,
      fill: theme.borderFill,
    });
    shapes.push({
      kind: 'path',
      d: petalPath(xm, inner.y - 6, -Math.PI / 2, crestH * 0.92, Math.min(hStep * 0.2, band * 0.19)),
      stroke: theme.borderSecondary,
      strokeWidth: 1.6,
    });
    shapes.push({
      kind: 'circle',
      cx: xm,
      cy: inner.y - 6 - crestH * 0.48,
      r: 4.4,
      stroke: theme.borderPrimary,
      strokeWidth: 1.4,
      fill: theme.borderAccent,
    });

    // Bottom arch & feather eye
    shapes.push({
      kind: 'path',
      d: `M ${fmt(x0)} ${fmt(inner.y + inner.height + 4)} Q ${fmt(xm)} ${fmt(inner.y + inner.height + 4 + crestH * 1.35)} ${fmt(x1)} ${fmt(inner.y + inner.height + 4)}`,
      stroke: theme.borderPrimary,
      strokeWidth: 2,
      fill: theme.borderFill,
    });
    shapes.push({
      kind: 'path',
      d: petalPath(xm, inner.y + inner.height + 6, Math.PI / 2, crestH * 0.92, Math.min(hStep * 0.2, band * 0.19)),
      stroke: theme.borderSecondary,
      strokeWidth: 1.6,
    });
    shapes.push({
      kind: 'circle',
      cx: xm,
      cy: inner.y + inner.height + 6 + crestH * 0.48,
      r: 4.4,
      stroke: theme.borderPrimary,
      strokeWidth: 1.4,
      fill: theme.borderAccent,
    });

    // Small pearl dot between arches
    if (i > 0) {
      shapes.push({
        kind: 'circle',
        cx: x0,
        cy: inner.y - crestH * 0.25,
        r: 2.8,
        fill: theme.borderPrimary,
      });
      shapes.push({
        kind: 'circle',
        cx: x0,
        cy: inner.y + inner.height + crestH * 0.25,
        r: 2.8,
        fill: theme.borderPrimary,
      });
    }
  }

  const vStart = inner.y + (inner.height - vSpan) / 2;
  for (let i = 0; i < vCount; i++) {
    const y0 = vStart + i * vStep;
    const ym = y0 + vStep / 2;
    const y1 = y0 + vStep;

    // Left arch & feather eye
    shapes.push({
      kind: 'path',
      d: `M ${fmt(inner.x - 4)} ${fmt(y0)} Q ${fmt(inner.x - 4 - crestH * 1.35)} ${fmt(ym)} ${fmt(inner.x - 4)} ${fmt(y1)}`,
      stroke: theme.borderPrimary,
      strokeWidth: 2,
      fill: theme.borderFill,
    });
    shapes.push({
      kind: 'path',
      d: petalPath(inner.x - 6, ym, Math.PI, crestH * 0.92, Math.min(vStep * 0.2, band * 0.19)),
      stroke: theme.borderSecondary,
      strokeWidth: 1.6,
    });
    shapes.push({
      kind: 'circle',
      cx: inner.x - 6 - crestH * 0.48,
      cy: ym,
      r: 4.4,
      stroke: theme.borderPrimary,
      strokeWidth: 1.4,
      fill: theme.borderAccent,
    });

    // Right arch & feather eye
    shapes.push({
      kind: 'path',
      d: `M ${fmt(inner.x + inner.width + 4)} ${fmt(y0)} Q ${fmt(inner.x + inner.width + 4 + crestH * 1.35)} ${fmt(ym)} ${fmt(inner.x + inner.width + 4)} ${fmt(y1)}`,
      stroke: theme.borderPrimary,
      strokeWidth: 2,
      fill: theme.borderFill,
    });
    shapes.push({
      kind: 'path',
      d: petalPath(inner.x + inner.width + 6, ym, 0, crestH * 0.92, Math.min(vStep * 0.2, band * 0.19)),
      stroke: theme.borderSecondary,
      strokeWidth: 1.6,
    });
    shapes.push({
      kind: 'circle',
      cx: inner.x + inner.width + 6 + crestH * 0.48,
      cy: ym,
      r: 4.4,
      stroke: theme.borderPrimary,
      strokeWidth: 1.4,
      fill: theme.borderAccent,
    });

    if (i > 0) {
      shapes.push({
        kind: 'circle',
        cx: inner.x - crestH * 0.25,
        cy: y0,
        r: 2.8,
        fill: theme.borderPrimary,
      });
      shapes.push({
        kind: 'circle',
        cx: inner.x + inner.width + crestH * 0.25,
        cy: y0,
        r: 2.8,
        fill: theme.borderPrimary,
      });
    }
  }

  // Four ornate peacock-feather corner plumes radiating from the inner frame corners
  const plumeLen = band * 1.04;
  buildPeacockFeather(shapes, inner.x - 2, inner.y - 2, (-3 * Math.PI) / 4, plumeLen, theme);
  buildPeacockFeather(shapes, inner.x + inner.width + 2, inner.y - 2, -Math.PI / 4, plumeLen, theme);
  buildPeacockFeather(shapes, inner.x + inner.width + 2, inner.y + inner.height + 2, Math.PI / 4, plumeLen, theme);
  buildPeacockFeather(shapes, inner.x - 2, inner.y + inner.height + 2, (3 * Math.PI) / 4, plumeLen, theme);

  // Subtle decorative side-crest curves flanking each corner plume
  const corners: [number, number, number][] = [
    [inner.x - 2, inner.y - 2, (-3 * Math.PI) / 4],
    [inner.x + inner.width + 2, inner.y - 2, -Math.PI / 4],
    [inner.x + inner.width + 2, inner.y + inner.height + 2, Math.PI / 4],
    [inner.x - 2, inner.y + inner.height + 2, (3 * Math.PI) / 4],
  ];
  for (const [cx, cy, a] of corners) {
    shapes.push({
      kind: 'path',
      d: petalPath(cx, cy, a - 0.56, plumeLen * 0.56, plumeLen * 0.12),
      stroke: theme.borderPrimary,
      strokeWidth: 1.6,
      fill: theme.borderFill,
    });
    shapes.push({
      kind: 'path',
      d: petalPath(cx, cy, a + 0.56, plumeLen * 0.56, plumeLen * 0.12),
      stroke: theme.borderPrimary,
      strokeWidth: 1.6,
      fill: theme.borderFill,
    });
    shapes.push({
      kind: 'circle',
      cx,
      cy,
      r: 7,
      fill: theme.borderAccent,
      stroke: theme.borderPrimary,
      strokeWidth: 2,
    });
  }

  return shapes;
}

/**
 * Pure vector generator for kolam borders (none, lotus, or peacock).
 * Shared identically by Canvas rendering and SVG export.
 */
export function buildBorderShapes(
  style: BorderStyle,
  layout: LayoutPlan,
  theme: ThemePalette,
): BorderShape[] {
  if (style === 'none') {
    return [];
  }
  if (style === 'lotus') {
    return buildLotusBorder(layout.borderOuter, layout.borderInner, theme);
  }
  return buildPeacockBorder(layout.borderOuter, layout.borderInner, theme);
}
