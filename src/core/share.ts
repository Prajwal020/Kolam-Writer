import { clamp } from './math';
import type { AspectPreset, BorderStyle, SymmetryMode, ThemeId, UiLang } from './types';

export interface ShareState {
  readonly name: string;
  readonly partnerName: string;
  readonly combineMode: boolean;
  /** Legacy boolean kept synced with symmetryMode !== 'none'. */
  readonly symmetric: boolean;
  readonly symmetryMode: SymmetryMode;
  readonly oneLine: boolean;
  readonly border: BorderStyle;
  readonly theme: ThemeId;
  readonly aspect: AspectPreset;
  readonly occasion: string;
  readonly lang: UiLang;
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
  symmetryMode: 'd2',
  oneLine: false,
  border: 'lotus',
  theme: 'rice-red',
  aspect: '1:1',
  occasion: '',
  lang: 'en',
  colorLoops: false,
  showDots: true,
  showMirrors: false,
  showCaption: true,
  speed: 1,
};

const VALID_BORDERS = new Set<BorderStyle>(['none', 'lotus', 'peacock', 'diya', 'mango']);
const VALID_THEMES = new Set<ThemeId>([
  'rice-red',
  'slate-chalk',
  'turmeric-kumkum',
  'indigo-ivory',
  'forest-sandal',
]);
const VALID_SYMMETRY = new Set<SymmetryMode>(['d2', 'c4', 'd4', 'none']);
const VALID_ASPECTS = new Set<AspectPreset>(['1:1', '4:5', '16:9']);

function parseBool(value: string | null, fallback: boolean): boolean {
  if (value === '1' || value === 'true') return true;
  if (value === '0' || value === 'false') return false;
  return fallback;
}

/**
 * Serialize app state into a compact, UTF-8 safe URL hash fragment (without leading '#').
 * Backward-compatible with v1 share URLs (`n`, `b`, `pair`, `sym=0`, `line`, `br`, `th`, etc.).
 */
export function encodeShareHash(state: ShareState): string {
  const params = new URLSearchParams();
  const trimmedName = state.name.trim();
  const trimmedPartner = state.partnerName.trim();
  const trimmedOccasion = state.occasion.trim().slice(0, 48);

  if (trimmedName.length > 0) params.set('n', trimmedName);
  if (state.combineMode) {
    params.set('pair', '1');
    if (trimmedPartner.length > 0) params.set('b', trimmedPartner);
  }
  if (state.symmetryMode === 'none') {
    params.set('sym', '0');
  } else if (state.symmetryMode !== DEFAULT_SHARE_STATE.symmetryMode) {
    params.set('sm', state.symmetryMode);
  }
  if (state.oneLine) params.set('line', '1');
  if (state.border !== DEFAULT_SHARE_STATE.border) params.set('br', state.border);
  if (state.theme !== DEFAULT_SHARE_STATE.theme) params.set('th', state.theme);
  if (state.aspect !== DEFAULT_SHARE_STATE.aspect) params.set('ar', state.aspect);
  if (trimmedOccasion.length > 0) params.set('occ', trimmedOccasion);
  if (state.lang !== DEFAULT_SHARE_STATE.lang) params.set('lang', state.lang);
  if (state.colorLoops) params.set('cl', '1');
  if (!state.showDots) params.set('dots', '0');
  if (state.showMirrors) params.set('mir', '1');
  if (!state.showCaption) params.set('cap', '0');
  const clampedSpeed = Math.round(clamp(state.speed, 0.25, 4) * 100) / 100;
  if (clampedSpeed !== DEFAULT_SHARE_STATE.speed) params.set('sp', String(clampedSpeed));

  return params.toString();
}

/**
 * Parse a URL hash fragment safely, falling back to defaults for missing or invalid fields.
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
  const aspectRaw = params.get('ar') as AspectPreset | null;
  const smRaw = params.get('sm') as SymmetryMode | null;
  const langRaw = params.get('lang');
  const speedRaw = params.get('sp');
  const parsedSpeed = speedRaw !== null ? Number(speedRaw) : NaN;
  const speed = Number.isFinite(parsedSpeed) ? clamp(parsedSpeed, 0.25, 4) : DEFAULT_SHARE_STATE.speed;

  const legacySym = parseBool(params.get('sym'), true);
  const symmetryMode: SymmetryMode =
    smRaw && VALID_SYMMETRY.has(smRaw)
      ? smRaw
      : legacySym
        ? DEFAULT_SHARE_STATE.symmetryMode
        : 'none';

  const combineMode = parseBool(params.get('pair'), DEFAULT_SHARE_STATE.combineMode) || params.has('b');

  return {
    name: params.get('n') ?? '',
    partnerName: params.get('b') ?? '',
    combineMode,
    symmetric: symmetryMode !== 'none',
    symmetryMode,
    oneLine: parseBool(params.get('line'), DEFAULT_SHARE_STATE.oneLine),
    border: borderRaw && VALID_BORDERS.has(borderRaw) ? borderRaw : DEFAULT_SHARE_STATE.border,
    theme: themeRaw && VALID_THEMES.has(themeRaw) ? themeRaw : DEFAULT_SHARE_STATE.theme,
    aspect: aspectRaw && VALID_ASPECTS.has(aspectRaw) ? aspectRaw : DEFAULT_SHARE_STATE.aspect,
    occasion: (params.get('occ') ?? '').slice(0, 48),
    lang: langRaw === 'kn' ? 'kn' : 'en',
    colorLoops: parseBool(params.get('cl'), DEFAULT_SHARE_STATE.colorLoops),
    showDots: parseBool(params.get('dots'), DEFAULT_SHARE_STATE.showDots),
    showMirrors: parseBool(params.get('mir'), DEFAULT_SHARE_STATE.showMirrors),
    showCaption: parseBool(params.get('cap'), DEFAULT_SHARE_STATE.showCaption),
    speed,
  };
}
