import type { KolamPattern } from '../core/types';
import { loopSegmentsToSvgPath } from './bezier';
import { buildBorderShapes, type BorderShape } from './borders';
import { formatSubtitle, type RenderSettings } from './canvas';
import { computeLayout } from './layout';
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

/**
 * Pure standalone SVG generator consuming the exact same LayoutPlan, border shapes,
 * theme palette, and cubic Bézier loop geometry as the live Canvas renderer.
 */
export function renderPatternSvg(pattern: KolamPattern, settings: RenderSettings): string {
  const layout = computeLayout(pattern, settings.border, settings.showCaption);
  const theme = getTheme(settings.theme);
  const { x: ox, y: oy } = layout.patternRect;
  const s = layout.scale;

  const lines: string[] = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}" role="img" aria-label="${escapeXml(`Kolam-inspired pattern for ${pattern.normalizedName}`)}">`,
  );
  lines.push(`  <title>${escapeXml(`Kolam Writer — ${pattern.normalizedName}`)}</title>`);
  lines.push(
    `  <desc>${escapeXml(formatSubtitle(pattern))}</desc>`,
  );
  lines.push('  <defs>');
  lines.push('    <radialGradient id="kw-floor" cx="50%" cy="44%" r="72%">');
  lines.push(`      <stop offset="0%" stop-color="${theme.floorBgInner}" />`);
  lines.push(`      <stop offset="100%" stop-color="${theme.floorBg}" />`);
  lines.push('    </radialGradient>');
  lines.push('  </defs>');
  lines.push(`  <rect width="${layout.width}" height="${layout.height}" fill="url(#kw-floor)" />`);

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
  for (const loop of pattern.geometry.loops) {
    const d = loopSegmentsToSvgPath(loop.segments, s, ox, oy, true);
    const strokeColor = settings.colorLoops
      ? theme.loopPalette[loop.id % theme.loopPalette.length]!
      : theme.stroke;
    const haloColor = settings.colorLoops ? `${strokeColor}33` : theme.strokeHalo;

    lines.push(
      `    <path d="${d}" stroke="${haloColor}" stroke-width="${fmt(layout.haloWidth)}" />`,
    );
    lines.push(
      `    <path d="${d}" stroke="${strokeColor}" stroke-width="${fmt(layout.strokeWidth)}" />`,
    );
  }
  lines.push('  </g>');

  // Optional caption
  if (layout.showCaption) {
    lines.push('  <g id="kw-caption" text-anchor="middle">');
    lines.push(
      `    <text x="${layout.width / 2}" y="${layout.captionY}" fill="${theme.caption}" font-family="'Noto Sans Kannada', 'Cormorant Garamond', Georgia, serif" font-size="${layout.captionFontSize}" font-weight="600">${escapeXml(pattern.normalizedName)}</text>`,
    );
    lines.push(
      `    <text x="${layout.width / 2}" y="${layout.subCaptionY}" fill="${theme.captionMuted}" font-family="'DM Sans', system-ui, -apple-system, sans-serif" font-size="${layout.subCaptionFontSize}" font-weight="500">${escapeXml(formatSubtitle(pattern))}</text>`,
    );
    lines.push('  </g>');
  }

  lines.push('</svg>');
  return lines.join('\n');
}
