import type { KolamPattern } from '../core/types';
import { drawKolamToCanvas, type RenderSettings } from './canvas';
import { ASPECT_PRESETS } from './layout';
import { renderAnimatedPatternSvg, renderPatternSvg } from './svg';

export function makeExportFilename(
  pattern: KolamPattern,
  ext: 'png' | 'svg' | 'webm',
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

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function downloadSvg(pattern: KolamPattern, settings: RenderSettings): void {
  const svg = renderPatternSvg(pattern, settings);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, makeExportFilename(pattern, 'svg'));
}

export function downloadAnimatedSvg(
  pattern: KolamPattern,
  settings: RenderSettings,
  speed = 1,
): void {
  const baseSec = Math.min(7.2, Math.max(2.6, 1.4 + pattern.geometry.totalLength * 0.026));
  const durationSec = Math.max(1.2, Math.min(10, baseSec / Math.max(0.25, speed)));
  const svg = renderAnimatedPatternSvg(pattern, settings, durationSec);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, makeExportFilename(pattern, 'svg', 'animated'));
}

export async function downloadPng(
  pattern: KolamPattern,
  settings: RenderSettings,
): Promise<{ width: number; height: number }> {
  const dims = ASPECT_PRESETS[settings.aspect ?? '1:1'];
  const canvas = document.createElement('canvas');
  canvas.width = dims.pngWidth;
  canvas.height = dims.pngHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create 2D canvas context for PNG export.');
  }
  if (settings.showCaption && typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts cleanly.
    }
  }
  drawKolamToCanvas(ctx, pattern, settings, 1, dims.pngWidth, dims.pngHeight);

  await new Promise<void>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('PNG export failed to generate image data.'));
        return;
      }
      triggerDownload(blob, makeExportFilename(pattern, 'png'));
      resolve();
    }, 'image/png');
  });

  return { width: dims.pngWidth, height: dims.pngHeight };
}

export function supportsWebmExport(): boolean {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return false;
  }
  const testCanvas = document.createElement('canvas');
  return typeof testCanvas.captureStream === 'function';
}

/**
 * Record the exact de Casteljau stroke-drawing animation into a standalone .webm video.
 */
export async function downloadWebm(
  pattern: KolamPattern,
  settings: RenderSettings,
  speed = 1,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  if (!supportsWebmExport()) {
    throw new Error('WebM video recording is not supported in this browser.');
  }

  const dims = ASPECT_PRESETS[settings.aspect ?? '1:1'];
  // Crisp 1080px-class video dimensions keeping recorder fast on phones and laptops.
  const scaleFactor = dims.logicalWidth >= dims.logicalHeight ? 1080 / dims.logicalWidth : 900 / dims.logicalWidth;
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
      // Ignore font wait failure
    }
  }

  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_500_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
  });

  const drawMs = Math.max(1600, Math.min(6000, (1400 + pattern.geometry.totalLength * 26) / Math.max(0.25, speed)));
  const holdMs = 900;
  const totalMs = drawMs + holdMs;

  drawKolamToCanvas(ctx, pattern, settings, 0, width, height);
  recorder.start();

  const start = performance.now();
  await new Promise<void>((resolve) => {
    const step = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / drawMs);
      drawKolamToCanvas(ctx, pattern, settings, p, width, height);
      onProgress?.(Math.min(1, elapsed / totalMs));
      if (elapsed >= totalMs) {
        resolve();
      } else {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  });

  recorder.stop();
  const blob = await donePromise;
  stream.getTracks().forEach((track) => track.stop());
  triggerDownload(blob, makeExportFilename(pattern, 'webm', 'animated'));
}
