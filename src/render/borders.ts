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

/**
 * Generate a curving paisley / maanga motif oriented along angleRad with tip curving to one side.
 */
function mangoPath(
  cx: number,
  cy: number,
  angleRad: number,
  length: number,
  width: number,
  flip = 1,
): string {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const px = -sin * flip;
  const py = cos * flip;
  const tx = (u: number, v: number) => cx + cos * (u * length) + px * (v * width);
  const ty = (u: number, v: number) => cy + sin * (u * length) + py * (v * width);

  return (
    `M ${fmt(tx(0, 0))} ${fmt(ty(0, 0))} ` +
    `C ${fmt(tx(0.12, 0.78))} ${fmt(ty(0.12, 0.78))} ${fmt(tx(0.68, 0.85))} ${fmt(ty(0.68, 0.85))} ${fmt(tx(0.95, 0.25))} ${fmt(ty(0.95, 0.25))} ` +
    `C ${fmt(tx(1.06, -0.02))} ${fmt(ty(1.06, -0.02))} ${fmt(tx(0.84, -0.35))} ${fmt(ty(0.84, -0.35))} ${fmt(tx(0.76, -0.18))} ${fmt(ty(0.76, -0.18))} ` +
    `C ${fmt(tx(0.62, 0.08))} ${fmt(ty(0.62, 0.08))} ${fmt(tx(0.45, -0.58))} ${fmt(ty(0.45, -0.58))} ${fmt(tx(0.12, -0.45))} ${fmt(ty(0.12, -0.45))} ` +
    `C ${fmt(tx(-0.04, -0.36))} ${fmt(ty(-0.04, -0.36))} ${fmt(tx(-0.04, -0.12))} ${fmt(ty(-0.04, -0.12))} ${fmt(tx(0, 0))} ${fmt(ty(0, 0))} Z`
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

  const cornerClear = band * 0.92;
  const hSpan = Math.max(80, inner.width - cornerClear * 1.1);
  const vSpan = Math.max(80, inner.height - cornerClear * 1.1);
  const idealStep = Math.max(44, band * 0.68);
  const hCount = Math.max(4, Math.round(hSpan / idealStep));
  const vCount = Math.max(4, Math.round(vSpan / idealStep));
  const hStep = hSpan / hCount;
  const vStep = vSpan / vCount;
  const pLen = band * 0.72;
  const pHalf = Math.min(band * 0.24, Math.min(hStep, vStep) * 0.38);

  const hStart = inner.x + (inner.width - hSpan) / 2;
  for (let i = 0; i < hCount; i++) {
    const px = hStart + (i + 0.5) * hStep;
    shapes.push({ kind: 'path', d: petalPath(px, inner.y - 4, -Math.PI / 2, pLen, pHalf), stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: px, cy: inner.y - pLen * 0.42, r: 3.1, fill: theme.borderAccent });
    shapes.push({ kind: 'path', d: petalPath(px, inner.y + inner.height + 4, Math.PI / 2, pLen, pHalf), stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: px, cy: inner.y + inner.height + pLen * 0.42, r: 3.1, fill: theme.borderAccent });
    if (i < hCount - 1) {
      const bx = hStart + (i + 1) * hStep;
      shapes.push({ kind: 'path', d: petalPath(bx, inner.y - 3, -Math.PI / 2, pLen * 0.55, pHalf * 0.48), stroke: theme.borderSecondary, strokeWidth: 1.5 });
      shapes.push({ kind: 'path', d: petalPath(bx, inner.y + inner.height + 3, Math.PI / 2, pLen * 0.55, pHalf * 0.48), stroke: theme.borderSecondary, strokeWidth: 1.5 });
    }
  }

  const vStart = inner.y + (inner.height - vSpan) / 2;
  for (let i = 0; i < vCount; i++) {
    const py = vStart + (i + 0.5) * vStep;
    shapes.push({ kind: 'path', d: petalPath(inner.x - 4, py, Math.PI, pLen, pHalf), stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: inner.x - pLen * 0.42, cy: py, r: 3.1, fill: theme.borderAccent });
    shapes.push({ kind: 'path', d: petalPath(inner.x + inner.width + 4, py, 0, pLen, pHalf), stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: inner.x + inner.width + pLen * 0.42, cy: py, r: 3.1, fill: theme.borderAccent });
    if (i < vCount - 1) {
      const by = vStart + (i + 1) * vStep;
      shapes.push({ kind: 'path', d: petalPath(inner.x - 3, by, Math.PI, pLen * 0.55, pHalf * 0.48), stroke: theme.borderSecondary, strokeWidth: 1.5 });
      shapes.push({ kind: 'path', d: petalPath(inner.x + inner.width + 3, by, 0, pLen * 0.55, pHalf * 0.48), stroke: theme.borderSecondary, strokeWidth: 1.5 });
    }
  }

  const cornerSize = band * 0.82;
  buildLotusCorner(shapes, inner.x - 4, inner.y - 4, (-3 * Math.PI) / 4, cornerSize, theme);
  buildLotusCorner(shapes, inner.x + inner.width + 4, inner.y - 4, -Math.PI / 4, cornerSize, theme);
  buildLotusCorner(shapes, inner.x + inner.width + 4, inner.y + inner.height + 4, Math.PI / 4, cornerSize, theme);
  buildLotusCorner(shapes, inner.x - 4, inner.y + inner.height + 4, (3 * Math.PI) / 4, cornerSize, theme);

  return shapes;
}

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
  const eyeX = cx + cos * (length * 0.56);
  const eyeY = cy + sin * (length * 0.56);

  shapes.push({
    kind: 'path',
    d: `M ${fmt(cx)} ${fmt(cy)} L ${fmt(eyeX)} ${fmt(eyeY)}`,
    stroke: theme.borderSecondary,
    strokeWidth: 2,
  });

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

  shapes.push({
    kind: 'path',
    d: petalPath(cx + cos * (length * 0.14), cy + sin * (length * 0.14), angleRad, length * 0.78, length * 0.29),
    stroke: theme.borderPrimary,
    strokeWidth: 2.1,
    fill: theme.borderFill,
  });

  const deg = (angleRad * 180) / Math.PI;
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

  shapes.push({ kind: 'rect', x: outer.x, y: outer.y, width: outer.width, height: outer.height, rx: 18, stroke: theme.borderSecondary, strokeWidth: 2, opacity: 0.78 });
  shapes.push({ kind: 'rect', x: outer.x + 8, y: outer.y + 8, width: outer.width - 16, height: outer.height - 16, rx: 14, stroke: theme.borderPrimary, strokeWidth: 1.2, opacity: 0.45 });
  shapes.push({ kind: 'rect', x: inner.x, y: inner.y, width: inner.width, height: inner.height, rx: 10, stroke: theme.borderPrimary, strokeWidth: 2.3 });

  const cornerClear = band * 0.94;
  const hSpan = Math.max(80, inner.width - cornerClear * 1.15);
  const vSpan = Math.max(80, inner.height - cornerClear * 1.15);
  const idealStep = Math.max(54, band * 0.76);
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

    shapes.push({ kind: 'path', d: `M ${fmt(x0)} ${fmt(inner.y - 4)} Q ${fmt(xm)} ${fmt(inner.y - 4 - crestH * 1.35)} ${fmt(x1)} ${fmt(inner.y - 4)}`, stroke: theme.borderPrimary, strokeWidth: 2, fill: theme.borderFill });
    shapes.push({ kind: 'path', d: petalPath(xm, inner.y - 6, -Math.PI / 2, crestH * 0.92, Math.min(hStep * 0.2, band * 0.19)), stroke: theme.borderSecondary, strokeWidth: 1.6 });
    shapes.push({ kind: 'circle', cx: xm, cy: inner.y - 6 - crestH * 0.48, r: 4.2, stroke: theme.borderPrimary, strokeWidth: 1.4, fill: theme.borderAccent });

    shapes.push({ kind: 'path', d: `M ${fmt(x0)} ${fmt(inner.y + inner.height + 4)} Q ${fmt(xm)} ${fmt(inner.y + inner.height + 4 + crestH * 1.35)} ${fmt(x1)} ${fmt(inner.y + inner.height + 4)}`, stroke: theme.borderPrimary, strokeWidth: 2, fill: theme.borderFill });
    shapes.push({ kind: 'path', d: petalPath(xm, inner.y + inner.height + 6, Math.PI / 2, crestH * 0.92, Math.min(hStep * 0.2, band * 0.19)), stroke: theme.borderSecondary, strokeWidth: 1.6 });
    shapes.push({ kind: 'circle', cx: xm, cy: inner.y + inner.height + 6 + crestH * 0.48, r: 4.2, stroke: theme.borderPrimary, strokeWidth: 1.4, fill: theme.borderAccent });

    if (i > 0) {
      shapes.push({ kind: 'circle', cx: x0, cy: inner.y - crestH * 0.25, r: 2.6, fill: theme.borderPrimary });
      shapes.push({ kind: 'circle', cx: x0, cy: inner.y + inner.height + crestH * 0.25, r: 2.6, fill: theme.borderPrimary });
    }
  }

  const vStart = inner.y + (inner.height - vSpan) / 2;
  for (let i = 0; i < vCount; i++) {
    const y0 = vStart + i * vStep;
    const ym = y0 + vStep / 2;
    const y1 = y0 + vStep;

    shapes.push({ kind: 'path', d: `M ${fmt(inner.x - 4)} ${fmt(y0)} Q ${fmt(inner.x - 4 - crestH * 1.35)} ${fmt(ym)} ${fmt(inner.x - 4)} ${fmt(y1)}`, stroke: theme.borderPrimary, strokeWidth: 2, fill: theme.borderFill });
    shapes.push({ kind: 'path', d: petalPath(inner.x - 6, ym, Math.PI, crestH * 0.92, Math.min(vStep * 0.2, band * 0.19)), stroke: theme.borderSecondary, strokeWidth: 1.6 });
    shapes.push({ kind: 'circle', cx: inner.x - 6 - crestH * 0.48, cy: ym, r: 4.2, stroke: theme.borderPrimary, strokeWidth: 1.4, fill: theme.borderAccent });

    shapes.push({ kind: 'path', d: `M ${fmt(inner.x + inner.width + 4)} ${fmt(y0)} Q ${fmt(inner.x + inner.width + 4 + crestH * 1.35)} ${fmt(ym)} ${fmt(inner.x + inner.width + 4)} ${fmt(y1)}`, stroke: theme.borderPrimary, strokeWidth: 2, fill: theme.borderFill });
    shapes.push({ kind: 'path', d: petalPath(inner.x + inner.width + 6, ym, 0, crestH * 0.92, Math.min(vStep * 0.2, band * 0.19)), stroke: theme.borderSecondary, strokeWidth: 1.6 });
    shapes.push({ kind: 'circle', cx: inner.x + inner.width + 6 + crestH * 0.48, cy: ym, r: 4.2, stroke: theme.borderPrimary, strokeWidth: 1.4, fill: theme.borderAccent });

    if (i > 0) {
      shapes.push({ kind: 'circle', cx: inner.x - crestH * 0.25, cy: y0, r: 2.6, fill: theme.borderPrimary });
      shapes.push({ kind: 'circle', cx: inner.x + inner.width + crestH * 0.25, cy: y0, r: 2.6, fill: theme.borderPrimary });
    }
  }

  const plumeLen = band * 1.04;
  const corners: [number, number, number][] = [
    [inner.x - 2, inner.y - 2, (-3 * Math.PI) / 4],
    [inner.x + inner.width + 2, inner.y - 2, -Math.PI / 4],
    [inner.x + inner.width + 2, inner.y + inner.height + 2, Math.PI / 4],
    [inner.x - 2, inner.y + inner.height + 2, (3 * Math.PI) / 4],
  ];
  for (const [cx, cy, a] of corners) {
    buildPeacockFeather(shapes, cx, cy, a, plumeLen, theme);
    shapes.push({ kind: 'path', d: petalPath(cx, cy, a - 0.56, plumeLen * 0.56, plumeLen * 0.12), stroke: theme.borderPrimary, strokeWidth: 1.6, fill: theme.borderFill });
    shapes.push({ kind: 'path', d: petalPath(cx, cy, a + 0.56, plumeLen * 0.56, plumeLen * 0.12), stroke: theme.borderPrimary, strokeWidth: 1.6, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx, cy, r: 6.5, fill: theme.borderAccent, stroke: theme.borderPrimary, strokeWidth: 2 });
  }

  return shapes;
}

/**
 * Stylized upright clay diya lamp placed at each outer corner band center.
 */
function buildDiyaCorner(
  shapes: BorderShape[],
  cx: number,
  cy: number,
  size: number,
  theme: ThemePalette,
): void {
  const flameY = cy - size * 0.16;
  // Soft concentric halo rays around the lamp flame
  shapes.push({ kind: 'circle', cx, cy: flameY, r: size * 0.44, fill: theme.borderAccent, opacity: 0.14 });
  shapes.push({ kind: 'circle', cx, cy: flameY, r: size * 0.28, fill: theme.borderAccent, opacity: 0.24 });

  // Outer clay diya bowl (wide curved crescent with spout)
  const w = size * 0.42;
  const bowlTop = cy + size * 0.14;
  const bowlBot = cy + size * 0.4;
  shapes.push({
    kind: 'path',
    d:
      `M ${fmt(cx - w)} ${fmt(bowlTop)} ` +
      `Q ${fmt(cx)} ${fmt(bowlTop + size * 0.12)} ${fmt(cx + w)} ${fmt(bowlTop)} ` +
      `C ${fmt(cx + w * 0.85)} ${fmt(bowlBot)} ${fmt(cx - w * 0.85)} ${fmt(bowlBot)} ${fmt(cx - w)} ${fmt(bowlTop)} Z`,
    stroke: theme.borderPrimary,
    strokeWidth: 2,
    fill: theme.borderFill,
  });
  // Rim highlight
  shapes.push({
    kind: 'ellipse',
    cx,
    cy: bowlTop,
    rx: w * 0.86,
    ry: size * 0.06,
    stroke: theme.borderSecondary,
    strokeWidth: 1.4,
    fill: theme.floorBgInner,
  });
  // Flame outer & inner teardrop
  shapes.push({
    kind: 'path',
    d: petalPath(cx, bowlTop - 2, -Math.PI / 2, size * 0.46, size * 0.16),
    stroke: theme.borderPrimary,
    strokeWidth: 1.6,
    fill: theme.borderAccent,
  });
  shapes.push({
    kind: 'path',
    d: petalPath(cx, bowlTop - 4, -Math.PI / 2, size * 0.25, size * 0.08),
    fill: '#fff9e6',
    opacity: 0.92,
  });
  // Delicate radiant dots fanning above
  for (let i = -2; i <= 2; i++) {
    const a = -Math.PI / 2 + i * 0.45;
    shapes.push({
      kind: 'circle',
      cx: cx + Math.cos(a) * size * 0.5,
      cy: flameY + Math.sin(a) * size * 0.36,
      r: 2.2,
      fill: theme.borderSecondary,
      opacity: 0.82,
    });
  }
}

function buildDiyaBorder(outer: RenderRect, inner: RenderRect, theme: ThemePalette): BorderShape[] {
  const shapes: BorderShape[] = [];
  const band = inner.x - outer.x;

  shapes.push({ kind: 'rect', x: outer.x, y: outer.y, width: outer.width, height: outer.height, rx: 14, stroke: theme.borderSecondary, strokeWidth: 2, opacity: 0.8 });
  shapes.push({ kind: 'rect', x: inner.x, y: inner.y, width: inner.width, height: inner.height, rx: 8, stroke: theme.borderPrimary, strokeWidth: 2.2 });

  // Scalloped festoon garland along all 4 sides with glowing marigold beads
  const cornerClear = band * 1.1;
  const hSpan = Math.max(80, inner.width - cornerClear);
  const vSpan = Math.max(80, inner.height - cornerClear);
  const idealStep = Math.max(52, band * 0.78);
  const hCount = Math.max(4, Math.round(hSpan / idealStep));
  const vCount = Math.max(4, Math.round(vSpan / idealStep));
  const hStep = hSpan / hCount;
  const vStep = vSpan / vCount;
  const drop = band * 0.58;

  const hStart = inner.x + (inner.width - hSpan) / 2;
  for (let i = 0; i < hCount; i++) {
    const x0 = hStart + i * hStep;
    const xm = x0 + hStep / 2;
    const x1 = x0 + hStep;
    shapes.push({ kind: 'path', d: `M ${fmt(x0)} ${fmt(inner.y - 6)} Q ${fmt(xm)} ${fmt(inner.y - 6 - drop * 1.25)} ${fmt(x1)} ${fmt(inner.y - 6)}`, stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: xm, cy: inner.y - 6 - drop * 0.42, r: 4.4, fill: theme.borderAccent, stroke: theme.borderPrimary, strokeWidth: 1.2 });
    shapes.push({ kind: 'path', d: `M ${fmt(x0)} ${fmt(inner.y + inner.height + 6)} Q ${fmt(xm)} ${fmt(inner.y + inner.height + 6 + drop * 1.25)} ${fmt(x1)} ${fmt(inner.y + inner.height + 6)}`, stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: xm, cy: inner.y + inner.height + 6 + drop * 0.42, r: 4.4, fill: theme.borderAccent, stroke: theme.borderPrimary, strokeWidth: 1.2 });
    if (i < hCount - 1) {
      shapes.push({ kind: 'circle', cx: x1, cy: inner.y - 6 - drop * 0.72, r: 2.8, fill: theme.borderSecondary });
      shapes.push({ kind: 'circle', cx: x1, cy: inner.y + inner.height + 6 + drop * 0.72, r: 2.8, fill: theme.borderSecondary });
    }
  }

  const vStart = inner.y + (inner.height - vSpan) / 2;
  for (let i = 0; i < vCount; i++) {
    const y0 = vStart + i * vStep;
    const ym = y0 + vStep / 2;
    const y1 = y0 + vStep;
    shapes.push({ kind: 'path', d: `M ${fmt(inner.x - 6)} ${fmt(y0)} Q ${fmt(inner.x - 6 - drop * 1.25)} ${fmt(ym)} ${fmt(inner.x - 6)} ${fmt(y1)}`, stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: inner.x - 6 - drop * 0.42, cy: ym, r: 4.4, fill: theme.borderAccent, stroke: theme.borderPrimary, strokeWidth: 1.2 });
    shapes.push({ kind: 'path', d: `M ${fmt(inner.x + inner.width + 6)} ${fmt(y0)} Q ${fmt(inner.x + inner.width + 6 + drop * 1.25)} ${fmt(ym)} ${fmt(inner.x + inner.width + 6)} ${fmt(y1)}`, stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: inner.x + inner.width + 6 + drop * 0.42, cy: ym, r: 4.4, fill: theme.borderAccent, stroke: theme.borderPrimary, strokeWidth: 1.2 });
    if (i < vCount - 1) {
      shapes.push({ kind: 'circle', cx: inner.x - 6 - drop * 0.72, cy: y1, r: 2.8, fill: theme.borderSecondary });
      shapes.push({ kind: 'circle', cx: inner.x + inner.width + 6 + drop * 0.72, cy: y1, r: 2.8, fill: theme.borderSecondary });
    }
  }

  const diyaSize = band * 0.88;
  const halfBand = band / 2;
  buildDiyaCorner(shapes, outer.x + halfBand, outer.y + halfBand, diyaSize, theme);
  buildDiyaCorner(shapes, outer.x + outer.width - halfBand, outer.y + halfBand, diyaSize, theme);
  buildDiyaCorner(shapes, outer.x + outer.width - halfBand, outer.y + outer.height - halfBand, diyaSize, theme);
  buildDiyaCorner(shapes, outer.x + halfBand, outer.y + outer.height - halfBand, diyaSize, theme);

  return shapes;
}

function buildMangoBorder(outer: RenderRect, inner: RenderRect, theme: ThemePalette): BorderShape[] {
  const shapes: BorderShape[] = [];
  const band = inner.x - outer.x;

  shapes.push({ kind: 'rect', x: outer.x, y: outer.y, width: outer.width, height: outer.height, rx: 14, stroke: theme.borderSecondary, strokeWidth: 2, opacity: 0.78 });
  shapes.push({ kind: 'rect', x: inner.x, y: inner.y, width: inner.width, height: inner.height, rx: 8, stroke: theme.borderPrimary, strokeWidth: 2.2 });

  const cornerClear = band * 1.05;
  const hSpan = Math.max(80, inner.width - cornerClear);
  const vSpan = Math.max(80, inner.height - cornerClear);
  const idealStep = Math.max(54, band * 0.78);
  const hCount = Math.max(4, Math.round(hSpan / idealStep));
  const vCount = Math.max(4, Math.round(vSpan / idealStep));
  const hStep = hSpan / hCount;
  const vStep = vSpan / vCount;
  const mLen = Math.min(hStep * 0.72, band * 0.74);
  const mWid = band * 0.3;

  const hStart = inner.x + (inner.width - hSpan) / 2;
  const topY = outer.y + band * 0.56;
  const botY = outer.y + outer.height - band * 0.56;
  for (let i = 0; i < hCount; i++) {
    const cx = hStart + (i + 0.5) * hStep;
    const flip = i % 2 === 0 ? 1 : -1;
    shapes.push({ kind: 'path', d: mangoPath(cx - mLen * 0.42, topY, 0, mLen, mWid, flip), stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: cx - mLen * 0.08, cy: topY, r: 3.4, fill: theme.borderAccent });
    shapes.push({ kind: 'path', d: mangoPath(cx + mLen * 0.42, botY, Math.PI, mLen, mWid, flip), stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: cx + mLen * 0.08, cy: botY, r: 3.4, fill: theme.borderAccent });
  }

  const vStart = inner.y + (inner.height - vSpan) / 2;
  const leftX = outer.x + band * 0.56;
  const rightX = outer.x + outer.width - band * 0.56;
  const mvLen = Math.min(vStep * 0.72, band * 0.74);
  for (let i = 0; i < vCount; i++) {
    const cy = vStart + (i + 0.5) * vStep;
    const flip = i % 2 === 0 ? 1 : -1;
    shapes.push({ kind: 'path', d: mangoPath(leftX, cy + mvLen * 0.42, -Math.PI / 2, mvLen, mWid, flip), stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: leftX, cy: cy + mvLen * 0.08, r: 3.4, fill: theme.borderAccent });
    shapes.push({ kind: 'path', d: mangoPath(rightX, cy - mvLen * 0.42, Math.PI / 2, mvLen, mWid, flip), stroke: theme.borderPrimary, strokeWidth: 1.9, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx: rightX, cy: cy - mvLen * 0.08, r: 3.4, fill: theme.borderAccent });
  }

  // Opposing double-mango corner medallions
  const cornerLen = band * 0.76;
  const cornerWid = band * 0.28;
  const corners: [number, number, number][] = [
    [inner.x - 2, inner.y - 2, (-3 * Math.PI) / 4],
    [inner.x + inner.width + 2, inner.y - 2, -Math.PI / 4],
    [inner.x + inner.width + 2, inner.y + inner.height + 2, Math.PI / 4],
    [inner.x - 2, inner.y + inner.height + 2, (3 * Math.PI) / 4],
  ];
  for (const [cx, cy, a] of corners) {
    shapes.push({ kind: 'path', d: mangoPath(cx, cy, a - 0.34, cornerLen, cornerWid, 1), stroke: theme.borderPrimary, strokeWidth: 2, fill: theme.borderFill });
    shapes.push({ kind: 'path', d: mangoPath(cx, cy, a + 0.34, cornerLen, cornerWid, -1), stroke: theme.borderPrimary, strokeWidth: 2, fill: theme.borderFill });
    shapes.push({ kind: 'circle', cx, cy, r: 6.2, fill: theme.borderAccent, stroke: theme.borderPrimary, strokeWidth: 1.8 });
  }

  return shapes;
}

/**
 * Pure vector generator for kolam borders (none, lotus, peacock, diya, or mango).
 * Shared identically by Canvas rendering, SVG export, and animated SVG export.
 */
export function buildBorderShapes(
  style: BorderStyle,
  layout: LayoutPlan,
  theme: ThemePalette,
): BorderShape[] {
  if (style === 'none') return [];
  if (style === 'lotus') return buildLotusBorder(layout.borderOuter, layout.borderInner, theme);
  if (style === 'peacock') return buildPeacockBorder(layout.borderOuter, layout.borderInner, theme);
  if (style === 'diya') return buildDiyaBorder(layout.borderOuter, layout.borderInner, theme);
  return buildMangoBorder(layout.borderOuter, layout.borderInner, theme);
}
