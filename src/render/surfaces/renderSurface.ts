import type { QualityPreset, SurfaceId } from '../../core/types';
import { fbm2D, hexToRgb, makeSeed, mixRgb, mulberry32, rgba, shiftRgb } from '../materials/prng';
import type { ThemePalette } from '../themes';
import { getSurface, qualityTextureScale } from './surfaces';

const SURFACE_CACHE_MAX = 6;
const surfaceCache = new Map<string, HTMLCanvasElement>();

function drawProceduralSurface(
  ctx: CanvasRenderingContext2D,
  surfaceId: SurfaceId,
  theme: ThemePalette,
  w: number,
  h: number,
  seed: number,
): void {
  const spec = getSurface(surfaceId);
  const rand = mulberry32(seed);

  // Base radial wash
  const grad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.44,
    Math.min(w, h) * 0.08,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.74,
  );
  const inner = surfaceId === 'theme' ? theme.floorBgInner : spec.bgInner;
  const outer = surfaceId === 'theme' ? theme.floorBg : spec.bgOuter;
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (surfaceId === 'theme') {
    // Exact v2 deterministic floor grain for classic visual parity
    ctx.fillStyle = theme.floorGrain;
    for (let i = 0; i < 420; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 0.6 + rand() * 1.4;
      ctx.fillRect(x, y, r, r);
    }
    return;
  }

  const baseRgb = hexToRgb(inner);
  const darkRgb = hexToRgb(outer);

  if (surfaceId === 'red-oxide' || surfaceId === 'terracotta') {
    // Soft hand-trowelled mottling + mineral micro-pores
    const blotches = surfaceId === 'terracotta' ? 42 : 28;
    for (let i = 0; i < blotches; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rad = (0.08 + rand() * 0.22) * Math.max(w, h);
      const tone = rand() > 0.48 ? shiftRgb(baseRgb, 18) : shiftRgb(darkRgb, -10);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, rgba(tone, surfaceId === 'terracotta' ? 0.1 : 0.07));
      g.addColorStop(1, rgba(tone, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // Fine trowel sheen arcs on red oxide
    if (surfaceId === 'red-oxide') {
      ctx.strokeStyle = rgba(shiftRgb(baseRgb, 48), 0.045);
      ctx.lineWidth = Math.max(2, w * 0.008);
      for (let i = 0; i < 18; i++) {
        const cx = rand() * w;
        const cy = rand() * h;
        const rx = w * (0.12 + rand() * 0.22);
        const start = rand() * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, rx, start, start + 0.55 + rand() * 0.55);
        ctx.stroke();
      }
    }
    // Earthy micro-specks
    const specks = surfaceId === 'terracotta' ? 1600 : 900;
    for (let i = 0; i < specks; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const sz = 0.6 + rand() * (surfaceId === 'terracotta' ? 2.1 : 1.4);
      const light = rand() > 0.55;
      ctx.fillStyle = light
        ? rgba({ r: 255, g: 232, b: 204 }, surfaceId === 'terracotta' ? 0.065 : 0.05)
        : rgba({ r: 30, g: 10, b: 6 }, surfaceId === 'terracotta' ? 0.11 : 0.075);
      ctx.fillRect(x, y, sz, sz);
    }
    return;
  }

  if (surfaceId === 'temple-stone' || surfaceId === 'dark-granite') {
    const isGranite = surfaceId === 'dark-granite';
    // Organic soft mineral clouding via radial gradients (no blocky grid tiles)
    const clouds = isGranite ? 36 : 44;
    for (let i = 0; i < clouds; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const rad = (0.09 + rand() * 0.22) * Math.max(w, h);
      const n = fbm2D(cx / w * 4, cy / h * 4, seed, 2);
      const light = n >= 0.5;
      const col = light ? { r: 215, g: 220, b: 228 } : { r: 8, g: 10, b: 14 };
      const alpha = isGranite ? (light ? 0.045 : 0.14) : (light ? 0.075 : 0.11);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, rgba(col, alpha));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    // Subtle slab border bevel for temple stone
    if (!isGranite) {
      ctx.strokeStyle = rgba({ r: 22, g: 24, b: 26 }, 0.22);
      ctx.lineWidth = Math.max(1, w * 0.004);
      ctx.strokeRect(w * 0.015, h * 0.015, w * 0.97, h * 0.97);
    }
    // Crystalline mica / granite flecks
    const flecks = isGranite ? 2200 : 1800;
    for (let i = 0; i < flecks; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const sz = 0.5 + rand() * 1.6;
      const pick = rand();
      if (pick > 0.86) {
        ctx.fillStyle = rgba({ r: 240, g: 235, b: 220 }, isGranite ? 0.22 : 0.13);
      } else if (pick > 0.45) {
        ctx.fillStyle = rgba({ r: 175, g: 180, b: 186 }, isGranite ? 0.08 : 0.1);
      } else {
        ctx.fillStyle = rgba({ r: 12, g: 14, b: 18 }, isGranite ? 0.25 : 0.14);
      }
      ctx.fillRect(x, y, sz, sz);
    }
    return;
  }

  if (surfaceId === 'chalkboard-slate') {
    // Soft horizontal eraser dust streaks
    for (let i = 0; i < 40; i++) {
      const y = rand() * h;
      const len = w * (0.25 + rand() * 0.65);
      const x = rand() * (w - len * 0.3);
      const band = Math.max(6, h * (0.018 + rand() * 0.04));
      ctx.fillStyle = rgba({ r: 228, g: 236, b: 240 }, 0.018 + rand() * 0.025);
      ctx.fillRect(x, y, len, band);
    }
    for (let i = 0; i < 950; i++) {
      ctx.fillStyle =
        rand() > 0.4
          ? rgba({ r: 225, g: 235, b: 240 }, 0.05)
          : rgba({ r: 10, g: 14, b: 18 }, 0.09);
      const sz = 0.7 + rand() * 1.4;
      ctx.fillRect(rand() * w, rand() * h, sz, sz);
    }
    return;
  }

  if (surfaceId === 'handmade-paper') {
    // Subtle cotton mottling
    for (let i = 0; i < 34; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rad = (0.08 + rand() * 0.18) * Math.max(w, h);
      const tone = rand() > 0.5 ? { r: 255, g: 251, b: 242 } : { r: 196, g: 175, b: 142 };
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, rgba(tone, 0.09));
      g.addColorStop(1, rgba(tone, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // Delicate cotton rag fibres
    ctx.lineCap = 'round';
    for (let i = 0; i < 420; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const ang = rand() * Math.PI * 2;
      const len = 5 + rand() * 18;
      ctx.strokeStyle =
        rand() > 0.45
          ? rgba({ r: 150, g: 122, b: 86 }, 0.085)
          : rgba({ r: 255, g: 252, b: 246 }, 0.25);
      ctx.lineWidth = 0.55 + rand() * 0.65;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + Math.cos(ang + 0.35) * len * 0.5,
        y + Math.sin(ang + 0.35) * len * 0.5,
        x + Math.cos(ang) * len,
        y + Math.sin(ang) * len,
      );
      ctx.stroke();
    }
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = rgba({ r: 122, g: 92, b: 62 }, 0.05 + rand() * 0.04);
      ctx.fillRect(rand() * w, rand() * h, 1, 1);
    }
    return;
  }

  if (surfaceId === 'sandstone') {
    // Sedimentary undulating bands
    const bandCount = 26;
    for (let i = 0; i < bandCount; i++) {
      const baseY = (i / bandCount) * h;
      const tone = mixRgb(baseRgb, darkRgb, (i % 3) * 0.32);
      ctx.strokeStyle = rgba(shiftRgb(tone, rand() > 0.5 ? 16 : -22), 0.14);
      ctx.lineWidth = Math.max(4, (h / bandCount) * (0.55 + rand() * 0.6));
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      const phase = rand() * Math.PI * 2;
      for (let x = 0; x <= w; x += Math.max(24, w / 24)) {
        const dy = Math.sin((x / w) * Math.PI * 3 + phase) * (h * 0.012);
        ctx.lineTo(x, baseY + dy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle =
        rand() > 0.5
          ? rgba({ r: 255, g: 244, b: 222 }, 0.12)
          : rgba({ r: 102, g: 64, b: 36 }, 0.09);
      const sz = 0.7 + rand() * 1.6;
      ctx.fillRect(rand() * w, rand() * h, sz, sz);
    }
    return;
  }

  if (surfaceId === 'warm-wood') {
    // Teak/sandalwood longitudinal grain lines
    const rings = 58;
    for (let i = 0; i < rings; i++) {
      const baseY = (i / rings) * h;
      const dark = i % 2 === 0;
      ctx.strokeStyle = dark
        ? rgba({ r: 34, g: 16, b: 8 }, 0.14 + rand() * 0.1)
        : rgba({ r: 186, g: 132, b: 88 }, 0.08 + rand() * 0.06);
      ctx.lineWidth = Math.max(0.9, (h / rings) * (0.35 + rand() * 0.45));
      const amp = h * (0.008 + rand() * 0.014);
      const freq = 1.6 + rand() * 1.8;
      const phase = rand() * Math.PI * 2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += Math.max(18, w / 28)) {
        const dy = Math.sin((x / w) * Math.PI * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, baseY + dy);
        else ctx.lineTo(x, baseY + dy);
      }
      ctx.stroke();
    }
    // Fine wood pores
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = rgba({ r: 24, g: 11, b: 5 }, 0.12);
      ctx.fillRect(rand() * w, rand() * h, 4 + rand() * 12, 0.9);
    }
    return;
  }

  if (surfaceId === 'indigo-textile') {
    // Warp and weft hand-loomed threads
    const step = Math.max(4, Math.round(Math.min(w, h) / 115));
    for (let y = 0; y < h; y += step) {
      ctx.fillStyle =
        (y / step) % 2 < 1
          ? rgba({ r: 226, g: 214, b: 196 }, 0.036)
          : rgba({ r: 8, g: 12, b: 26 }, 0.09);
      ctx.fillRect(0, y, w, Math.max(1, step * 0.45));
    }
    for (let x = 0; x < w; x += step) {
      ctx.fillStyle =
        (x / step) % 2 < 1
          ? rgba({ r: 220, g: 208, b: 188 }, 0.03)
          : rgba({ r: 8, g: 14, b: 30 }, 0.08);
      ctx.fillRect(x, 0, Math.max(1, step * 0.42), h);
    }
    // Soft natural indigo dye variation
    for (let i = 0; i < 20; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rad = (0.1 + rand() * 0.25) * Math.max(w, h);
      const tone = rand() > 0.5 ? { r: 58, g: 88, b: 148 } : { r: 10, g: 18, b: 40 };
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, rgba(tone, 0.09));
      g.addColorStop(1, rgba(tone, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
}

export function clearSurfaceCache(): void {
  surfaceCache.clear();
}

export function drawSurfaceBackground(
  ctx: CanvasRenderingContext2D,
  surfaceId: SurfaceId,
  theme: ThemePalette,
  logicalWidth: number,
  logicalHeight: number,
  quality: QualityPreset,
): void {
  const seed = makeSeed('kw-surface-v3', surfaceId, theme.id);

  // Offscreen caching only when running in a browser DOM environment
  if (typeof document === 'undefined' || surfaceId === 'theme') {
    drawProceduralSurface(ctx, surfaceId, theme, logicalWidth, logicalHeight, seed);
    return;
  }

  const texScale = qualityTextureScale(quality);
  const texW = Math.max(256, Math.min(1600, Math.round(logicalWidth * texScale)));
  const texH = Math.max(256, Math.min(1600, Math.round(logicalHeight * texScale)));
  const key = `${surfaceId}|${theme.id}|${texW}x${texH}`;

  let off = surfaceCache.get(key);
  if (!off) {
    off = document.createElement('canvas');
    off.width = texW;
    off.height = texH;
    const octx = off.getContext('2d');
    if (octx) {
      drawProceduralSurface(octx, surfaceId, theme, texW, texH, seed);
    }
    if (surfaceCache.size >= SURFACE_CACHE_MAX) {
      const oldest = surfaceCache.keys().next().value;
      if (oldest !== undefined) surfaceCache.delete(oldest);
    }
    surfaceCache.set(key, off);
  }

  ctx.drawImage(off, 0, 0, logicalWidth, logicalHeight);
}

/**
 * Resolve effective artwork colors for a theme + surface combination so light
 * surfaces (paper, sandstone) automatically retain strong readable contrast.
 */
export function resolveEffectivePalette(theme: ThemePalette, surfaceId: SurfaceId): ThemePalette {
  const spec = getSurface(surfaceId);
  if (surfaceId === 'theme') return theme;
  return {
    ...theme,
    isDark: spec.isDark,
    floorBg: spec.bgOuter,
    floorBgInner: spec.bgInner,
    stroke: spec.strokeOverride ?? theme.stroke,
    strokeHalo: spec.isDark ? 'rgba(250, 243, 228, 0.22)' : 'rgba(54, 24, 18, 0.14)',
    dot: spec.dotOverride ?? theme.dot,
    caption: spec.captionOverride ?? theme.caption,
    captionMuted: spec.captionMutedOverride ?? theme.captionMuted,
    borderPrimary: spec.borderPrimaryOverride ?? theme.borderPrimary,
    borderSecondary: spec.borderSecondaryOverride ?? theme.borderSecondary,
    borderFill: spec.isDark ? 'rgba(250, 243, 228, 0.14)' : 'rgba(110, 40, 29, 0.11)',
    loopPalette: spec.isDark
      ? [
          '#fff4df',
          '#ffd166',
          '#8be8cb',
          '#ffb3a7',
          '#a8d5ff',
          '#f7a8e1',
          '#c5f08f',
          '#ffbe76',
        ]
      : [
          '#8e1d22',
          '#b86209',
          '#186458',
          '#2e4682',
          '#7b2862',
          '#47661c',
          '#a63d20',
          '#1f617c',
        ],
  };
}
