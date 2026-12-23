import { sampleCubicBezier } from '../../core/geometry';
import type {
  AnimationStyle,
  CubicBezierSegment,
  MaterialId,
  Point,
  QualityPreset,
} from '../../core/types';
import { qualityParticleMultiplier } from '../surfaces/surfaces';
import { hexToRgb, makeSeed, mixRgb, mulberry32, rgba, shiftRgb } from './prng';

export interface MaterialStrokeContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly segments: readonly CubicBezierSegment[];
  readonly closed: boolean;
  readonly loopId: number;
  readonly strokeColor: string;
  readonly haloColor: string;
  readonly strokeWidth: number;
  readonly haloWidth: number;
  readonly originX: number;
  readonly originY: number;
  readonly scale: number;
  readonly material: MaterialId;
  readonly particleDensity: number;
  readonly quality: QualityPreset;
  readonly useLoopColor?: boolean;
  readonly emphasize: boolean;
  readonly dim: boolean;
  readonly patternSeed: number;
  readonly isDarkSurface: boolean;
}

function traceLoopPath(
  ctx: CanvasRenderingContext2D,
  segments: readonly CubicBezierSegment[],
  closed: boolean,
  ox: number,
  oy: number,
  s: number,
): void {
  const first = segments[0]!;
  ctx.beginPath();
  ctx.moveTo(ox + first.p0.x * s, oy + first.p0.y * s);
  for (const seg of segments) {
    ctx.bezierCurveTo(
      ox + seg.c1.x * s,
      oy + seg.c1.y * s,
      ox + seg.c2.x * s,
      oy + seg.c2.y * s,
      ox + seg.p1.x * s,
      oy + seg.p1.y * s,
    );
  }
  if (closed) ctx.closePath();
}

function sampleWithNormal(
  seg: CubicBezierSegment,
  t: number,
  ox: number,
  oy: number,
  s: number,
): { x: number; y: number; nx: number; ny: number } {
  const p = sampleCubicBezier(seg, t);
  const eps = 0.03;
  const pA = sampleCubicBezier(seg, Math.max(0, t - eps));
  const pB = sampleCubicBezier(seg, Math.min(1, t + eps));
  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: ox + p.x * s,
    y: oy + p.y * s,
    nx: -dy / len,
    ny: dx / len,
  };
}

/**
 * Render one loop strictly along its exact mathematical cubic Bézier segments.
 * Textures, granules, metallic sheens, and ink bleeds never displace mirror sites or alter topology.
 */
export function drawMaterialLoop(info: MaterialStrokeContext): void {
  const {
    ctx,
    segments,
    closed,
    loopId,
    strokeColor,
    haloColor,
    strokeWidth,
    haloWidth,
    originX: ox,
    originY: oy,
    scale: s,
    material,
    particleDensity,
    quality,
    useLoopColor = false,
    emphasize,
    dim,
    patternSeed,
    isDarkSurface,
  } = info;
  if (segments.length === 0) return;

  const baseW = emphasize ? strokeWidth * 1.24 : strokeWidth;
  const baseHalo = emphasize ? haloWidth * 1.35 : haloWidth;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = dim ? 0.22 : 1;

  if (material === 'vector') {
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = haloColor;
    ctx.lineWidth = baseHalo;
    ctx.stroke();

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = baseW;
    ctx.stroke();
    ctx.restore();
    return;
  }

  const rgb = hexToRgb(strokeColor);
  const rand = mulberry32(makeSeed(patternSeed, material, loopId));
  const budget = Math.max(0.2, Math.min(2.6, particleDensity * qualityParticleMultiplier(quality)));

  if (material === 'rice-flour') {
    // Soft floor contact halo + slight warm shadow beneath powder mound
    ctx.save();
    ctx.translate(0, baseW * 0.18);
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = isDarkSurface ? 'rgba(18, 6, 4, 0.34)' : 'rgba(65, 42, 26, 0.14)';
    ctx.lineWidth = baseW * 1.26;
    ctx.stroke();
    ctx.restore();

    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = rgba(rgb, 0.22);
    ctx.lineWidth = baseW * 1.95;
    ctx.stroke();

    // Slightly variable hand-drawn rice flour core
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = rgba(rgb, 0.9);
    ctx.lineWidth = baseW * 0.92;
    ctx.stroke();

    // Inner bright ridge of piled flour
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = rgba(shiftRgb(rgb, 18), 0.72);
    ctx.lineWidth = baseW * 0.44;
    ctx.stroke();

    // Deterministic powder grain scatter + soft bend accumulations
    const grainsPerSeg = Math.max(4, Math.round(14 * budget));
    for (const seg of segments) {
      for (let g = 0; g < grainsPerSeg; g++) {
        const t = rand();
        const pt = sampleWithNormal(seg, t, ox, oy, s);
        const spread = (rand() - 0.5) * (rand() + 0.25) * baseW * 2.9;
        const px = pt.x + pt.nx * spread;
        const py = pt.y + pt.ny * spread;
        const sz = Math.max(0.65, baseW * (0.065 + rand() * 0.14));
        ctx.fillStyle = rgba(shiftRgb(rgb, rand() > 0.45 ? 18 : -16), 0.26 + rand() * 0.6);
        ctx.beginPath();
        ctx.arc(px, py, sz, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle powder accumulation near curve apex (t ≈ 0.5)
      if (rand() < 0.72) {
        const apex = sampleWithNormal(seg, 0.46 + rand() * 0.08, ox, oy, s);
        ctx.fillStyle = rgba(shiftRgb(rgb, 14), 0.24 + rand() * 0.16);
        ctx.beginPath();
        ctx.arc(apex.x, apex.y, baseW * (0.58 + rand() * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (material === 'chalk') {
    // Dusty wide adhesion smudge
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = rgba(rgb, 0.18);
    ctx.lineWidth = baseW * 1.55;
    ctx.stroke();

    // Layered worn chalk strokes with subtle dash irregularity
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = rgba(rgb, 0.68);
    ctx.lineWidth = baseW * 0.96;
    ctx.setLineDash([baseW * 2.4, baseW * 0.35, baseW * 4.1, baseW * 0.25]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dense chalk speckles & dry-edge crumbs
    const count = Math.max(3, Math.round(14 * budget));
    for (const seg of segments) {
      for (let g = 0; g < count; g++) {
        const t = rand();
        const pt = sampleWithNormal(seg, t, ox, oy, s);
        const offset = (rand() - 0.5) * baseW * 1.45;
        const px = pt.x + pt.nx * offset;
        const py = pt.y + pt.ny * offset;
        const sz = Math.max(0.65, baseW * (0.07 + rand() * 0.14));
        ctx.fillStyle = rgba(
          rand() > 0.3 ? shiftRgb(rgb, 10) : shiftRgb(rgb, -24),
          0.18 + rand() * 0.54,
        );
        ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz * (0.8 + rand() * 0.5));
      }
    }
    ctx.restore();
    return;
  }

  if (material === 'turmeric-kumkum') {
    const kumkum = isDarkSurface ? { r: 214, g: 58, b: 64 } : { r: 158, g: 24, b: 36 };
    const turmeric = isDarkSurface ? { r: 245, g: 186, b: 48 } : { r: 204, g: 132, b: 10 };
    const primary = useLoopColor ? rgb : loopId % 2 === 0 ? kumkum : turmeric;
    const secondary = useLoopColor
      ? mixRgb(rgb, isDarkSurface ? { r: 255, g: 236, b: 196 } : { r: 92, g: 48, b: 22 }, 0.34)
      : loopId % 2 === 0
        ? turmeric
        : kumkum;

    // Soft pigment dust aura
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = rgba(secondary, 0.26);
    ctx.lineWidth = baseW * 1.85;
    ctx.stroke();

    // Rich primary powder core
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = rgba(primary, 0.92);
    ctx.lineWidth = baseW * 0.95;
    ctx.stroke();

    // Inner bright turmeric/vermilion highlight ridge
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = rgba(shiftRgb(mixRgb(primary, { r: 255, g: 235, b: 190 }, 0.3), 8), 0.55);
    ctx.lineWidth = baseW * 0.34;
    ctx.stroke();

    const grains = Math.max(3, Math.round(12 * budget));
    for (const seg of segments) {
      for (let g = 0; g < grains; g++) {
        const pt = sampleWithNormal(seg, rand(), ox, oy, s);
        const spread = (rand() - 0.5) * baseW * 2.2;
        const px = pt.x + pt.nx * spread;
        const py = pt.y + pt.ny * spread;
        const sz = Math.max(0.8, baseW * (0.09 + rand() * 0.16));
        const grainRgb = rand() > 0.28 ? primary : secondary;
        ctx.fillStyle = rgba(shiftRgb(grainRgb, (rand() - 0.5) * 32), 0.36 + rand() * 0.56);
        ctx.beginPath();
        ctx.arc(px, py, sz, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (material === 'sand-rangoli') {
    const sandAccent = mixRgb(rgb, isDarkSurface ? { r: 244, g: 198, b: 112 } : { r: 170, g: 92, b: 36 }, 0.28);

    // Subtle dark bedding shadow for crisp geometric readability
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = isDarkSurface ? 'rgba(12, 8, 6, 0.38)' : 'rgba(65, 42, 24, 0.18)';
    ctx.lineWidth = baseW * 1.45;
    ctx.stroke();

    // Base sand bed
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = rgba(rgb, 0.72);
    ctx.lineWidth = baseW * 0.94;
    ctx.stroke();

    // Coarser mineral grains layered along curve
    const grains = Math.max(4, Math.round(18 * budget));
    for (const seg of segments) {
      for (let g = 0; g < grains; g++) {
        const pt = sampleWithNormal(seg, rand(), ox, oy, s);
        const spread = (rand() - 0.5) * baseW * 1.65;
        const px = pt.x + pt.nx * spread;
        const py = pt.y + pt.ny * spread;
        const sz = Math.max(0.85, baseW * (0.1 + rand() * 0.16));
        const pick = rand();
        const col = pick > 0.72 ? sandAccent : shiftRgb(rgb, (pick - 0.36) * 52);
        ctx.fillStyle = rgba(col, 0.45 + rand() * 0.5);
        ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
      }
    }
    ctx.restore();
    return;
  }

  if (material === 'gold-foil') {
    const first = segments[0]!;
    const minX = ox + first.p0.x * s - 260;
    const minY = oy + first.p0.y * s - 260;
    const foilGrad = ctx.createLinearGradient(minX, minY, minX + 540, minY + 540);
    if (useLoopColor) {
      // Metallic anodized foil tinted to each loop's assigned palette color
      const deep = shiftRgb(rgb, -68);
      const mid = rgb;
      const hi = mixRgb(rgb, { r: 255, g: 253, b: 244 }, 0.56);
      const gleam = mixRgb(rgb, { r: 255, g: 255, b: 250 }, 0.78);
      foilGrad.addColorStop(0, rgba(deep, 1));
      foilGrad.addColorStop(0.24, rgba(hi, 1));
      foilGrad.addColorStop(0.46, rgba(mid, 1));
      foilGrad.addColorStop(0.68, rgba(gleam, 1));
      foilGrad.addColorStop(0.88, rgba(shiftRgb(deep, -16), 1));
      foilGrad.addColorStop(1, rgba(hi, 1));
    } else {
      foilGrad.addColorStop(0, '#c8922d');
      foilGrad.addColorStop(0.24, '#f8e09b');
      foilGrad.addColorStop(0.46, '#c48a28');
      foilGrad.addColorStop(0.68, '#fff1be');
      foilGrad.addColorStop(0.88, '#a9701e');
      foilGrad.addColorStop(1, '#f3d078');
    }

    // Engraved shadow below the foil bead
    ctx.save();
    ctx.translate(baseW * 0.16, baseW * 0.24);
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = 'rgba(10, 6, 4, 0.48)';
    ctx.lineWidth = baseW * 1.25;
    ctx.stroke();
    ctx.restore();

    // Warm metallic glow
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = useLoopColor ? rgba(rgb, 0.26) : 'rgba(244, 200, 96, 0.22)';
    ctx.lineWidth = baseHalo * 1.08;
    ctx.stroke();

    // Main embossed metallic foil band
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = foilGrad;
    ctx.lineWidth = baseW * 1.08;
    ctx.stroke();

    // Specular ridge slightly offset toward upper-left light
    ctx.save();
    ctx.translate(-baseW * 0.08, -baseW * 0.1);
    traceLoopPath(ctx, segments, closed, ox, oy, s);
    ctx.strokeStyle = 'rgba(255, 250, 224, 0.72)';
    ctx.lineWidth = baseW * 0.28;
    ctx.stroke();
    ctx.restore();

    // Occasional soft foil leaf glints
    const glints = Math.max(1, Math.round(segments.length * 0.22 * Math.min(1.5, budget)));
    for (let i = 0; i < glints; i++) {
      const seg = segments[Math.floor(rand() * segments.length)]!;
      const pt = sampleWithNormal(seg, rand(), ox, oy, s);
      const r = baseW * (0.45 + rand() * 0.55);
      const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r);
      g.addColorStop(0, 'rgba(255, 254, 240, 0.72)');
      g.addColorStop(1, 'rgba(255, 232, 160, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // 'ink-paper': gentle capillary ink diffusion + crisp fountain/brush nib core
  traceLoopPath(ctx, segments, closed, ox, oy, s);
  ctx.strokeStyle = rgba(rgb, isDarkSurface ? 0.22 : 0.12);
  ctx.lineWidth = baseW * 1.78;
  ctx.stroke();

  traceLoopPath(ctx, segments, closed, ox, oy, s);
  ctx.strokeStyle = rgba(rgb, isDarkSurface ? 0.42 : 0.24);
  ctx.lineWidth = baseW * 1.24;
  ctx.stroke();

  traceLoopPath(ctx, segments, closed, ox, oy, s);
  ctx.strokeStyle = rgba(rgb, 0.94);
  ctx.lineWidth = baseW * 0.88;
  ctx.stroke();

  // Subtle ink micro-feathering along edges
  const feather = Math.max(2, Math.round(6 * budget));
  for (const seg of segments) {
    for (let f = 0; f < feather; f++) {
      const pt = sampleWithNormal(seg, rand(), ox, oy, s);
      const edge = (rand() > 0.5 ? 1 : -1) * baseW * (0.42 + rand() * 0.25);
      ctx.fillStyle = rgba(rgb, 0.14 + rand() * 0.16);
      ctx.beginPath();
      ctx.arc(pt.x + pt.nx * edge, pt.y + pt.ny * edge, Math.max(0.6, baseW * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawAnimationNib(
  ctx: CanvasRenderingContext2D,
  nib: Point,
  strokeWidth: number,
  nibColor: string,
  style: AnimationStyle,
  progress: number,
  patternSeed: number,
): void {
  if (progress <= 0 || progress >= 1) return;
  const rgb = hexToRgb(nibColor);
  const rand = mulberry32(makeSeed(patternSeed, Math.round(progress * 1000)));

  ctx.save();
  if (style === 'powder' || style === 'chalk') {
    const dustCount = style === 'powder' ? 14 : 9;
    const spreadMult = style === 'powder' ? 4.4 : 3.2;
    for (let i = 0; i < dustCount; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = rand() * strokeWidth * spreadMult;
      const r = Math.max(0.7, strokeWidth * (0.1 + rand() * 0.2));
      ctx.fillStyle = rgba(rgb, (1 - dist / (strokeWidth * spreadMult)) * 0.72);
      ctx.beginPath();
      ctx.arc(nib.x + Math.cos(ang) * dist, nib.y + Math.sin(ang) * dist, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = rgba({ r: 255, g: 252, b: 244 }, 0.92);
    ctx.beginPath();
    ctx.arc(nib.x, nib.y, strokeWidth * 0.62, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'ink') {
    ctx.fillStyle = rgba(rgb, 0.28);
    ctx.beginPath();
    ctx.arc(nib.x, nib.y, strokeWidth * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(shiftRgb(rgb, -24), 0.94);
    ctx.beginPath();
    ctx.arc(nib.x, nib.y, strokeWidth * 0.58, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'golden-reveal') {
    const glow = ctx.createRadialGradient(nib.x, nib.y, 0, nib.x, nib.y, strokeWidth * 4.4);
    glow.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
    glow.addColorStop(0.32, 'rgba(248, 206, 104, 0.52)');
    glow.addColorStop(1, 'rgba(248, 206, 104, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(nib.x, nib.y, strokeWidth * 4.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic crisp geometric nib
    const glow = ctx.createRadialGradient(nib.x, nib.y, 0, nib.x, nib.y, strokeWidth * 3.1);
    glow.addColorStop(0, nibColor);
    glow.addColorStop(0.45, rgba(rgb, 0.4));
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(nib.x, nib.y, strokeWidth * 3.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(nib.x, nib.y, strokeWidth * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
