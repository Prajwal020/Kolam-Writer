import { clamp } from './math';
import type { BorderStyle, ThemeId } from './types';

export interface ShareState {
  readonly name: string;
  readonly partnerName: string;
  readonly combineMode: boolean;
  readonly symmetric: boolean;
  readonly oneLine: boolean;
  readonly border: BorderStyle;
  readonly theme: ThemeId;
  readonly colorLoops: boolean;
  readonly showDots: boolean;
  readonly showMirrors: boolean;
  readonly showCaption: boolean;
  readonly speed: number;
}

export const DEFAULT_SHARE_STATE: ShareState = {
  name: '',
  partnerName: '',
  combineMode: false,
  symmetric: true,
  oneLine: false,
  border: 'lotus',
  theme: 'rice-red',
  colorLoops: false,
  showDots: true,
  showMirrors: false,
  showCaption: true,
  speed: 1,
};

const VALID_BORDERS = new Set<BorderStyle>(['none', 'lotus', 'peacock']);
const VALID_THEMES = new Set<ThemeId>([
  'rice-red',
  'slate-chalk',
  'turmeric-kumkum',
  'indigo-ivory',
  'forest-sandal',
]);

function parseBool(value: string | null, fallback: boolean): boolean {
  if (value === '1' || value === 'true') return true;
  if (value === '0' || value === 'false') return false;
  return fallback;
}

/**
 * Serialize app state into a compact, UTF-8 safe URL hash fragment (without leading '#').
 * Only non-default flags are written so shared links stay short and readable.
 */
export function encodeShareHash(state: ShareState): string {
  const params = new URLSearchParams();
  const trimmedName = state.name.trim();
  const trimmedPartner = state.partnerName.trim();

  if (trimmedName.length > 0) params.set('n', trimmedName);
  if (state.combineMode) {
    params.set('pair', '1');
    if (trimmedPartner.length > 0) params.set('b', trimmedPartner);
  }
  if (!state.symmetric) params.set('sym', '0');
  if (state.oneLine) params.set('line', '1');
  if (state.border !== DEFAULT_SHARE_STATE.border) params.set('br', state.border);
  if (state.theme !== DEFAULT_SHARE_STATE.theme) params.set('th', state.theme);
  if (state.colorLoops) params.set('cl', '1');
  if (!state.showDots) params.set('dots', '0');
  if (state.showMirrors) params.set('mir', '1');
  if (!state.showCaption) params.set('cap', '0');
  const clampedSpeed = Math.round(clamp(state.speed, 0.25, 4) * 100) / 100;
  if (clampedSpeed !== DEFAULT_SHARE_STATE.speed) params.set('sp', String(clampedSpeed));

  return params.toString();
}

/**
 * Parse a URL hash fragment (with or without leading '#') safely, falling back to
 * defaults for missing or invalid fields. Never throws on malformed input.
 */
export function decodeShareHash(rawHash: string): ShareState {
  const cleaned = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  if (!cleaned) return { ...DEFAULT_SHARE_STATE };

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(cleaned);
  } catch {
    return { ...DEFAULT_SHARE_STATE };
  }

  const borderRaw = params.get('br') as BorderStyle | null;
  const themeRaw = params.get('th') as ThemeId | null;
  const speedRaw = params.get('sp');
  const parsedSpeed = speedRaw !== null ? Number(speedRaw) : NaN;
  const speed = Number.isFinite(parsedSpeed) ? clamp(parsedSpeed, 0.25, 4) : DEFAULT_SHARE_STATE.speed;

  const combineMode = parseBool(params.get('pair'), DEFAULT_SHARE_STATE.combineMode) || params.has('b');

  return {
    name: params.get('n') ?? '',
    partnerName: params.get('b') ?? '',
    combineMode,
    symmetric: parseBool(params.get('sym'), DEFAULT_SHARE_STATE.symmetric),
    oneLine: parseBool(params.get('line'), DEFAULT_SHARE_STATE.oneLine),
    border: borderRaw && VALID_BORDERS.has(borderRaw) ? borderRaw : DEFAULT_SHARE_STATE.border,
    theme: themeRaw && VALID_THEMES.has(themeRaw) ? themeRaw : DEFAULT_SHARE_STATE.theme,
    colorLoops: parseBool(params.get('cl'), DEFAULT_SHARE_STATE.colorLoops),
    showDots: parseBool(params.get('dots'), DEFAULT_SHARE_STATE.showDots),
    showMirrors: parseBool(params.get('mir'), DEFAULT_SHARE_STATE.showMirrors),
    showCaption: parseBool(params.get('cap'), DEFAULT_SHARE_STATE.showCaption),
    speed,
  };
}
