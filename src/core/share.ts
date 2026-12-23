import { clamp } from './math';
import type {
  AnimationStyle,
  AspectPreset,
  BorderStyle,
  CaptionPosition,
  MaterialId,
  QualityPreset,
  SoundPreset,
  SurfaceId,
  SymmetryMode,
  ThemeId,
  TypographyId,
  UiLang,
} from './types';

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
  // V3.0 optional fields — omitted when at default so v1/v2 share hashes stay identical.
  readonly material?: MaterialId;
  readonly surface?: SurfaceId;
  readonly particleDensity?: number;
  readonly quality?: QualityPreset;
  readonly animationStyle?: AnimationStyle;
  readonly captionPosition?: CaptionPosition;
  readonly typography?: TypographyId;
  readonly sender?: string;
  readonly message?: string;
  readonly customWidth?: number;
  readonly customHeight?: number;
  readonly soundPreset?: SoundPreset;
  readonly presentMode?: boolean;
}

export interface ResolvedShareSettings {
  readonly material: MaterialId;
  readonly surface: SurfaceId;
  readonly particleDensity: number;
  readonly quality: QualityPreset;
  readonly animationStyle: AnimationStyle;
  readonly captionPosition: CaptionPosition;
  readonly typography: TypographyId;
  readonly sender: string;
  readonly message: string;
  readonly customWidth: number;
  readonly customHeight: number;
  readonly soundPreset: SoundPreset;
  readonly presentMode: boolean;
}

export const V3_DEFAULTS: ResolvedShareSettings = {
  material: 'vector',
  surface: 'theme',
  particleDensity: 1,
  quality: 'balanced',
  animationStyle: 'geometric',
  captionPosition: 'bottom',
  typography: 'editorial',
  sender: '',
  message: '',
  customWidth: 1200,
  customHeight: 1200,
  soundPreset: 'off',
  presentMode: false,
};

export function resolveV3Settings(state: ShareState): ResolvedShareSettings {
  return {
    material: state.material ?? V3_DEFAULTS.material,
    surface: state.surface ?? V3_DEFAULTS.surface,
    particleDensity: clamp(state.particleDensity ?? V3_DEFAULTS.particleDensity, 0.25, 2),
    quality: state.quality ?? V3_DEFAULTS.quality,
    animationStyle: state.animationStyle ?? V3_DEFAULTS.animationStyle,
    captionPosition: state.captionPosition ?? (state.showCaption ? 'bottom' : 'none'),
    typography: state.typography ?? V3_DEFAULTS.typography,
    sender: state.sender ?? V3_DEFAULTS.sender,
    message: state.message ?? V3_DEFAULTS.message,
    customWidth: clamp(Math.round(state.customWidth ?? V3_DEFAULTS.customWidth), 320, 4000),
    customHeight: clamp(Math.round(state.customHeight ?? V3_DEFAULTS.customHeight), 320, 4000),
    soundPreset: state.soundPreset ?? V3_DEFAULTS.soundPreset,
    presentMode: state.presentMode ?? V3_DEFAULTS.presentMode,
  };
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
const VALID_ASPECTS = new Set<AspectPreset>(['1:1', '4:5', '9:16', '16:9', 'a4', 'custom']);
const VALID_MATERIALS = new Set<MaterialId>([
  'vector',
  'rice-flour',
  'chalk',
  'turmeric-kumkum',
  'sand-rangoli',
  'gold-foil',
  'ink-paper',
]);
const VALID_SURFACES = new Set<SurfaceId>([
  'theme',
  'red-oxide',
  'terracotta',
  'temple-stone',
  'dark-granite',
  'chalkboard-slate',
  'handmade-paper',
  'sandstone',
  'warm-wood',
  'indigo-textile',
]);
const VALID_QUALITIES = new Set<QualityPreset>(['low', 'balanced', 'high', 'export']);
const VALID_ANIM_STYLES = new Set<AnimationStyle>([
  'geometric',
  'powder',
  'chalk',
  'ink',
  'golden-reveal',
]);
const VALID_CAPTION_POS = new Set<CaptionPosition>(['bottom', 'top', 'none']);
const VALID_TYPOGRAPHY = new Set<TypographyId>(['editorial', 'serif', 'sans']);
const VALID_SOUNDS = new Set<SoundPreset>(['off', 'powder', 'chalk', 'paper', 'ambience']);

function parseBool(value: string | null, fallback: boolean): boolean {
  if (value === '1' || value === 'true') return true;
  if (value === '0' || value === 'false') return false;
  return fallback;
}

export const MAX_OCCASION_GRAPHEMES = 48;
export const MAX_SENDER_GRAPHEMES = 48;
export const MAX_MESSAGE_GRAPHEMES = 160;
export const MAX_HASH_NAME_GRAPHEMES = 128;
export const MIN_CUSTOM_DIM = 320;
export const MAX_CUSTOM_DIM = 4000;

const graphemeSegmenter: Intl.Segmenter | null =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

/**
 * Truncate text without ever splitting UTF-16 surrogate pairs or Indic combining marks.
 */
export function truncateGraphemes(text: string, maxGraphemes: number): string {
  if (maxGraphemes <= 0 || text.length === 0) return '';
  if (graphemeSegmenter) {
    let count = 0;
    let endIndex = 0;
    for (const seg of graphemeSegmenter.segment(text)) {
      if (count >= maxGraphemes) break;
      endIndex = seg.index + seg.segment.length;
      count++;
    }
    return count < maxGraphemes ? text : text.slice(0, endIndex);
  }
  const codePoints = Array.from(text);
  return codePoints.length <= maxGraphemes ? text : codePoints.slice(0, maxGraphemes).join('');
}

/**
 * Serialize app state into a compact, UTF-8 safe URL hash fragment (without leading '#').
 * Backward-compatible with v1 share URLs (`n`, `b`, `pair`, `sym=0`, `line`, `br`, `th`, etc.).
 */
export function encodeShareHash(state: ShareState): string {
  const params = new URLSearchParams();
  const trimmedName = truncateGraphemes(state.name.trim(), MAX_HASH_NAME_GRAPHEMES);
  const trimmedPartner = truncateGraphemes(state.partnerName.trim(), MAX_HASH_NAME_GRAPHEMES);
  const trimmedOccasion = truncateGraphemes(state.occasion.trim(), MAX_OCCASION_GRAPHEMES);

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

  // V3.0 optional params (omitted when default so v1/v2 URLs stay compact and unchanged)
  if (state.material && state.material !== V3_DEFAULTS.material) {
    params.set('mat', state.material);
  }
  if (state.surface && state.surface !== V3_DEFAULTS.surface) {
    params.set('surf', state.surface);
  }
  if (state.particleDensity !== undefined) {
    const pd = Math.round(clamp(state.particleDensity, 0.25, 2) * 100) / 100;
    if (pd !== V3_DEFAULTS.particleDensity) params.set('pd', String(pd));
  }
  if (state.quality && state.quality !== V3_DEFAULTS.quality) {
    params.set('q', state.quality);
  }
  if (state.animationStyle && state.animationStyle !== V3_DEFAULTS.animationStyle) {
    params.set('anim', state.animationStyle);
  }
  if (state.captionPosition && state.captionPosition !== V3_DEFAULTS.captionPosition && state.showCaption) {
    params.set('cp', state.captionPosition);
  }
  if (state.typography && state.typography !== V3_DEFAULTS.typography) {
    params.set('ty', state.typography);
  }
  const trimmedSender = state.sender
    ? truncateGraphemes(state.sender.trim(), MAX_SENDER_GRAPHEMES)
    : '';
  if (trimmedSender.length > 0) params.set('from', trimmedSender);
  const trimmedMsg = state.message
    ? truncateGraphemes(state.message.trim(), MAX_MESSAGE_GRAPHEMES)
    : '';
  if (trimmedMsg.length > 0) params.set('msg', trimmedMsg);
  if (state.aspect === 'custom') {
    const cw = clamp(Math.round(state.customWidth ?? V3_DEFAULTS.customWidth), MIN_CUSTOM_DIM, MAX_CUSTOM_DIM);
    const ch = clamp(Math.round(state.customHeight ?? V3_DEFAULTS.customHeight), MIN_CUSTOM_DIM, MAX_CUSTOM_DIM);
    params.set('cw', String(cw));
    params.set('ch', String(ch));
  }
  if (state.soundPreset && state.soundPreset !== V3_DEFAULTS.soundPreset) {
    params.set('snd', state.soundPreset);
  }
  if (state.presentMode) {
    params.set('present', '1');
  }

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

  const aspect = aspectRaw && VALID_ASPECTS.has(aspectRaw) ? aspectRaw : DEFAULT_SHARE_STATE.aspect;
  const base: ShareState = {
    name: truncateGraphemes(params.get('n') ?? '', MAX_HASH_NAME_GRAPHEMES),
    partnerName: truncateGraphemes(params.get('b') ?? '', MAX_HASH_NAME_GRAPHEMES),
    combineMode,
    symmetric: symmetryMode !== 'none',
    symmetryMode,
    oneLine: parseBool(params.get('line'), DEFAULT_SHARE_STATE.oneLine),
    border: borderRaw && VALID_BORDERS.has(borderRaw) ? borderRaw : DEFAULT_SHARE_STATE.border,
    theme: themeRaw && VALID_THEMES.has(themeRaw) ? themeRaw : DEFAULT_SHARE_STATE.theme,
    aspect,
    occasion: truncateGraphemes(params.get('occ') ?? '', MAX_OCCASION_GRAPHEMES),
    lang: langRaw === 'kn' ? 'kn' : 'en',
    colorLoops: parseBool(params.get('cl'), DEFAULT_SHARE_STATE.colorLoops),
    showDots: parseBool(params.get('dots'), DEFAULT_SHARE_STATE.showDots),
    showMirrors: parseBool(params.get('mir'), DEFAULT_SHARE_STATE.showMirrors),
    showCaption: parseBool(params.get('cap'), DEFAULT_SHARE_STATE.showCaption),
    speed,
  };

  // Attach V3 fields only when present & valid so v1/v2 objects match strictly.
  const extras: Partial<ShareState> = {};
  const matRaw = params.get('mat') as MaterialId | null;
  if (matRaw && VALID_MATERIALS.has(matRaw) && matRaw !== V3_DEFAULTS.material) {
    (extras as { material?: MaterialId }).material = matRaw;
  }
  const surfRaw = params.get('surf') as SurfaceId | null;
  if (surfRaw && VALID_SURFACES.has(surfRaw) && surfRaw !== V3_DEFAULTS.surface) {
    (extras as { surface?: SurfaceId }).surface = surfRaw;
  }
  const pdRaw = params.get('pd');
  if (pdRaw !== null) {
    const pdNum = Number(pdRaw);
    if (Number.isFinite(pdNum)) {
      const clampedPd = Math.round(clamp(pdNum, 0.25, 2) * 100) / 100;
      if (clampedPd !== V3_DEFAULTS.particleDensity) {
        (extras as { particleDensity?: number }).particleDensity = clampedPd;
      }
    }
  }
  const qRaw = params.get('q') as QualityPreset | null;
  if (qRaw && VALID_QUALITIES.has(qRaw) && qRaw !== V3_DEFAULTS.quality) {
    (extras as { quality?: QualityPreset }).quality = qRaw;
  }
  const animRaw = params.get('anim') as AnimationStyle | null;
  if (animRaw && VALID_ANIM_STYLES.has(animRaw) && animRaw !== V3_DEFAULTS.animationStyle) {
    (extras as { animationStyle?: AnimationStyle }).animationStyle = animRaw;
  }
  const cpRaw = params.get('cp') as CaptionPosition | null;
  if (cpRaw && VALID_CAPTION_POS.has(cpRaw) && cpRaw !== V3_DEFAULTS.captionPosition) {
    (extras as { captionPosition?: CaptionPosition }).captionPosition = cpRaw;
  }
  const tyRaw = params.get('ty') as TypographyId | null;
  if (tyRaw && VALID_TYPOGRAPHY.has(tyRaw) && tyRaw !== V3_DEFAULTS.typography) {
    (extras as { typography?: TypographyId }).typography = tyRaw;
  }
  const fromRaw = params.get('from');
  if (fromRaw) {
    const trimmed = truncateGraphemes(fromRaw.trim(), MAX_SENDER_GRAPHEMES);
    if (trimmed) (extras as { sender?: string }).sender = trimmed;
  }
  const msgRaw = params.get('msg');
  if (msgRaw) {
    const trimmed = truncateGraphemes(msgRaw.trim(), MAX_MESSAGE_GRAPHEMES);
    if (trimmed) (extras as { message?: string }).message = trimmed;
  }
  if (aspect === 'custom') {
    const cwNum = Number(params.get('cw'));
    const chNum = Number(params.get('ch'));
    (extras as { customWidth?: number }).customWidth = Number.isFinite(cwNum)
      ? clamp(Math.round(cwNum), MIN_CUSTOM_DIM, MAX_CUSTOM_DIM)
      : V3_DEFAULTS.customWidth;
    (extras as { customHeight?: number }).customHeight = Number.isFinite(chNum)
      ? clamp(Math.round(chNum), MIN_CUSTOM_DIM, MAX_CUSTOM_DIM)
      : V3_DEFAULTS.customHeight;
  }
  const sndRaw = params.get('snd') as SoundPreset | null;
  if (sndRaw && VALID_SOUNDS.has(sndRaw) && sndRaw !== V3_DEFAULTS.soundPreset) {
    (extras as { soundPreset?: SoundPreset }).soundPreset = sndRaw;
  }
  if (parseBool(params.get('present'), false)) {
    (extras as { presentMode?: boolean }).presentMode = true;
  }

  return Object.keys(extras).length > 0 ? { ...base, ...extras } : base;
}
