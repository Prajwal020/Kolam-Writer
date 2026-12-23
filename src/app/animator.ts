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
  readonly destroy: () => void;
}

export function createAnimator(
  state: AppState,
  renderFrame: () => void,
  onPlaybackChange?: (playing: boolean) => void,
): Animator {
  let rafId: number | null = null;
  let lastFrameTime = 0;
  // Monotonic generation token guarantees stale rAF callbacks can never mutate a new pattern.
  let runToken = 0;

  function notifyPlaying(active: boolean): void {
    onPlaybackChange?.(active);
  }

  function cancelFrameOnly(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function stop(): void {
    runToken++;
    cancelFrameOnly();
    notifyPlaying(false);
  }

  function shouldRunInBackground(): boolean {
    return typeof document !== 'undefined' && document.hidden;
  }

  function scheduleNext(token: number): void {
    if (token !== runToken || shouldRunInBackground()) return;
    rafId = requestAnimationFrame((now) => tick(now, token));
  }

  function tick(now: number, token: number): void {
    if (token !== runToken) return;
    rafId = null;
    if (shouldRunInBackground()) return;

    const dt = lastFrameTime === 0 ? 16 : Math.min(64, now - lastFrameTime);
    lastFrameTime = now;

    if (state.currentPattern && state.mergeMode && state.mergeTimeline.length > 0) {
      state.mergeElapsedMs += dt * state.share.speed;
      const nextStep = Math.floor(state.mergeElapsedMs / MERGE_STEP_DURATION_MS);
      if (nextStep < state.mergeTimeline.length) {
        state.mergeStepIdx = nextStep;
        renderFrame();
        scheduleNext(token);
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
        scheduleNext(token);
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
      scheduleNext(token);
      return;
    }

    if (!state.currentPattern && !prefersReducedMotion()) {
      state.emptyPulse = (state.emptyPulse + dt / 4200) % 1;
      renderFrame();
      scheduleNext(token);
      return;
    }

    stop();
  }

  function handleVisibilityChange(): void {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      // Cancel pending frame without altering logical playback state so return is seamless.
      cancelFrameOnly();
      return;
    }
    const wantsRun =
      (state.currentPattern !== null && (state.isPlaying || state.mergeMode)) ||
      (state.currentPattern === null && !prefersReducedMotion());
    if (wantsRun && rafId === null) {
      lastFrameTime = 0;
      const token = ++runToken;
      scheduleNext(token);
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  function start(fromStart: boolean): void {
    stop();
    state.mergeMode = false;
    if (!state.currentPattern) {
      if (!prefersReducedMotion()) {
        lastFrameTime = 0;
        scheduleNext(runToken);
      }
      return;
    }
    if (fromStart || state.progress >= 1) state.progress = 0;
    state.isPlaying = true;
    lastFrameTime = 0;
    notifyPlaying(true);
    renderFrame();
    scheduleNext(runToken);
  }

  function replay(): void {
    if (!state.currentPattern) return;
    state.mergeMode = false;
    stop();
    state.progress = 0;
    state.isPlaying = true;
    lastFrameTime = 0;
    notifyPlaying(true);
    renderFrame();
    scheduleNext(runToken);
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
    scheduleNext(runToken);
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

  function destroy(): void {
    stop();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  }

  return {
    stop,
    start,
    replay,
    togglePlayPause,
    startMergeVisualizer,
    stopMergeVisualizer,
    scrubTo,
    destroy,
  };
}
