import type { TraditionalPattern } from '../core';

export type LengthUnit = 'mm' | 'cm' | 'in';
export type PaperSize = 'a4' | 'letter';
export type PrintSheetMode = 'dots-only' | 'reference' | 'monochrome';

export const PAPER_DIMENSIONS_MM: Readonly<Record<PaperSize, { width: number; height: number; label: string }>> = {
  a4: { width: 210, height: 297, label: 'A4 (210 × 297 mm)' },
  letter: { width: 215.9, height: 279.4, label: 'US Letter (8.5 × 11 in)' },
};

export function toMillimetres(value: number, unit: LengthUnit): number {
  const v = Math.max(0.1, value);
  if (unit === 'cm') return v * 10;
  if (unit === 'in') return v * 25.4;
  return v;
}

export function fromMillimetres(mm: number, unit: LengthUnit): number {
  if (unit === 'cm') return mm / 10;
  if (unit === 'in') return mm / 25.4;
  return mm;
}

export function mmToPoints(mm: number): number {
  return (mm / 25.4) * 72;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface PrintGuideOptions {
  readonly paper: PaperSize;
  readonly spacingValue: number;
  readonly unit: LengthUnit;
  readonly mode: PrintSheetMode;
}

/** Keep the on-screen measurement and the physical SVG geometry in sync. */
export function computePrintLayout(
  pattern: TraditionalPattern,
  opts: PrintGuideOptions,
) {
  const paper = PAPER_DIMENSIONS_MM[opts.paper];
  const requestedMm = toMillimetres(opts.spacingValue, opts.unit);
  const spacingMm = Math.max(5, Math.min(40, requestedMm));
  // One grid interval or one radial step spans two logical units.
  const mmPerUnit = spacingMm / 2;

  const availW = paper.width - 28;
  const availH = paper.height - 54;
  const naturalW = pattern.dotGrid.width * mmPerUnit;
  const naturalH = pattern.dotGrid.height * mmPerUnit;
  const fitScale = Math.min(1, availW / naturalW, availH / naturalH);
  const effectiveMmPerUnit = mmPerUnit * fitScale;
  const effectiveSpacingMm = effectiveMmPerUnit * 2;
  const drawW = pattern.dotGrid.width * effectiveMmPerUnit;
  const drawH = pattern.dotGrid.height * effectiveMmPerUnit;
  const ox = (paper.width - drawW) / 2;
  const oy = 32 + (availH - drawH) / 2;

  return {
    paper, effectiveSpacingMm, effectiveMmPerUnit, drawW, drawH, ox, oy,
    limited: spacingMm !== requestedMm,
    scaledToFit: fitScale < 1,
  };
}

export function printSpacingLabel(pattern: TraditionalPattern): string {
  return pattern.dotGrid.kind === 'radial-rings' ? 'Radial ring spacing' : 'Dot spacing';
}

/** Generate a physical-size SVG drawing guide with a 50 mm verification bar. */
export function buildPrintableGuideSvg(
  pattern: TraditionalPattern,
  opts: PrintGuideOptions,
): string {
  const { paper, effectiveSpacingMm, effectiveMmPerUnit, drawW, drawH, ox, oy } =
    computePrintLayout(pattern, opts);
  const isMono = opts.mode === 'monochrome' || opts.mode === 'dots-only';
  const strokeColor = isMono ? '#111111' : '#5e1b14';
  const dotColor = isMono ? '#111111' : '#82271e';

  const lines: string[] = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${paper.width}mm" height="${paper.height}mm" viewBox="0 0 ${paper.width} ${paper.height}">`,
  );
  lines.push(`  <rect width="${paper.width}" height="${paper.height}" fill="#ffffff" />`);
  lines.push(
    `  <text x="${paper.width / 2}" y="14" text-anchor="middle" font-family="Georgia, serif" font-size="6.2" font-weight="700" fill="#1a1a1a">${escapeXml(pattern.title)} — Printable Drawing Guide</text>`,
  );
  lines.push(
    `  <text x="${paper.width / 2}" y="20.5" text-anchor="middle" font-family="sans-serif" font-size="3.1" fill="#555555">${escapeXml(`${pattern.label} · ${pattern.dotGrid.label} · ${printSpacingLabel(pattern)} ≈ ${effectiveSpacingMm.toFixed(2)} mm (${fromMillimetres(effectiveSpacingMm, 'in').toFixed(2)} in)`)}</text>`,
  );

  // Subtle dashed reference box
  lines.push(
    `  <rect x="${ox.toFixed(2)}" y="${oy.toFixed(2)}" width="${drawW.toFixed(2)}" height="${drawH.toFixed(2)}" fill="none" stroke="#cccccc" stroke-width="0.3" stroke-dasharray="1.5 1.5" />`,
  );

  // Pattern geometry (omitted in dots-only mode)
  if (opts.mode !== 'dots-only') {
    lines.push(
      `  <g transform="translate(${ox.toFixed(2)} ${oy.toFixed(2)}) scale(${effectiveMmPerUnit.toFixed(4)})" opacity="${opts.mode === 'reference' ? '0.88' : '1'}">`,
    );
    for (const p of pattern.primitives) {
      if (p.kind === 'path' && p.d) {
        lines.push(
          `    <path d="${p.d}" fill="${isMono ? 'none' : (p.fill ?? 'none')}" stroke="${strokeColor}" stroke-width="${(p.strokeWidth ?? 0.16).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round" />`,
        );
      } else if (p.kind === 'circle' && p.cx !== undefined && p.cy !== undefined && p.r !== undefined) {
        lines.push(
          `    <circle cx="${p.cx.toFixed(2)}" cy="${p.cy.toFixed(2)}" r="${p.r.toFixed(2)}" fill="none" stroke="${strokeColor}" stroke-width="${(p.strokeWidth ?? 0.14).toFixed(3)}" />`,
        );
      } else if (p.kind === 'polygon' && p.points) {
        lines.push(
          `    <polygon points="${p.points}" fill="none" stroke="${strokeColor}" stroke-width="${(p.strokeWidth ?? 0.15).toFixed(3)}" stroke-linejoin="round" />`,
        );
      }
    }
    lines.push('  </g>');
  }

  // Pulli dot matrix
  const dotR = Math.max(0.65, Math.min(1.4, effectiveSpacingMm * 0.085));
  lines.push(`  <g fill="${dotColor}">`);
  for (const d of pattern.dotGrid.dots) {
    lines.push(
      `    <circle cx="${(ox + d.x * effectiveMmPerUnit).toFixed(2)}" cy="${(oy + d.y * effectiveMmPerUnit).toFixed(2)}" r="${dotR.toFixed(2)}" />`,
    );
  }
  lines.push('  </g>');

  // 50 mm physical calibration bar
  const barY = paper.height - 14;
  lines.push(`  <line x1="16" y1="${barY}" x2="66" y2="${barY}" stroke="#111111" stroke-width="0.6" />`);
  lines.push(`  <line x1="16" y1="${barY - 2}" x2="16" y2="${barY + 2}" stroke="#111111" stroke-width="0.5" />`);
  lines.push(`  <line x1="66" y1="${barY - 2}" x2="66" y2="${barY + 2}" stroke="#111111" stroke-width="0.5" />`);
  lines.push(
    `  <text x="41" y="${barY - 2.6}" text-anchor="middle" font-family="sans-serif" font-size="2.9" fill="#333333">50 mm (1.97 in) calibration bar</text>`,
  );
  lines.push(
    `  <text x="${paper.width - 16}" y="${barY}" text-anchor="end" font-family="sans-serif" font-size="2.6" fill="#666666">Print at 100% scale (no Fit-to-Page). For hand drawing only.</text>`,
  );
  lines.push('</svg>');
  return lines.join('\n');
}
