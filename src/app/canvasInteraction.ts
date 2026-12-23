import { resolveV3Settings, type KolamPattern } from '../core';
import {
  computeLayout,
  drawEmptyPreviewCanvas,
  drawKolamToCanvas,
  findClosestLoop,
  resolveAspectDimensions,
  type RenderSettings,
} from '../render';
import { getUiStrings } from '../ui/i18n';
import { getActiveLoopHighlight, type AppState } from './state';
import type { AppRefs } from './template';

export const MERGE_STEP_DURATION_MS = 1150;

export interface CanvasView {
  readonly syncAspectClass: () => void;
  readonly getRenderSettings: (overrides?: Partial<RenderSettings>) => RenderSettings;
  readonly renderFrame: () => void;
  readonly bindInteractions: () => void;
}

export function createCanvasView(refs: AppRefs, state: AppState): CanvasView {
  function syncAspectClass(): void {
    const v3 = resolveV3Settings(state.share);
    const dims = resolveAspectDimensions(state.share.aspect, v3.customWidth, v3.customHeight);
    refs.canvasFrame.style.aspectRatio = `${dims.logicalWidth} / ${dims.logicalHeight}`;
    const isPortrait = dims.logicalHeight > dims.logicalWidth * 1.1;
    const isTall = dims.logicalHeight > dims.logicalWidth * 1.5;
    const isWide = dims.logicalWidth > dims.logicalHeight * 1.3;
    refs.canvasFrame.classList.toggle('aspect-4-5', state.share.aspect === '4:5' || (isPortrait && !isTall));
    refs.canvasFrame.classList.toggle('aspect-9-16', state.share.aspect === '9:16' || isTall);
    refs.canvasFrame.classList.toggle('aspect-16-9', state.share.aspect === '16:9' || isWide);
  }

  function resizeCanvas(): void {
    const v3 = resolveV3Settings(state.share);
    const dims = resolveAspectDimensions(state.share.aspect, v3.customWidth, v3.customHeight);
    const rect = refs.canvasFrame.getBoundingClientRect();
    if (rect.width <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(240, Math.round(rect.width * dpr));
    const targetH = Math.max(180, Math.round((targetW * dims.logicalHeight) / dims.logicalWidth));
    if (refs.canvas.width !== targetW || refs.canvas.height !== targetH) {
      refs.canvas.width = targetW;
      refs.canvas.height = targetH;
    }
  }

  function getRenderSettings(overrides?: Partial<RenderSettings>): RenderSettings {
    const v3 = resolveV3Settings(state.share);
    return {
      border: state.share.border,
      theme: state.share.theme,
      aspect: state.share.aspect,
      occasion: state.share.occasion,
      colorLoops: state.share.colorLoops,
      showDots: state.share.showDots,
      showMirrors: state.share.showMirrors,
      showCaption: state.share.showCaption,
      highlightedLoopId: getActiveLoopHighlight(state),
      highlightedPositions: state.highlightedPositions,
      material: v3.material,
      surface: v3.surface,
      particleDensity: v3.particleDensity,
      quality: v3.quality,
      animationStyle: v3.animationStyle,
      captionPosition: v3.captionPosition,
      typography: v3.typography,
      sender: v3.sender,
      message: v3.message,
      customWidth: v3.customWidth,
      customHeight: v3.customHeight,
      ...overrides,
    };
  }

  function updateTooltip(): void {
    const pattern = state.currentPattern;
    if (!pattern || state.mergeMode) {
      refs.loopTooltip.hidden = true;
      return;
    }
    const id = getActiveLoopHighlight(state);
    if (id === null) {
      refs.loopTooltip.hidden = true;
      return;
    }
    const loop = pattern.geometry.loops.find((l) => l.id === id);
    if (!loop) {
      refs.loopTooltip.hidden = true;
      return;
    }
    const lockNote = state.lockedLoopId === id ? ' · pinned (click to clear)' : '';
    refs.loopTooltip.textContent = `Loop ${id + 1} of ${pattern.loopCount} · ${loop.segments.length} segments${lockNote}`;
    refs.loopTooltip.hidden = false;
  }

  function renderFrame(): void {
    syncAspectClass();
    resizeCanvas();
    const t = getUiStrings(state.share.lang);
    const pattern = state.currentPattern;

    if (pattern && state.mergeMode && state.mergeTimeline.length > 0) {
      const snap = state.mergeTimeline[Math.min(state.mergeStepIdx, state.mergeTimeline.length - 1)]!;
      const pulse = (state.mergeElapsedMs % MERGE_STEP_DURATION_MS) / MERGE_STEP_DURATION_MS;
      const previewPattern: KolamPattern = {
        ...pattern,
        grid: snap.grid,
        trace: snap.trace,
        geometry: snap.geometry,
        loopCount: snap.loopCount,
      };
      drawKolamToCanvas(
        refs.ctx,
        previewPattern,
        getRenderSettings({
          colorLoops: true,
          showMirrors: true,
          highlightedLoopId: null,
          mergeHighlightPulse: snap.flippedSites.length > 0 ? pulse : null,
        }),
        1,
        refs.canvas.width,
        refs.canvas.height,
      );
      refs.mergeStatus.hidden = false;
      refs.mergeStatus.textContent =
        snap.stepIndex === 0
          ? `Start: ${snap.loopCount} loops`
          : `Step ${snap.stepIndex}/${state.mergeTimeline.length - 1} (${snap.stepSymmetry}) → ${snap.loopCount} ${snap.loopCount === 1 ? 'loop' : 'loops'}`;
      refs.mergeToggleBtn.textContent = t.stopMerge;
    } else if (pattern) {
      drawKolamToCanvas(
        refs.ctx,
        pattern,
        getRenderSettings(),
        state.progress,
        refs.canvas.width,
        refs.canvas.height,
      );
      refs.canvas.setAttribute(
        'aria-label',
        `Kolam-inspired mirror curve for ${pattern.normalizedName}, ${pattern.rows} by ${pattern.cols} dots, ${pattern.loopCount} loop${pattern.loopCount === 1 ? '' : 's'}`,
      );
      refs.mergeStatus.hidden = true;
      refs.mergeToggleBtn.textContent = t.watchMerge;
    } else {
      const v3 = resolveV3Settings(state.share);
      drawEmptyPreviewCanvas(
        refs.ctx,
        {
          border: state.share.border,
          theme: state.share.theme,
          aspect: state.share.aspect,
          surface: v3.surface,
          quality: v3.quality,
        },
        refs.canvas.width,
        refs.canvas.height,
        state.emptyPulse,
      );
      refs.canvas.setAttribute('aria-label', 'Empty dot grid waiting for a name');
      refs.mergeStatus.hidden = true;
    }

    updateTooltip();

    const pct = Math.round(state.progress * 100);
    refs.scrubSlider.value = String(Math.round(state.progress * 1000));
    refs.progressLabel.textContent = `${pct}%`;
    refs.playPauseBtn.textContent = state.isPlaying ? t.pause : t.play;
    refs.playPauseBtn.setAttribute('aria-label', state.isPlaying ? t.pause : t.play);
  }

  function clientToGridCoords(
    clientX: number,
    clientY: number,
    checkBounds: boolean,
  ): { gx: number; gy: number } | null {
    const pattern = state.currentPattern;
    if (!pattern || state.mergeMode || state.progress < 0.99) return null;
    const rect = refs.canvas.getBoundingClientRect();
    const v3 = resolveV3Settings(state.share);
    const layout = computeLayout(
      pattern,
      state.share.border,
      state.share.showCaption,
      state.share.aspect,
      state.share.occasion,
      {
        captionPosition: v3.captionPosition,
        typography: v3.typography,
        sender: v3.sender,
        message: v3.message,
        customWidth: v3.customWidth,
        customHeight: v3.customHeight,
      },
    );
    const lx = ((clientX - rect.left) / rect.width) * layout.width;
    const ly = ((clientY - rect.top) / rect.height) * layout.height;
    const gx = (lx - layout.patternRect.x) / layout.scale;
    const gy = (ly - layout.patternRect.y) / layout.scale;
    if (
      checkBounds &&
      (gx < -0.5 || gy < -0.5 || gx > pattern.geometry.width + 0.5 || gy > pattern.geometry.height + 0.5)
    ) {
      return null;
    }
    return { gx, gy };
  }

  function bindInteractions(): void {
    refs.canvas.addEventListener('pointermove', (ev) => {
      const coords = clientToGridCoords(ev.clientX, ev.clientY, true);
      if (!coords || !state.currentPattern) {
        if (state.hoveredLoopId !== null) {
          state.hoveredLoopId = null;
          renderFrame();
        }
        return;
      }
      const hit = findClosestLoop(state.currentPattern.geometry, coords.gx, coords.gy, 0.6);
      const nextId = hit ? hit.loopId : null;
      if (nextId !== state.hoveredLoopId) {
        state.hoveredLoopId = nextId;
        renderFrame();
      }
    });

    refs.canvas.addEventListener('pointerleave', () => {
      if (state.hoveredLoopId !== null) {
        state.hoveredLoopId = null;
        renderFrame();
      }
    });

    refs.canvas.addEventListener('click', (ev) => {
      const coords = clientToGridCoords(ev.clientX, ev.clientY, false);
      if (!coords || !state.currentPattern) return;
      const hit = findClosestLoop(state.currentPattern.geometry, coords.gx, coords.gy, 0.6);
      state.lockedLoopId = hit && state.lockedLoopId !== hit.loopId ? hit.loopId : null;
      renderFrame();
    });

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => renderFrame());
      ro.observe(refs.canvasFrame);
    } else {
      window.addEventListener('resize', renderFrame);
    }
  }

  return { syncAspectClass, getRenderSettings, renderFrame, bindInteractions };
}
