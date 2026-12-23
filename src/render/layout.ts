import { clamp } from '../core/math';
import {
  MAX_CUSTOM_DIM,
  MAX_MESSAGE_GRAPHEMES,
  MAX_OCCASION_GRAPHEMES,
  MAX_SENDER_GRAPHEMES,
  MIN_CUSTOM_DIM,
  truncateGraphemes,
} from '../core/share';
import type {
  AspectPreset,
  BorderStyle,
  CaptionPosition,
  KolamPattern,
  TypographyId,
} from '../core/types';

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
  '9:16': { logicalWidth: 720, logicalHeight: 1280, pngWidth: 1080, pngHeight: 1920 },
  '16:9': { logicalWidth: 1280, logicalHeight: 720, pngWidth: 1920, pngHeight: 1080 },
  a4: { logicalWidth: 840, logicalHeight: 1188, pngWidth: 2480, pngHeight: 3508 },
  custom: { logicalWidth: 1000, logicalHeight: 1000, pngWidth: 1600, pngHeight: 1600 },
};

export interface LayoutExtras {
  readonly captionPosition?: CaptionPosition;
  readonly typography?: TypographyId;
  readonly sender?: string;
  readonly message?: string;
  readonly customWidth?: number;
  readonly customHeight?: number;
}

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
  readonly captionPosition: CaptionPosition;
  readonly typography: TypographyId;
  readonly occasionText: string;
  readonly occasionY: number;
  readonly occasionFontSize: number;
  readonly captionY: number;
  readonly captionFontSize: number;
  readonly subCaptionY: number;
  readonly subCaptionFontSize: number;
  readonly messageLines: readonly string[];
  readonly messageStartY: number;
  readonly messageLineHeight: number;
  readonly messageFontSize: number;
  readonly senderText: string;
  readonly senderY: number;
  readonly senderFontSize: number;
  readonly border: BorderStyle;
}

export function resolveAspectDimensions(
  aspect: AspectPreset,
  customWidth?: number,
  customHeight?: number,
): AspectDimensions {
  if (aspect !== 'custom') {
    return ASPECT_PRESETS[aspect] ?? ASPECT_PRESETS['1:1'];
  }
  const cw = clamp(Math.round(customWidth ?? 1200), MIN_CUSTOM_DIM, MAX_CUSTOM_DIM);
  const ch = clamp(Math.round(customHeight ?? 1200), MIN_CUSTOM_DIM, MAX_CUSTOM_DIM);
  const maxLogical = 1280;
  const scale = maxLogical / Math.max(cw, ch);
  return {
    logicalWidth: Math.max(320, Math.round(cw * scale)),
    logicalHeight: Math.max(320, Math.round(ch * scale)),
    pngWidth: cw,
    pngHeight: ch,
  };
}

export function getDisplayFontFamily(typography: TypographyId = 'editorial'): string {
  if (typography === 'sans') {
    return '"DM Sans", "Noto Sans Kannada", "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Telugu", system-ui, sans-serif';
  }
  if (typography === 'serif') {
    return '"Noto Sans Kannada", "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Telugu", Georgia, "Times New Roman", serif';
  }
  return '"Noto Sans Kannada", "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Telugu", "Cormorant Garamond", Georgia, serif';
}

export function wrapCaptionText(text: string, maxCharsPerLine: number, maxLines = 3): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushWrappedLongWord = (word: string): void => {
    const chars = Array.from(word);
    for (let i = 0; i < chars.length && lines.length < maxLines; i += maxCharsPerLine) {
      lines.push(chars.slice(i, i + maxCharsPerLine).join(''));
    }
  };

  for (const word of words) {
    if (lines.length >= maxLines) break;
    const candidate = current ? `${current} ${word}` : word;
    if (Array.from(candidate).length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) {
        current = '';
        break;
      }
      if (Array.from(word).length > maxCharsPerLine) {
        pushWrappedLongWord(word);
        current = '';
      } else {
        current = word;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Pure layout calculator shared identically by live Canvas rendering, SVG export,
 * animated SVG export, WebM video export, PDF export, and PNG export.
 */
export function computeLayout(
  pattern: Pick<KolamPattern, 'rows' | 'cols' | 'geometry'>,
  border: BorderStyle,
  showCaption: boolean,
  aspect: AspectPreset = '1:1',
  occasion = '',
  extras: LayoutExtras = {},
): LayoutPlan {
  const dims = resolveAspectDimensions(aspect, extras.customWidth, extras.customHeight);
  const width = dims.logicalWidth;
  const height = dims.logicalHeight;
  const minDim = Math.min(width, height);
  const captionPosition: CaptionPosition = !showCaption
    ? 'none'
    : (extras.captionPosition ?? 'bottom');
  const activeCaption = captionPosition !== 'none';
  const typography: TypographyId = extras.typography ?? 'editorial';

  const occasionText = truncateGraphemes(occasion.trim(), MAX_OCCASION_GRAPHEMES);
  const senderText = truncateGraphemes((extras.sender ?? '').trim(), MAX_SENDER_GRAPHEMES);
  const rawMessage = truncateGraphemes((extras.message ?? '').trim(), MAX_MESSAGE_GRAPHEMES);

  const hasOccasion = activeCaption && occasionText.length > 0;
  const maxCharsPerLine = aspect === '16:9' ? 68 : aspect === '9:16' ? 36 : 46;
  const messageLines = activeCaption && rawMessage ? wrapCaptionText(rawMessage, maxCharsPerLine, 3) : [];
  const hasMessage = messageLines.length > 0;
  const hasSender = activeCaption && senderText.length > 0;

  const isWide = width > height * 1.3;
  const occasionFontSize = isWide ? 14 : 16;
  const captionFontSize = isWide ? 22 : aspect === '9:16' ? 28 : 25;
  const subCaptionFontSize = isWide ? 11 : 12;
  const messageFontSize = isWide ? 13 : 15;
  const messageLineHeight = messageFontSize + 8;
  const senderFontSize = isWide ? 12 : 14;

  const extraMsgHeight = hasMessage ? messageLines.length * messageLineHeight + 18 : 0;
  const extraSenderHeight = hasSender ? senderFontSize + 16 : 0;

  const hasBorder = border !== 'none';
  const outerMargin = hasBorder ? Math.round(minDim * 0.042) : Math.round(minDim * 0.048);
  const baseBand =
    border === 'peacock' || border === 'diya' ? 0.092 : border === 'mango' ? 0.082 : 0.076;
  const borderBand = hasBorder ? Math.round(minDim * baseBand) : 0;

  // Exact v2 caption reservation when no V3 extras are set
  const captionSpace = activeCaption
    ? (hasOccasion ? 96 : 74) + extraMsgHeight + extraSenderHeight
    : 0;
  const innerPad = hasBorder ? Math.round(minDim * 0.026) : Math.round(minDim * 0.02);

  const topOffset = captionPosition === 'top' ? captionSpace : 0;
  const borderOuter: RenderRect = {
    x: outerMargin,
    y: outerMargin + topOffset,
    width: width - outerMargin * 2,
    height: height - outerMargin * 2 - captionSpace,
  };

  const borderInner: RenderRect = {
    x: borderOuter.x + borderBand,
    y: borderOuter.y + borderBand,
    width: Math.max(80, borderOuter.width - borderBand * 2),
    height: Math.max(80, borderOuter.height - borderBand * 2),
  };

  const availW = Math.max(40, borderInner.width - innerPad * 2);
  const availH = Math.max(40, borderInner.height - innerPad * 2);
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

  let subCaptionY = 0;
  let captionY = 0;
  let occasionY = 0;
  let messageStartY = 0;
  let senderY = 0;

  if (captionPosition === 'bottom') {
    const padBottom = isWide ? 18 : 22;
    subCaptionY = height - padBottom;
    if (hasSender) {
      senderY = subCaptionY - (subCaptionFontSize + 10);
      captionY = senderY - (senderFontSize + 16);
    } else {
      captionY = subCaptionY - (isWide ? 22 : 26);
    }
    if (hasMessage) {
      messageStartY = captionY - (captionFontSize + 12) - (messageLines.length - 1) * messageLineHeight;
      occasionY = messageStartY - (occasionFontSize + 14);
    } else {
      occasionY = captionY - (isWide ? 26 : 30);
    }
  } else if (captionPosition === 'top') {
    let cursorY = outerMargin + (hasOccasion ? occasionFontSize + 4 : 0);
    occasionY = hasOccasion ? cursorY : 0;
    cursorY += hasOccasion ? captionFontSize + 8 : captionFontSize + 6;
    captionY = cursorY;
    if (hasMessage) {
      messageStartY = cursorY + messageLineHeight + 6;
      cursorY = messageStartY + (messageLines.length - 1) * messageLineHeight;
    }
    if (hasSender) {
      senderY = cursorY + senderFontSize + 10;
      cursorY = senderY;
    }
    subCaptionY = cursorY + subCaptionFontSize + (hasMessage || hasSender ? 12 : 8);
  }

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
    showCaption: activeCaption,
    captionPosition,
    typography,
    occasionText,
    occasionY,
    occasionFontSize,
    captionY,
    captionFontSize,
    subCaptionY,
    subCaptionFontSize,
    messageLines,
    messageStartY,
    messageLineHeight,
    messageFontSize,
    senderText: hasSender ? `— ${senderText}` : '',
    senderY,
    senderFontSize,
    border,
  };
}
