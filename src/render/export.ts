import { embedSpecInSvg, type PatternSpec } from '../core/spec/patternSpec';
import type { ExportScope, KolamPattern } from '../core/types';
import { drawKolamToCanvas, type RenderSettings } from './canvas';
import { resolveAspectDimensions } from './layout';
import { buildRasterPdf } from './pdf';
import { renderAnimatedPatternSvg, renderPatternSvg } from './svg';

export type ResolutionPreset = 'standard' | 'hd' | 'print';

const WEBM_CODEC_CANDIDATES = [
  'video/webm;codecs=vp8',
  'video/webm;codecs=vp9',
  'video/webm',
] as const;

const MAX_EXPORT_EDGE = 4096;
const MAX_EXPORT_PIXELS = 16_000_000;

let activeWebmExport = false;

export interface ExportOptions {
  readonly scope?: ExportScope;
  readonly resolution?: ResolutionPreset;
  readonly embedSpec?: PatternSpec;
}

export function applyExportScope(settings: RenderSettings, scope: ExportScope = 'full'): RenderSettings {
  if (scope === 'artwork') {
    return {
      ...settings,
      border: 'none',
      showCaption: false,
      captionPosition: 'none',
      transparentBg: false,
    };
  }
  if (scope === 'captioned') {
    return {
      ...settings,
      border: 'none',
      showCaption: true,
      transparentBg: false,
    };
  }
  if (scope === 'transparent') {
    return {
      ...settings,
      border: 'none',
      showCaption: false,
      captionPosition: 'none',
      transparentBg: true,
    };
  }
  return { ...settings, transparentBg: false };
}

export function computeExportDimensions(
  settings: RenderSettings,
  resolution: ResolutionPreset = 'standard',
): { width: number; height: number } {
  const base = resolveAspectDimensions(
    settings.aspect ?? '1:1',
    settings.customWidth,
    settings.customHeight,
  );
  const mult = resolution === 'print' ? 1.85 : resolution === 'hd' ? 1.35 : 1;
  let width = Math.round(base.pngWidth * mult);
  let height = Math.round(base.pngHeight * mult);

  const edgeCap = Math.max(width, height);
  if (edgeCap > MAX_EXPORT_EDGE) {
    const s = MAX_EXPORT_EDGE / edgeCap;
    width = Math.round(width * s);
    height = Math.round(height * s);
  }
  const area = width * height;
  if (area > MAX_EXPORT_PIXELS) {
    const s = Math.sqrt(MAX_EXPORT_PIXELS / area);
    width = Math.round(width * s);
    height = Math.round(height * s);
  }
  return { width: Math.max(320, width), height: Math.max(320, height) };
}

export function makeExportFilename(
  pattern: KolamPattern,
  ext: 'png' | 'svg' | 'webm' | 'pdf' | 'json',
  suffix?: string,
): string {
  const safe = pattern.normalizedName
    .toLowerCase()
    .replace(/\+/g, '-')
    .replace(/[^a-z0-9\u0900-\u0cff-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const mode = pattern.oneLine ? 'oneline' : pattern.symmetryMode;
  const tag = suffix ? `-${suffix}` : '';
  return `kolam-writer-${safe || 'pattern'}-${mode}${tag}.${ext}`;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadSvg(
  pattern: KolamPattern,
  settings: RenderSettings,
  options: ExportOptions = {},
): void {
  const scoped = applyExportScope(settings, options.scope ?? 'full');
  const suffix = options.scope && options.scope !== 'full' ? options.scope : undefined;
  let svg = renderPatternSvg(pattern, scoped);
  if (options.embedSpec) {
    svg = embedSpecInSvg(svg, options.embedSpec);
  }
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, makeExportFilename(pattern, 'svg', suffix));
}

export function downloadAnimatedSvg(
  pattern: KolamPattern,
  settings: RenderSettings,
  speed = 1,
  options: ExportOptions = {},
): void {
  const scoped = applyExportScope(settings, options.scope ?? 'full');
  const baseSec = Math.min(7.2, Math.max(2.6, 1.4 + pattern.geometry.totalLength * 0.026));
  const durationSec = Math.max(1.2, Math.min(10, baseSec / Math.max(0.25, speed)));
  const svg = renderAnimatedPatternSvg(pattern, scoped, durationSec);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const suffix =
    options.scope && options.scope !== 'full' ? `${options.scope}-animated` : 'animated';
  triggerDownload(blob, makeExportFilename(pattern, 'svg', suffix));
}

export async function downloadPng(
  pattern: KolamPattern,
  settings: RenderSettings,
  options: ExportOptions = {},
): Promise<{ width: number; height: number }> {
  const scope = options.scope ?? 'full';
  const scoped: RenderSettings = {
    ...applyExportScope(settings, scope),
    quality: options.resolution === 'print' || options.resolution === 'hd' ? 'export' : (settings.quality ?? 'balanced'),
  };
  const dims = computeExportDimensions(scoped, options.resolution ?? 'standard');
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create 2D canvas context for PNG export.');
  }
  if (scoped.showCaption && typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts cleanly.
    }
  }
  drawKolamToCanvas(ctx, pattern, scoped, 1, dims.width, dims.height);

  const suffixParts: string[] = [];
  if (scope !== 'full') suffixParts.push(scope);
  if (options.resolution && options.resolution !== 'standard') suffixParts.push(options.resolution);
  const suffix = suffixParts.length > 0 ? suffixParts.join('-') : undefined;

  await new Promise<void>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('PNG export failed to generate image data.'));
        return;
      }
      triggerDownload(blob, makeExportFilename(pattern, 'png', suffix));
      resolve();
    }, 'image/png');
  });

  return dims;
}

export async function downloadPdf(
  pattern: KolamPattern,
  settings: RenderSettings,
  options: ExportOptions = {},
): Promise<{ width: number; height: number }> {
  const scope = options.scope === 'transparent' ? 'artwork' : (options.scope ?? 'full');
  const scoped: RenderSettings = {
    ...applyExportScope(settings, scope),
    quality: 'export',
    transparentBg: false,
  };
  const dims = computeExportDimensions(scoped, options.resolution ?? 'print');
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create 2D canvas context for PDF export.');

  if (scoped.showCaption && typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Fallback gracefully
    }
  }
  drawKolamToCanvas(ctx, pattern, scoped, 1, dims.width, dims.height);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const base64 = dataUrl.split(',')[1] ?? '';
  const binStr = atob(base64);
  const jpegBytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    jpegBytes[i] = binStr.charCodeAt(i);
  }

  const isA4 = scoped.aspect === 'a4';
  const pdfBytes = buildRasterPdf({
    jpegBytes,
    pixelWidth: dims.width,
    pixelHeight: dims.height,
    title: `Kolam Writer - ${pattern.normalizedName}`,
    pageWidthPt: isA4 ? 595.28 : undefined,
    pageHeightPt: isA4 ? 841.89 : undefined,
  });

  const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
  triggerDownload(blob, makeExportFilename(pattern, 'pdf', scope === 'full' ? 'print' : `${scope}-print`));
  return dims;
}

export function getSupportedWebmMimeType(): string | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return null;
  }
  if (typeof MediaRecorder.isTypeSupported !== 'function') {
    return 'video/webm';
  }
  for (const candidate of WEBM_CODEC_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function supportsWebmExport(): boolean {
  if (getSupportedWebmMimeType() === null) {
    return false;
  }
  if (typeof document === 'undefined') {
    return false;
  }
  const testCanvas = document.createElement('canvas');
  return typeof testCanvas.captureStream === 'function';
}

export function isWebmExportInProgress(): boolean {
  return activeWebmExport;
}

/**
 * Record the exact de Casteljau stroke-drawing animation into a standalone .webm video.
 * Guards against overlapping exports and guarantees stream tracks are always released.
 */
export async function downloadWebm(
  pattern: KolamPattern,
  settings: RenderSettings,
  speed = 1,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  if (activeWebmExport) {
    throw new Error('A video export is already in progress.');
  }
  const mimeType = getSupportedWebmMimeType();
  if (!mimeType || !supportsWebmExport()) {
    throw new Error('WebM video recording is not supported in this browser.');
  }

  activeWebmExport = true;
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let frameHandle: number | null = null;

  try {
    const dims = resolveAspectDimensions(
      settings.aspect ?? '1:1',
      settings.customWidth,
      settings.customHeight,
    );
    const scaleFactor =
      dims.logicalWidth >= dims.logicalHeight ? 1080 / dims.logicalWidth : 900 / dims.logicalWidth;
    const width = Math.round((dims.logicalWidth * scaleFactor) / 2) * 2;
    const height = Math.round((dims.logicalHeight * scaleFactor) / 2) * 2;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create 2D canvas context.');

    if (settings.showCaption && typeof document !== 'undefined' && 'fonts' in document) {
      try {
        await document.fonts.ready;
      } catch {
        // Proceed cleanly with available fonts.
      }
    }

    stream = canvas.captureStream(30);
    const videoTrack = stream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined;
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<Blob>((resolve, reject) => {
      recorder!.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder!.onerror = () => reject(new Error('MediaRecorder encountered an error during export.'));
    });

    const drawMs = Math.max(
      1600,
      Math.min(6000, (1400 + pattern.geometry.totalLength * 26) / Math.max(0.25, speed)),
    );
    const holdMs = 900;
    const totalMs = drawMs + holdMs;

    drawKolamToCanvas(ctx, pattern, settings, 0, width, height);
    recorder.start(200);
    videoTrack?.requestFrame?.();

    const start = performance.now();
    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        const elapsed = now - start;
        const p = Math.min(1, elapsed / drawMs);
        drawKolamToCanvas(ctx, pattern, settings, p, width, height);
        videoTrack?.requestFrame?.();
        onProgress?.(Math.min(1, elapsed / totalMs));
        if (elapsed >= totalMs) {
          resolve();
        } else {
          frameHandle = requestAnimationFrame(step);
        }
      };
      frameHandle = requestAnimationFrame(step);
    });

    if (recorder.state !== 'inactive') {
      if (typeof recorder.requestData === 'function') {
        recorder.requestData();
      }
      recorder.stop();
    }
    const blob = await donePromise;
    if (blob.size < 1024) {
      throw new Error('Video encoder produced an empty file in this browser.');
    }
    triggerDownload(blob, makeExportFilename(pattern, 'webm', 'animated'));
  } finally {
    if (frameHandle !== null) {
      cancelAnimationFrame(frameHandle);
    }
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore stop errors during cleanup.
      }
    }
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    activeWebmExport = false;
  }
}
