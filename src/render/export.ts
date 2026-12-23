import type { KolamPattern } from '../core/types';
import { drawKolamToCanvas, type RenderSettings } from './canvas';
import { renderPatternSvg } from './svg';

export function makeExportFilename(pattern: KolamPattern, ext: 'png' | 'svg'): string {
  const safe = pattern.normalizedName
    .toLowerCase()
    .replace(/\+/g, '-')
    .replace(/[^a-z0-9\u0c80-\u0cff-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const mode = pattern.oneLine ? 'oneline' : pattern.symmetric ? 'sym' : 'direct';
  return `kolam-writer-${safe || 'pattern'}-${mode}.${ext}`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSvg(pattern: KolamPattern, settings: RenderSettings): void {
  const svg = renderPatternSvg(pattern, settings);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, makeExportFilename(pattern, 'svg'));
}

export async function downloadPng(
  pattern: KolamPattern,
  settings: RenderSettings,
  size = 1600,
): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create 2D canvas context for PNG export.');
  }
  // Ensure fonts (especially Noto Sans Kannada) are ready when caption is enabled.
  if (settings.showCaption && typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts cleanly.
    }
  }
  drawKolamToCanvas(ctx, pattern, settings, 1, size, size);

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
}
