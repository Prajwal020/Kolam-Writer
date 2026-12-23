import type { KolamPattern } from '../core/types';
import { loopSegmentsToSvgPath } from './bezier';
import { buildBorderShapes, type BorderShape } from './borders';
import { formatSubtitle, type RenderSettings } from './canvas';
import { computeLayout, getDisplayFontFamily } from './layout';
import { getMaterial } from './materials/materials';
import { resolveEffectivePalette } from './surfaces/renderSurface';
import { getTheme } from './themes';

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function fmt(n: number): string {
  return n.toFixed(2);
}

function shapeToSvgElement(shape: BorderShape): string {
  const attrs: string[] = [];
  if (shape.fill) {
    attrs.push(`fill="${shape.fill}"`);
  } else {
    attrs.push('fill="none"');
  }
  if (shape.stroke) {
    attrs.push(`stroke="${shape.stroke}"`);
    attrs.push(`stroke-width="${fmt(shape.strokeWidth ?? 1.5)}"`);
    if (shape.kind === 'path') {
      attrs.push('stroke-linecap="round"', 'stroke-linejoin="round"');
    }
  }
  if (shape.opacity !== undefined) {
    attrs.push(`opacity="${fmt(shape.opacity)}"`);
  }

  if (shape.kind === 'path') {
    return `    <path d="${shape.d}" ${attrs.join(' ')} />`;
  }
  if (shape.kind === 'circle') {
    return `    <circle cx="${fmt(shape.cx)}" cy="${fmt(shape.cy)}" r="${fmt(shape.r)}" ${attrs.join(' ')} />`;
  }
  if (shape.kind === 'ellipse') {
    const tf =
      shape.rotateDeg !== undefined && Math.abs(shape.rotateDeg) > 0.01
        ? ` transform="rotate(${fmt(shape.rotateDeg)} ${fmt(shape.cx)} ${fmt(shape.cy)})"`
        : '';
    return `    <ellipse cx="${fmt(shape.cx)}" cy="${fmt(shape.cy)}" rx="${fmt(shape.rx)}" ry="${fmt(shape.ry)}"${tf} ${attrs.join(' ')} />`;
  }
  const rx = shape.rx !== undefined ? ` rx="${fmt(shape.rx)}"` : '';
  return `    <rect x="${fmt(shape.x)}" y="${fmt(shape.y)}" width="${fmt(shape.width)}" height="${fmt(shape.height)}"${rx} ${attrs.join(' ')} />`;
}

export interface SvgExportOptions {
  /** Embed self-drawing CSS stroke animation with prefers-reduced-motion support. */
  readonly animated?: boolean;
  /** Total stroke draw duration in seconds for animated SVGs (defaults to 4.5s). */
  readonly durationSec?: number;
}

/**
 * Pure standalone SVG generator consuming the exact same LayoutPlan, border shapes,
 * effective surface palette, and cubic Bézier loop geometry as the live Canvas renderer.
 * Raster material textures (powder/chalk/sand/gold/ink) are simplified to clean vector curves.
 */
export function renderPatternSvg(
  pattern: KolamPattern,
  settings: RenderSettings,
  options: SvgExportOptions = {},
): string {
  const layout = computeLayout(
    pattern,
    settings.border,
    settings.showCaption,
    settings.aspect ?? '1:1',
    settings.occasion ?? '',
    {
      captionPosition: settings.captionPosition,
      typography: settings.typography,
      sender: settings.sender,
      message: settings.message,
      customWidth: settings.customWidth,
      customHeight: settings.customHeight,
    },
  );
  const baseTheme = getTheme(settings.theme);
  const surfaceId = settings.surface ?? 'theme';
  const theme = resolveEffectivePalette(baseTheme, surfaceId);
  const material = getMaterial(settings.material);
  const transparentBg = settings.transparentBg === true;
  const displayFont = getDisplayFontFamily(layout.typography).replace(/"/g, "'");

  const { x: ox, y: oy } = layout.patternRect;
  const s = layout.scale;
  const animated = options.animated === true;
  const totalDur = Math.max(1.2, Math.min(12, options.durationSec ?? 4.5));

  const descNote =
    material.svgFidelity === 'simplified'
      ? `${formatSubtitle(pattern)} · vector SVG (raster ${material.name} texture simplified)`
      : formatSubtitle(pattern);

  const lines: string[] = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}" role="img" aria-label="${escapeXml(`Kolam-inspired name art for ${pattern.normalizedName}`)}">`,
  );
  lines.push(`  <title>${escapeXml(`Kolam Writer — ${pattern.normalizedName}`)}</title>`);
  lines.push(`  <desc>${escapeXml(descNote)}</desc>`);
  lines.push('  <defs>');
  if (!transparentBg) {
    lines.push('    <radialGradient id="kw-floor" cx="50%" cy="44%" r="72%">');
    lines.push(`      <stop offset="0%" stop-color="${theme.floorBgInner}" />`);
    lines.push(`      <stop offset="100%" stop-color="${theme.floorBg}" />`);
    lines.push('    </radialGradient>');
  }
  if (material.id === 'gold-foil') {
    lines.push('    <linearGradient id="kw-gold" x1="0%" y1="0%" x2="100%" y2="100%">');
    lines.push('      <stop offset="0%" stop-color="#c8922d" />');
    lines.push('      <stop offset="35%" stop-color="#f8e09b" />');
    lines.push('      <stop offset="68%" stop-color="#c48a28" />');
    lines.push('      <stop offset="100%" stop-color="#fff1be" />');
    lines.push('    </linearGradient>');
  }
  if (animated) {
    lines.push('    <style>');
    lines.push('      @keyframes kw-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }');
    lines.push('      .kw-stroke { stroke-dasharray: 1; stroke-dashoffset: 1; animation-name: kw-draw; animation-timing-function: linear; animation-fill-mode: forwards; }');
    lines.push('      @media (prefers-reduced-motion: reduce) { .kw-stroke { animation: none !important; stroke-dashoffset: 0 !important; } }');
    lines.push('    </style>');
  }
  lines.push('  </defs>');
  if (!transparentBg) {
    lines.push(`  <rect width="${layout.width}" height="${layout.height}" fill="url(#kw-floor)" />`);
  }

  // Border artwork
  const borderShapes = buildBorderShapes(settings.border, layout, theme);
  if (borderShapes.length > 0) {
    lines.push('  <g id="kw-border">');
    for (const shape of borderShapes) {
      lines.push(shapeToSvgElement(shape));
    }
    lines.push('  </g>');
  }

  // Optional mirrors overlay
  if (settings.showMirrors) {
    const mirrorLines: string[] = [];
    for (const m of pattern.geometry.mirrors) {
      if (!m.active && !m.flippedForOneLine) continue;
      const color = m.flippedForOneLine ? theme.mirrorFlip : theme.mirrorActive;
      const width = m.flippedForOneLine ? layout.mirrorWidth * 1.65 : layout.mirrorWidth;
      const dash = m.flippedForOneLine
        ? ''
        : ` stroke-dasharray="${fmt(layout.mirrorWidth * 1.8)} ${fmt(layout.mirrorWidth * 1.6)}"`;
      mirrorLines.push(
        `    <line x1="${fmt(ox + m.x1 * s)}" y1="${fmt(oy + m.y1 * s)}" x2="${fmt(ox + m.x2 * s)}" y2="${fmt(oy + m.y2 * s)}" stroke="${color}" stroke-width="${fmt(width)}" stroke-linecap="round"${dash} />`,
      );
    }
    if (mirrorLines.length > 0) {
      lines.push('  <g id="kw-mirrors">');
      lines.push(...mirrorLines);
      lines.push('  </g>');
    }
  }

  // Pulli dots
  if (settings.showDots) {
    lines.push(`  <g id="kw-dots" fill="${theme.dot}">`);
    for (const dot of pattern.geometry.dots) {
      lines.push(
        `    <circle cx="${fmt(ox + dot.x * s)}" cy="${fmt(oy + dot.y * s)}" r="${fmt(layout.dotRadius)}" />`,
      );
    }
    lines.push('  </g>');
  }

  // Curve loops (halo + crisp stroke, identical Bézier control points to Canvas)
  lines.push('  <g id="kw-curves" fill="none" stroke-linecap="round" stroke-linejoin="round">');
  const totalLen = Math.max(1e-6, pattern.geometry.totalLength);
  let elapsed = 0;

  for (const loop of pattern.geometry.loops) {
    const d = loopSegmentsToSvgPath(loop.segments, s, ox, oy, true);
    const strokeColor =
      settings.colorLoops
        ? theme.loopPalette[loop.id % theme.loopPalette.length]!
        : material.id === 'gold-foil'
          ? 'url(#kw-gold)'
          : theme.stroke;
    const haloColor =
      settings.colorLoops
        ? `${theme.loopPalette[loop.id % theme.loopPalette.length]!}33`
        : theme.strokeHalo;

    const loopDur = Math.max(0.18, (loop.totalLength / totalLen) * totalDur);
    const animAttrs = animated
      ? ` pathLength="1" class="kw-stroke" style="animation-duration:${loopDur.toFixed(3)}s;animation-delay:${elapsed.toFixed(3)}s"`
      : '';
    elapsed += loopDur;

    lines.push(
      `    <path d="${d}" stroke="${haloColor}" stroke-width="${fmt(layout.haloWidth)}"${animAttrs} />`,
    );
    lines.push(
      `    <path d="${d}" stroke="${strokeColor}" stroke-width="${fmt(layout.strokeWidth)}"${animAttrs} />`,
    );
  }
  lines.push('  </g>');

  // Optional occasion, message, sender, caption & summary
  if (layout.showCaption) {
    lines.push('  <g id="kw-caption" text-anchor="middle">');
    if (layout.occasionText) {
      lines.push(
        `    <text x="${layout.width / 2}" y="${layout.occasionY}" fill="${theme.borderSecondary}" font-family="${displayFont}" font-size="${layout.occasionFontSize}" font-weight="600">${escapeXml(layout.occasionText)}</text>`,
      );
    }
    if (layout.messageLines.length > 0) {
      layout.messageLines.forEach((line, idx) => {
        lines.push(
          `    <text x="${layout.width / 2}" y="${layout.messageStartY + idx * layout.messageLineHeight}" fill="${theme.caption}" font-family="${displayFont}" font-size="${layout.messageFontSize}" font-style="italic" font-weight="500">${escapeXml(line)}</text>`,
        );
      });
    }
    lines.push(
      `    <text x="${layout.width / 2}" y="${layout.captionY}" fill="${theme.caption}" font-family="${displayFont}" font-size="${layout.captionFontSize}" font-weight="600">${escapeXml(pattern.normalizedName)}</text>`,
    );
    if (layout.senderText) {
      lines.push(
        `    <text x="${layout.width / 2}" y="${layout.senderY}" fill="${theme.borderSecondary}" font-family="'DM Sans', system-ui, -apple-system, sans-serif" font-size="${layout.senderFontSize}" font-weight="500">${escapeXml(layout.senderText)}</text>`,
      );
    }
    lines.push(
      `    <text x="${layout.width / 2}" y="${layout.subCaptionY}" fill="${theme.captionMuted}" font-family="'DM Sans', system-ui, -apple-system, sans-serif" font-size="${layout.subCaptionFontSize}" font-weight="500">${escapeXml(formatSubtitle(pattern))}</text>`,
    );
    lines.push('  </g>');
  }

  lines.push('</svg>');
  return lines.join('\n');
}

/**
 * Convenience wrapper returning a self-animating standalone SVG document.
 */
export function renderAnimatedPatternSvg(
  pattern: KolamPattern,
  settings: RenderSettings,
  durationSec = 4.5,
): string {
  return renderPatternSvg(pattern, settings, { animated: true, durationSec });
}
