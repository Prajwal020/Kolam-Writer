import { buildOneLineTimeline } from '../core';
import { MERGE_STEP_DURATION_MS } from './canvasInteraction';
import { durationMsForPattern, prefersReducedMotion, type AppState } from './state';

export interface Animator {
  readonly stop: () => void;
  readonly start: (fromStart: boolean) => void;
  readonly replay: () => void;
  readonly togglePlayPause: () => void;
  readonly startMergeVisualizer: () => void;
  readonly stopMergeVisualizer: () => void;
  readonly scrubTo: (fraction: number) => void;
}

export function createAnimator(state: AppState, renderFrame: () => void): Animator {
  let rafId: number | null = null;
  let lastFrameTime = 0;

  function stop(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function tick(now: number): void {
    const dt = lastFrameTime === 0 ? 16 : Math.min(64, now - lastFrameTime);
    lastFrameTime = now;

    if (state.currentPattern && state.mergeMode && state.mergeTimeline.length > 0) {
      state.mergeElapsedMs += dt * state.share.speed;
      const nextStep = Math.floor(state.mergeElapsedMs / MERGE_STEP_DURATION_MS);
      if (nextStep < state.mergeTimeline.length) {
        state.mergeStepIdx = nextStep;
        renderFrame();
        rafId = requestAnimationFrame(tick);
        return;
      }
      // Transition cleanly from the final merged 1-loop state into the stroke draw animation.
      state.mergeMode = false;
      state.mergeStepIdx = 0;
      state.mergeElapsedMs = 0;
      state.progress = prefersReducedMotion() ? 1 : 0;
      state.isPlaying = !prefersReducedMotion();
      renderFrame();
      if (state.isPlaying) {
        rafId = requestAnimationFrame(tick);
      } else {
        stop();
      }
      return;
    }

    if (state.currentPattern && state.isPlaying) {
      const duration = durationMsForPattern(state.currentPattern) / state.share.speed;
      state.progress = Math.min(1, state.progress + dt / duration);
      renderFrame();
      if (state.progress >= 1) {
        state.isPlaying = false;
        stop();
        renderFrame();
        return;
      }
      rafId = requestAnimationFrame(tick);
      return;
    }

    if (!state.currentPattern && !prefersReducedMotion()) {
      state.emptyPulse = (state.emptyPulse + dt / 4200) % 1;
      renderFrame();
      rafId = requestAnimationFrame(tick);
      return;
    }

    stop();
  }

  function start(fromStart: boolean): void {
    stop();
    state.mergeMode = false;
    if (!state.currentPattern) {
      if (!prefersReducedMotion()) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(tick);
      }
      return;
    }
    if (fromStart || state.progress >= 1) state.progress = 0;
    state.isPlaying = true;
    lastFrameTime = 0;
    renderFrame();
    rafId = requestAnimationFrame(tick);
  }

  function replay(): void {
    if (!state.currentPattern) return;
    state.mergeMode = false;
    stop();
    state.progress = 0;
    state.isPlaying = true;
    lastFrameTime = 0;
    renderFrame();
    rafId = requestAnimationFrame(tick);
  }

  function togglePlayPause(): void {
    if (!state.currentPattern) return;
    if (state.mergeMode) {
      state.mergeMode = false;
      stop();
      state.progress = 1;
      renderFrame();
      return;
    }
    if (state.isPlaying) {
      state.isPlaying = false;
      stop();
      renderFrame();
    } else {
      start(state.progress >= 1);
    }
  }

  function startMergeVisualizer(): void {
    const pattern = state.currentPattern;
    if (!pattern || pattern.flips.length === 0) return;
    state.mergeTimeline = buildOneLineTimeline(pattern.baseGrid, pattern.flips);
    state.mergeMode = true;
    state.mergeStepIdx = 0;
    state.mergeElapsedMs = 0;
    state.isPlaying = false;
    stop();
    lastFrameTime = 0;
    renderFrame();
    rafId = requestAnimationFrame(tick);
  }

  function stopMergeVisualizer(): void {
    state.mergeMode = false;
    stop();
    state.progress = 1;
    renderFrame();
  }

  function scrubTo(fraction: number): void {
    if (!state.currentPattern) return;
    state.mergeMode = false;
    state.isPlaying = false;
    stop();
    state.progress = fraction;
    renderFrame();
  }

  return {
    stop,
    start,
    replay,
    togglePlayPause,
    startMergeVisualizer,
    stopMergeVisualizer,
    scrubTo,
  };
}
