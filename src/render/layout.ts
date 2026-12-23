import { clamp } from '../core/math';
import { MAX_OCCASION_GRAPHEMES, truncateGraphemes } from '../core/share';
import type { AspectPreset, BorderStyle, KolamPattern } from '../core/types';

export interface RenderRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface AspectDimensions {
  readonly logicalWidth: number;
  readonly logicalHeight: number;
  readonly pngWidth: number;
  readonly pngHeight: number;
}

export const ASPECT_PRESETS: Readonly<Record<AspectPreset, AspectDimensions>> = {
  '1:1': { logicalWidth: 1000, logicalHeight: 1000, pngWidth: 1600, pngHeight: 1600 },
  '4:5': { logicalWidth: 900, logicalHeight: 1125, pngWidth: 1440, pngHeight: 1800 },
  '16:9': { logicalWidth: 1280, logicalHeight: 720, pngWidth: 1920, pngHeight: 1080 },
};

export interface LayoutPlan {
  readonly aspect: AspectPreset;
  readonly width: number;
  readonly height: number;
  readonly patternRect: RenderRect;
  readonly scale: number;
  readonly borderOuter: RenderRect;
  readonly borderInner: RenderRect;
  readonly strokeWidth: number;
  readonly haloWidth: number;
  readonly dotRadius: number;
  readonly mirrorWidth: number;
  readonly showCaption: boolean;
  readonly occasionText: string;
  readonly occasionY: number;
  readonly occasionFontSize: number;
  readonly captionY: number;
  readonly captionFontSize: number;
  readonly subCaptionY: number;
  readonly subCaptionFontSize: number;
  readonly border: BorderStyle;
}

/**
 * Pure layout calculator shared identically by live Canvas rendering, SVG export,
 * animated SVG export, WebM video export, and high-resolution PNG export.
 */
export function computeLayout(
  pattern: Pick<KolamPattern, 'rows' | 'cols' | 'geometry'>,
  border: BorderStyle,
  showCaption: boolean,
  aspect: AspectPreset = '1:1',
  occasion = '',
): LayoutPlan {
  const dims = ASPECT_PRESETS[aspect] ?? ASPECT_PRESETS['1:1'];
  const width = dims.logicalWidth;
  const height = dims.logicalHeight;
  const minDim = Math.min(width, height);
  const occasionText = truncateGraphemes(occasion.trim(), MAX_OCCASION_GRAPHEMES);
  const hasOccasion = showCaption && occasionText.length > 0;

  const hasBorder = border !== 'none';
  const outerMargin = hasBorder ? Math.round(minDim * 0.042) : Math.round(minDim * 0.048);
  const baseBand =
    border === 'peacock' || border === 'diya' ? 0.092 : border === 'mango' ? 0.082 : 0.076;
  const borderBand = hasBorder ? Math.round(minDim * baseBand) : 0;
  const captionSpace = showCaption ? (hasOccasion ? 96 : 74) : 0;
  const innerPad = hasBorder ? Math.round(minDim * 0.026) : Math.round(minDim * 0.02);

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

  const cellPx = scale * 2;
  const strokeWidth = clamp(cellPx * 0.115, 2.0, 13.5);
  const haloWidth = strokeWidth * 2.15;
  const dotRadius = clamp(cellPx * 0.088, 1.6, 9.5);
  const mirrorWidth = clamp(cellPx * 0.06, 1.3, 5);

  const occasionFontSize = aspect === '16:9' ? 14 : 16;
  const captionFontSize = aspect === '16:9' ? 22 : 25;
  const subCaptionFontSize = aspect === '16:9' ? 11 : 12;

  const subCaptionY = height - (aspect === '16:9' ? 18 : 22);
  const captionY = subCaptionY - (aspect === '16:9' ? 22 : 26);
  const occasionY = captionY - (aspect === '16:9' ? 26 : 30);

  return {
    aspect,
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
    occasionText,
    occasionY,
    occasionFontSize,
    captionY,
    captionFontSize,
    subCaptionY,
    subCaptionFontSize,
    border,
  };
}
