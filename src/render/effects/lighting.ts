import type { MaterialId, SurfaceId } from '../../core/types';
import { getSurface } from '../surfaces/surfaces';

/**
 * Subtle directional studio lighting + edge vignette that gives tactile surfaces
 * and embossed materials gentle physical depth without distracting from the curves.
 */
export function drawLightingOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  surfaceId: SurfaceId,
  materialId: MaterialId,
): void {
  const spec = getSurface(surfaceId);
  const strength =
    spec.lightingStrength + (materialId === 'gold-foil' ? 0.14 : materialId === 'rice-flour' ? 0.05 : 0);
  if (strength <= 0.01) return;

  ctx.save();
  // Warm directional highlight from upper-left
  const keyLight = ctx.createRadialGradient(
    width * 0.24,
    height * 0.18,
    0,
    width * 0.28,
    height * 0.24,
    Math.max(width, height) * 0.78,
  );
  keyLight.addColorStop(0, `rgba(255, 245, 224, ${(strength * (spec.isDark ? 0.24 : 0.36)).toFixed(3)})`);
  keyLight.addColorStop(0.55, 'rgba(255, 245, 224, 0)');
  keyLight.addColorStop(1, `rgba(18, 10, 8, ${(strength * (spec.isDark ? 0.38 : 0.2)).toFixed(3)})`);
  ctx.fillStyle = keyLight;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
