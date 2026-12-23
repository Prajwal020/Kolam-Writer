import type { BorderStyle, KolamPattern, ThemeId } from '../core/types';
import { sliceLoopsByProgress } from './bezier';
import { buildBorderShapes, type BorderShape } from './borders';
import { computeLayout, type LayoutPlan } from './layout';
import { getTheme, type ThemePalette } from './themes';

export interface RenderSettings {
  readonly border: BorderStyle;
  readonly theme: ThemeId;
  readonly colorLoops: boolean;
  readonly showDots: boolean;
  readonly showMirrors: boolean;
  readonly showCaption: boolean;
}

export function formatSubtitle(pattern: KolamPattern): string {
  const symLabel = pattern.isFourFoldSymmetric
    ? '4-fold symmetric'
    : pattern.symmetryFlags.horizontal ||
        pattern.symmetryFlags.vertical ||
        pattern.symmetryFlags.rotational180
      ? '2-fold symmetric'
      : 'asymmetric';
  const loopLabel = pattern.loopCount === 1 ? '1 loop' : `${pattern.loopCount} loops`;
  return `kolam-inspired · ${pattern.rows}×${pattern.cols} · ${loopLabel} · ${symLabel}`;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawBorderShape(ctx: CanvasRenderingContext2D, shape: BorderShape): void {
  ctx.save();
  if (shape.opacity !== undefined) {
    ctx.globalAlpha = shape.opacity;
  }

  if (shape.kind === 'path') {
    const p2d = new Path2D(shape.d);
    if (shape.fill) {
      ctx.fillStyle = shape.fill;
      ctx.fill(p2d);
    }
    if (shape.stroke) {
      ctx.strokeStyle = shape.stroke;
      ctx.lineWidth = shape.strokeWidth ?? 1.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(p2d);
    }
  } else if (shape.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2);
    if (shape.fill) {
      ctx.fillStyle = shape.fill;
      ctx.fill();
    }
    if (shape.stroke) {
      ctx.strokeStyle = shape.stroke;
      ctx.lineWidth = shape.strokeWidth ?? 1.5;
      ctx.stroke();
    }
  } else if (shape.kind === 'ellipse') {
    ctx.beginPath();
    ctx.ellipse(
      shape.cx,
      shape.cy,
      shape.rx,
      shape.ry,
      ((shape.rotateDeg ?? 0) * Math.PI) / 180,
      0,
      Math.PI * 2,
    );
    if (shape.fill) {
      ctx.fillStyle = shape.fill;
      ctx.fill();
    }
    if (shape.stroke) {
      ctx.strokeStyle = shape.stroke;
      ctx.lineWidth = shape.strokeWidth ?? 1.5;
      ctx.stroke();
    }
  } else {
    traceRoundedRect(ctx, shape.x, shape.y, shape.width, shape.height, shape.rx ?? 0);
    if (shape.fill) {
      ctx.fillStyle = shape.fill;
      ctx.fill();
    }
    if (shape.stroke) {
      ctx.strokeStyle = shape.stroke;
      ctx.lineWidth = shape.strokeWidth ?? 1.5;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawFloorBackground(
  ctx: CanvasRenderingContext2D,
  layout: LayoutPlan,
  theme: ThemePalette,
): void {
  const grad = ctx.createRadialGradient(
    layout.width * 0.5,
    layout.height * 0.44,
    layout.width * 0.08,
    layout.width * 0.5,
    layout.height * 0.5,
    layout.width * 0.72,
  );
  grad.addColorStop(0, theme.floorBgInner);
  grad.addColorStop(1, theme.floorBg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, layout.width, layout.height);

  // Subtle deterministic floor texture specks (matches calm hand-swept kaavi/slate feel).
  ctx.save();
  ctx.fillStyle = theme.floorGrain;
  let seed = 0x5f3759df;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 420; i++) {
    const x = nextRand() * layout.width;
    const y = nextRand() * layout.height;
    const r = 0.6 + nextRand() * 1.4;
    ctx.fillRect(x, y, r, r);
  }
  ctx.restore();
}

/**
 * Render a KolamPattern onto a 2D canvas context at any physical pixel resolution.
 * Uses the exact same LayoutPlan, border shapes, and cubic Bézier geometry as SVG export.
 */
export function drawKolamToCanvas(
  ctx: CanvasRenderingContext2D,
  pattern: KolamPattern,
  settings: RenderSettings,
  progress: number,
  pixelWidth: number,
  pixelHeight: number,
): LayoutPlan {
  const layout = computeLayout(pattern, settings.border, settings.showCaption);
  const theme = getTheme(settings.theme);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pixelWidth, pixelHeight);
  ctx.scale(pixelWidth / layout.width, pixelHeight / layout.height);

  drawFloorBackground(ctx, layout, theme);

  // Border artwork
  const borderShapes = buildBorderShapes(settings.border, layout, theme);
  for (const shape of borderShapes) {
    drawBorderShape(ctx, shape);
  }

  const { x: ox, y: oy } = layout.patternRect;
  const s = layout.scale;

  // Optional internal mirror guides and one-line flipped bridge indicators
  if (settings.showMirrors) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const m of pattern.geometry.mirrors) {
      if (!m.active && !m.flippedForOneLine) continue;
      ctx.beginPath();
      ctx.moveTo(ox + m.x1 * s, oy + m.y1 * s);
      ctx.lineTo(ox + m.x2 * s, oy + m.y2 * s);
      if (m.flippedForOneLine) {
        ctx.strokeStyle = theme.mirrorFlip;
        ctx.lineWidth = layout.mirrorWidth * 1.65;
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = theme.mirrorActive;
        ctx.lineWidth = layout.mirrorWidth;
        ctx.setLineDash([layout.mirrorWidth * 1.8, layout.mirrorWidth * 1.6]);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Pulli dot grid
  if (settings.showDots) {
    ctx.save();
    ctx.fillStyle = theme.dot;
    for (const dot of pattern.geometry.dots) {
      ctx.beginPath();
      ctx.arc(ox + dot.x * s, oy + dot.y * s, layout.dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Traced cubic Bézier curves sliced by constant arc-length progress
  const sliced = sliceLoopsByProgress(
    pattern.geometry.loops,
    pattern.geometry.totalLength,
    progress,
  );

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const loop of sliced.loops) {
    if (loop.segments.length === 0) continue;
    const strokeColor = settings.colorLoops
      ? theme.loopPalette[loop.loopId % theme.loopPalette.length]!
      : theme.stroke;

    const first = loop.segments[0]!;
    ctx.beginPath();
    ctx.moveTo(ox + first.p0.x * s, oy + first.p0.y * s);
    for (const seg of loop.segments) {
      ctx.bezierCurveTo(
        ox + seg.c1.x * s,
        oy + seg.c1.y * s,
        ox + seg.c2.x * s,
        oy + seg.c2.y * s,
        ox + seg.p1.x * s,
        oy + seg.p1.y * s,
      );
    }
    if (loop.closed) {
      ctx.closePath();
    }

    // Soft rice-flour / chalk halo pass
    ctx.strokeStyle = settings.colorLoops ? `${strokeColor}33` : theme.strokeHalo;
    ctx.lineWidth = layout.haloWidth;
    ctx.stroke();

    // Crisp primary stroke pass
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = layout.strokeWidth;
    ctx.stroke();
  }

  // Animated tracing nib leading the active stroke
  if (sliced.nib && progress > 0 && progress < 1) {
    const nx = ox + sliced.nib.x * s;
    const ny = oy + sliced.nib.y * s;
    const glow = ctx.createRadialGradient(nx, ny, 0, nx, ny, layout.strokeWidth * 3.1);
    glow.addColorStop(0, theme.nib);
    glow.addColorStop(0.45, `${theme.nib}66`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(nx, ny, layout.strokeWidth * 3.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(nx, ny, layout.strokeWidth * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Optional caption matching SVG export
  if (layout.showCaption) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = theme.caption;
    ctx.font = `600 ${layout.captionFontSize}px "Noto Sans Kannada", "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(pattern.normalizedName, layout.width / 2, layout.captionY);

    ctx.fillStyle = theme.captionMuted;
    ctx.font = `500 ${layout.subCaptionFontSize}px "DM Sans", system-ui, -apple-system, sans-serif`;
    ctx.fillText(formatSubtitle(pattern), layout.width / 2, layout.subCaptionY);
    ctx.restore();
  }

  ctx.restore();
  return layout;
}

/**
 * Render an inviting empty-state dotted preview canvas before a name is entered.
 */
export function drawEmptyPreviewCanvas(
  ctx: CanvasRenderingContext2D,
  settings: Pick<RenderSettings, 'border' | 'theme'>,
  pixelWidth: number,
  pixelHeight: number,
  pulse = 0.5,
): void {
  const dummy = {
    rows: 7,
    cols: 7,
    geometry: { width: 14, height: 14 },
  } as unknown as KolamPattern;
  const layout = computeLayout(dummy, settings.border, false);
  const theme = getTheme(settings.theme);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pixelWidth, pixelHeight);
  ctx.scale(pixelWidth / layout.width, pixelHeight / layout.height);

  drawFloorBackground(ctx, layout, theme);
  for (const shape of buildBorderShapes(settings.border, layout, theme)) {
    drawBorderShape(ctx, shape);
  }

  const { x: ox, y: oy } = layout.patternRect;
  const s = layout.scale;

  // Faint diamond lattice hints
  ctx.save();
  ctx.strokeStyle = theme.strokeHalo;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 12]);
  ctx.beginPath();
  ctx.moveTo(ox + 7 * s, oy + 1 * s);
  ctx.lineTo(ox + 13 * s, oy + 7 * s);
  ctx.lineTo(ox + 7 * s, oy + 13 * s);
  ctx.lineTo(ox + 1 * s, oy + 7 * s);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Gentle breathing pulli dots
  ctx.save();
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const dist = Math.hypot(r - 3, c - 3);
      const wave = 0.55 + 0.35 * Math.sin(pulse * Math.PI * 2 - dist * 0.8);
      ctx.globalAlpha = 0.3 + wave * 0.45;
      ctx.fillStyle = theme.dot;
      ctx.beginPath();
      ctx.arc(ox + (2 * c + 1) * s, oy + (2 * r + 1) * s, layout.dotRadius * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  ctx.restore();
}
