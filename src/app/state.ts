import {
  decodeShareHash,
  encodeShareHash,
  type KolamPattern,
  type MirrorPosition,
  type OneLineStepSnapshot,
  type ShareState,
  type ThemeId,
} from '../core';
import { getTheme } from '../render';

export interface AppError {
  readonly message: string;
  readonly hasJoiner: boolean;
}

export interface AppState {
  share: ShareState;
  currentPattern: KolamPattern | null;
  currentError: AppError | null;
  progress: number;
  isPlaying: boolean;
  emptyPulse: number;
  hoveredLoopId: number | null;
  lockedLoopId: number | null;
  highlightedPositions: readonly MirrorPosition[] | null;
  mergeMode: boolean;
  mergeTimeline: OneLineStepSnapshot[];
  mergeStepIdx: number;
  mergeElapsedMs: number;
}

export function createAppState(rawHash: string): AppState {
  return {
    share: decodeShareHash(rawHash),
    currentPattern: null,
    currentError: null,
    progress: 0,
    isPlaying: false,
    emptyPulse: 0,
    hoveredLoopId: null,
    lockedLoopId: null,
    highlightedPositions: null,
    mergeMode: false,
    mergeTimeline: [],
    mergeStepIdx: 0,
    mergeElapsedMs: 0,
  };
}

export function getActiveLoopHighlight(state: AppState): number | null {
  return state.lockedLoopId ?? state.hoveredLoopId;
}

export function durationMsForPattern(pattern: KolamPattern): number {
  return Math.min(7200, Math.max(2400, 1400 + pattern.geometry.totalLength * 26));
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function applyThemeToRoot(themeId: ThemeId): void {
  const t = getTheme(themeId);
  const root = document.documentElement.style;
  root.setProperty('--ui-bg', t.uiBg);
  root.setProperty('--ui-surface', t.uiSurface);
  root.setProperty('--ui-surface-alt', t.uiSurfaceAlt);
  root.setProperty('--ui-border', t.uiBorder);
  root.setProperty('--ui-text', t.uiText);
  root.setProperty('--ui-muted', t.uiMuted);
  root.setProperty('--ui-accent', t.uiAccent);
  root.setProperty('--ui-accent-text', t.uiAccentText);
  root.setProperty('--floor-bg', t.floorBg);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', t.floorBg);
}

export function createHashSyncer(): (share: ShareState) => void {
  let timer: number | null = null;
  return (share: ShareState) => {
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const hash = encodeShareHash(share);
      const next = hash ? `#${hash}` : window.location.pathname + window.location.search;
      window.history.replaceState(null, '', next);
      timer = null;
    }, 120);
  };
}
