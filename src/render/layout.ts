import { clamp } from '../core/math';
import type { BorderStyle, KolamPattern } from '../core/types';

export interface RenderRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface LayoutPlan {
  /** Logical square/rectangular viewBox coordinate space shared by Canvas and SVG. */
  readonly width: number;
  readonly height: number;
  /** Inner frame where the mirror-curve grid sits. */
  readonly patternRect: RenderRect;
  /** Scale factor converting unit grid coordinates [0, 2*cols] × [0, 2*rows] -> logical pixels. */
  readonly scale: number;
  /** Outer decorative border rectangle (used by lotus & peacock frames). */
  readonly borderOuter: RenderRect;
  /** Inner hairline frame around the kolam field. */
  readonly borderInner: RenderRect;
  /** Stroke width of kolam curves in logical units. */
  readonly strokeWidth: number;
  /** Subtle chalk halo width drawn softly behind strokes. */
  readonly haloWidth: number;
  /** Pulli dot radius in logical units. */
  readonly dotRadius: number;
  /** Guide tick stroke width for optional mirror overlays. */
  readonly mirrorWidth: number;
  /** Whether to draw the caption beneath the artwork. */
  readonly showCaption: boolean;
  readonly captionY: number;
  readonly captionFontSize: number;
  readonly subCaptionY: number;
  readonly subCaptionFontSize: number;
  readonly border: BorderStyle;
}

const LOGICAL_CANVAS = 1000;

/**
 * Pure layout calculator shared identically by live Canvas rendering, SVG export,
 * and high-resolution PNG export. Guarantees pixel-for-pixel parity across every output.
 */
export function computeLayout(
  pattern: Pick<KolamPattern, 'rows' | 'cols' | 'geometry'>,
  border: BorderStyle,
  showCaption: boolean,
): LayoutPlan {
  const width = LOGICAL_CANVAS;
  const height = LOGICAL_CANVAS;

  const hasBorder = border !== 'none';
  const outerMargin = hasBorder ? 42 : 48;
  const borderBand = hasBorder ? (border === 'peacock' ? 92 : 76) : 0;
  const captionSpace = showCaption ? 74 : 0;
  const innerPad = hasBorder ? 26 : 18;

  const borderOuter: RenderRect = {
    x: outerMargin,
    y: outerMargin,
    width: width - outerMargin * 2,
    height: height - outerMargin * 2 - captionSpace,
  };

  const borderInner: RenderRect = {
    x: borderOuter.x + borderBand,
    y: borderOuter.y + borderBand,
    width: borderOuter.width - borderBand * 2,
    height: borderOuter.height - borderBand * 2,
  };

  const availW = borderInner.width - innerPad * 2;
  const availH = borderInner.height - innerPad * 2;
  const gridW = pattern.geometry.width;
  const gridH = pattern.geometry.height;
  const scale = Math.min(availW / gridW, availH / gridH);

  const renderedW = gridW * scale;
  const renderedH = gridH * scale;
  const patternX = borderInner.x + (borderInner.width - renderedW) / 2;
  const patternY = borderInner.y + (borderInner.height - renderedH) / 2;

  // Slightly bolder lines on sparse small grids, crisper lines on dense large grids.
  const cellPx = scale * 2; // spacing between adjacent dots
  const strokeWidth = clamp(cellPx * 0.115, 2.2, 13.5);
  const haloWidth = strokeWidth * 2.15;
  const dotRadius = clamp(cellPx * 0.088, 1.8, 9.5);
  const mirrorWidth = clamp(cellPx * 0.06, 1.4, 5);

  const captionY = height - 48;
  const captionFontSize = 24;
  const subCaptionY = height - 22;
  const subCaptionFontSize = 12;

  return {
    width,
    height,
    patternRect: {
      x: patternX,
      y: patternY,
      width: renderedW,
      height: renderedH,
    },
    scale,
    borderOuter,
    borderInner,
    strokeWidth,
    haloWidth,
    dotRadius,
    mirrorWidth,
    showCaption,
    captionY,
    captionFontSize,
    subCaptionY,
    subCaptionFontSize,
    border,
  };
}
