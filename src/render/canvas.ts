import type {
  AnimationStyle,
  AspectPreset,
  BorderStyle,
  CaptionPosition,
  KolamPattern,
  MaterialId,
  MirrorPosition,
  QualityPreset,
  SurfaceId,
  ThemeId,
  TypographyId,
} from '../core/types';
import { sliceLoopsByProgress } from './bezier';
import { buildBorderShapes, type BorderShape } from './borders';
import { drawLightingOverlay } from './effects/lighting';
import { computeLayout, getDisplayFontFamily, type LayoutPlan } from './layout';
import { makeSeed } from './materials/prng';
import { drawAnimationNib, drawMaterialLoop } from './materials/renderMaterial';
import { drawSurfaceBackground, resolveEffectivePalette } from './surfaces/renderSurface';
import { getTheme } from './themes';

export interface RenderSettings {
  readonly border: BorderStyle;
  readonly theme: ThemeId;
  readonly aspect?: AspectPreset;
  readonly occasion?: string;
  readonly colorLoops: boolean;
  readonly showDots: boolean;
  readonly showMirrors: boolean;
  readonly showCaption: boolean;
  /** Optional loop index to emphasize while dimming other loops (hover/click inspection). */
  readonly highlightedLoopId?: number | null;
  /** Optional pulse phase [0, 1] highlighting freshly flipped one-line bridge sites. */
  readonly mergeHighlightPulse?: number | null;
  /** Optional mirror sites illuminated by the Math Analysis bit-to-mirror trace. */
  readonly highlightedPositions?: readonly MirrorPosition[] | null;
  // V3.0 optional rendering properties
  readonly material?: MaterialId;
  readonly surface?: SurfaceId;
  readonly particleDensity?: number;
  readonly quality?: QualityPreset;
  readonly animationStyle?: AnimationStyle;
  readonly captionPosition?: CaptionPosition;
  readonly typography?: TypographyId;
  readonly sender?: string;
  readonly message?: string;
  readonly customWidth?: number;
  readonly customHeight?: number;
  readonly transparentBg?: boolean;
}

export function formatSubtitle(pattern: KolamPattern): string {
  const symLabel = pattern.symmetryFlags.eightFold
    ? '8-fold mandala'
    : pattern.symmetryFlags.rotational90
      ? '4-fold rotational'
      : pattern.isFourFoldSymmetric
        ? '4-fold symmetric'
        : pattern.symmetryFlags.horizontal ||
            pattern.symmetryFlags.vertical ||
            pattern.symmetryFlags.rotational180
          ? '2-fold symmetric'
          : 'asymmetric';
  const loopLabel = pattern.loopCount === 1 ? '1 loop' : `${pattern.loopCount} loops`;
  return `kolam-inspired name art · ${pattern.rows}×${pattern.cols} · ${loopLabel} · ${symLabel}`;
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
  const aspect = settings.aspect ?? '1:1';
  const occasion = settings.occasion ?? '';
  const surfaceId: SurfaceId = settings.surface ?? 'theme';
  const materialId: MaterialId = settings.material ?? 'vector';
  const quality: QualityPreset = settings.quality ?? 'balanced';
  const animStyle: AnimationStyle = settings.animationStyle ?? 'geometric';
  const particleDensity = settings.particleDensity ?? 1;
  const transparentBg = settings.transparentBg === true;

  const layout = computeLayout(pattern, settings.border, settings.showCaption, aspect, occasion, {
    captionPosition: settings.captionPosition,
    typography: settings.typography,
    sender: settings.sender,
    message: settings.message,
    customWidth: settings.customWidth,
    customHeight: settings.customHeight,
  });
  const baseTheme = getTheme(settings.theme);
  const theme = resolveEffectivePalette(baseTheme, surfaceId);
  const patternSeed = makeSeed(
    'kw-pattern-v3',
    pattern.normalizedName,
    pattern.symmetryMode,
    pattern.oneLine ? '1' : '0',
    surfaceId,
    baseTheme.id,
  );

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pixelWidth, pixelHeight);
  ctx.scale(pixelWidth / layout.width, pixelHeight / layout.height);

  if (!transparentBg) {
    drawSurfaceBackground(ctx, surfaceId, baseTheme, layout.width, layout.height, quality);
  }

  for (const shape of buildBorderShapes(settings.border, layout, theme)) {
    drawBorderShape(ctx, shape);
  }

  const { x: ox, y: oy } = layout.patternRect;
  const s = layout.scale;

  // Optional internal mirror guides and one-line flipped bridge indicators
  if (settings.showMirrors || settings.mergeHighlightPulse != null) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const m of pattern.geometry.mirrors) {
      if (settings.showMirrors && m.active && !m.flippedForOneLine) {
        ctx.beginPath();
        ctx.moveTo(ox + m.x1 * s, oy + m.y1 * s);
        ctx.lineTo(ox + m.x2 * s, oy + m.y2 * s);
        ctx.strokeStyle = theme.mirrorActive;
        ctx.lineWidth = layout.mirrorWidth;
        ctx.setLineDash([layout.mirrorWidth * 1.8, layout.mirrorWidth * 1.6]);
        ctx.stroke();
      }
      if (m.flippedForOneLine) {
        const pulse = settings.mergeHighlightPulse ?? null;
        if (pulse !== null) {
          const cx = ox + ((m.x1 + m.x2) / 2) * s;
          const cy = oy + ((m.y1 + m.y2) / 2) * s;
          const rad = layout.strokeWidth * (1.8 + pulse * 2.2);
          ctx.setLineDash([]);
          ctx.fillStyle = `${theme.mirrorFlip}${Math.round((1 - pulse * 0.6) * 88)
            .toString(16)
            .padStart(2, '0')}`;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(ox + m.x1 * s, oy + m.y1 * s);
        ctx.lineTo(ox + m.x2 * s, oy + m.y2 * s);
        ctx.strokeStyle = theme.mirrorFlip;
        ctx.lineWidth = layout.mirrorWidth * (pulse !== null ? 2.2 : 1.65);
        ctx.setLineDash([]);
        ctx.stroke();
      }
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
  const highlighted = settings.highlightedLoopId ?? null;

  const renderLoop = (loop: (typeof sliced.loops)[number], emphasize: boolean, dim: boolean) => {
    const strokeColor =
      settings.colorLoops || emphasize
        ? theme.loopPalette[loop.loopId % theme.loopPalette.length]!
        : theme.stroke;
    const haloColor =
      settings.colorLoops || emphasize
        ? `${strokeColor}${emphasize ? '55' : '33'}`
        : theme.strokeHalo;

    drawMaterialLoop({
      ctx,
      segments: loop.segments,
      closed: loop.closed,
      loopId: loop.loopId,
      strokeColor,
      haloColor,
      strokeWidth: layout.strokeWidth,
      haloWidth: layout.haloWidth,
      originX: ox,
      originY: oy,
      scale: s,
      material: materialId,
      particleDensity,
      quality,
      useLoopColor: settings.colorLoops || emphasize,
      emphasize,
      dim,
      patternSeed,
      isDarkSurface: theme.isDark,
    });
  };

  for (const loop of sliced.loops) {
    if (highlighted !== null && loop.loopId === highlighted) continue;
    renderLoop(loop, false, highlighted !== null);
  }
  if (highlighted !== null) {
    const match = sliced.loops.find((l) => l.loopId === highlighted);
    if (match) renderLoop(match, true, false);
  }

  // Optional highlighted mirror orbits from Math Analysis dashboard
  if (settings.highlightedPositions && settings.highlightedPositions.length > 0) {
    ctx.save();
    for (const pos of settings.highlightedPositions) {
      const mx = pos.orientation === 'vertical' ? 2 * pos.col + 2 : 2 * pos.col + 1;
      const my = pos.orientation === 'vertical' ? 2 * pos.row + 1 : 2 * pos.row + 2;
      const cx = ox + mx * s;
      const cy = oy + my * s;
      ctx.fillStyle = 'rgba(126, 240, 214, 0.34)';
      ctx.strokeStyle = '#7ef0d6';
      ctx.lineWidth = Math.max(2, layout.mirrorWidth * 1.1);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(8, s * 0.58), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Animated tracing nib leading the active stroke
  if (sliced.nib && progress > 0 && progress < 1) {
    drawAnimationNib(
      ctx,
      { x: ox + sliced.nib.x * s, y: oy + sliced.nib.y * s },
      layout.strokeWidth,
      theme.nib,
      animStyle,
      progress,
      patternSeed,
    );
  }

  // Optional directional studio lighting on tactile materials/surfaces
  if (!transparentBg && (surfaceId !== 'theme' || materialId !== 'vector')) {
    drawLightingOverlay(ctx, layout.width, layout.height, surfaceId, materialId);
  }

  // Optional occasion, message, sender, name caption & summary matching SVG export
  if (layout.showCaption) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const displayFont = getDisplayFontFamily(layout.typography);
    const maxTextWidth = layout.width - 64;

    if (layout.occasionText) {
      ctx.fillStyle = theme.borderSecondary;
      ctx.font = `600 ${layout.occasionFontSize}px ${displayFont}`;
      ctx.fillText(layout.occasionText, layout.width / 2, layout.occasionY, maxTextWidth);
    }

    if (layout.messageLines.length > 0) {
      ctx.fillStyle = theme.caption;
      ctx.font = `italic 500 ${layout.messageFontSize}px ${displayFont}`;
      layout.messageLines.forEach((line, idx) => {
        ctx.fillText(
          line,
          layout.width / 2,
          layout.messageStartY + idx * layout.messageLineHeight,
          maxTextWidth,
        );
      });
    }

    ctx.fillStyle = theme.caption;
    ctx.font = `600 ${layout.captionFontSize}px ${displayFont}`;
    ctx.fillText(pattern.normalizedName, layout.width / 2, layout.captionY, maxTextWidth);

    if (layout.senderText) {
      ctx.fillStyle = theme.borderSecondary;
      ctx.font = `500 ${layout.senderFontSize}px "DM Sans", system-ui, -apple-system, sans-serif`;
      ctx.fillText(layout.senderText, layout.width / 2, layout.senderY, maxTextWidth);
    }

    ctx.fillStyle = theme.captionMuted;
    ctx.font = `500 ${layout.subCaptionFontSize}px "DM Sans", system-ui, -apple-system, sans-serif`;
    ctx.fillText(formatSubtitle(pattern), layout.width / 2, layout.subCaptionY, maxTextWidth);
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
  settings: Pick<RenderSettings, 'border' | 'theme' | 'aspect' | 'surface' | 'quality'>,
  pixelWidth: number,
  pixelHeight: number,
  pulse = 0.5,
): void {
  const dummy = {
    rows: 7,
    cols: 7,
    geometry: { width: 14, height: 14 },
  } as unknown as KolamPattern;
  const surfaceId: SurfaceId = settings.surface ?? 'theme';
  const quality: QualityPreset = settings.quality ?? 'balanced';
  const layout = computeLayout(dummy, settings.border, false, settings.aspect ?? '1:1');
  const baseTheme = getTheme(settings.theme);
  const theme = resolveEffectivePalette(baseTheme, surfaceId);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pixelWidth, pixelHeight);
  ctx.scale(pixelWidth / layout.width, pixelHeight / layout.height);

  drawSurfaceBackground(ctx, surfaceId, baseTheme, layout.width, layout.height, quality);
  for (const shape of buildBorderShapes(settings.border, layout, theme)) {
    drawBorderShape(ctx, shape);
  }

  const { x: ox, y: oy } = layout.patternRect;
  const s = layout.scale;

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
