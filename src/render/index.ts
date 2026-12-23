export { THEMES, THEME_LIST, getTheme } from './themes';
export type { ThemePalette } from './themes';
export {
  computeLayout,
  resolveAspectDimensions,
  getDisplayFontFamily,
  wrapCaptionText,
  ASPECT_PRESETS,
} from './layout';
export type { LayoutPlan, LayoutExtras, RenderRect, AspectDimensions } from './layout';
export { buildBorderShapes } from './borders';
export type { BorderShape } from './borders';
export { splitCubicBezierPrefix, sliceLoopsByProgress, loopSegmentsToSvgPath } from './bezier';
export { findClosestLoop } from './hitTest';
export type { LoopHit } from './hitTest';
export { drawKolamToCanvas, drawEmptyPreviewCanvas, formatSubtitle } from './canvas';
export type { RenderSettings } from './canvas';
export { renderPatternSvg, renderAnimatedPatternSvg } from './svg';
export type { SvgExportOptions } from './svg';
export { buildRasterPdf } from './pdf';
export type { PdfOptions } from './pdf';
export {
  MATERIALS,
  MATERIAL_LIST,
  ANIMATION_STYLES,
  getMaterial,
} from './materials/materials';
export type { MaterialSpec, AnimationStyleSpec } from './materials/materials';
export { hashString, makeSeed, mulberry32, valueNoise2D, fbm2D } from './materials/prng';
export {
  SURFACES,
  SURFACE_LIST,
  getSurface,
  qualityTextureScale,
  qualityParticleMultiplier,
} from './surfaces/surfaces';
export type { SurfaceSpec } from './surfaces/surfaces';
export { clearSurfaceCache, resolveEffectivePalette } from './surfaces/renderSurface';
export {
  makeExportFilename,
  applyExportScope,
  computeExportDimensions,
  triggerDownload,
  downloadSvg,
  downloadAnimatedSvg,
  downloadPng,
  downloadPdf,
  downloadWebm,
  supportsWebmExport,
  getSupportedWebmMimeType,
  isWebmExportInProgress,
} from './export';
export type { ExportOptions, ResolutionPreset } from './export';
