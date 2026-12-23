export type Bit = 0 | 1;

export type Script = 'english' | 'kannada' | 'devanagari' | 'tamil' | 'telugu';

export type SymmetryMode = 'd2' | 'c4' | 'd4' | 'none';

export type AspectPreset = '1:1' | '4:5' | '9:16' | '16:9' | 'a4' | 'custom';

export type MaterialId =
  | 'vector'
  | 'rice-flour'
  | 'chalk'
  | 'turmeric-kumkum'
  | 'sand-rangoli'
  | 'gold-foil'
  | 'ink-paper';

export type SurfaceId =
  | 'theme'
  | 'red-oxide'
  | 'terracotta'
  | 'temple-stone'
  | 'dark-granite'
  | 'chalkboard-slate'
  | 'handmade-paper'
  | 'sandstone'
  | 'warm-wood'
  | 'indigo-textile';

export type QualityPreset = 'low' | 'balanced' | 'high' | 'export';

export type AnimationStyle = 'geometric' | 'powder' | 'chalk' | 'ink' | 'golden-reveal';

export type CaptionPosition = 'bottom' | 'top' | 'none';

export type TypographyId = 'editorial' | 'serif' | 'sans';

export type ExportScope = 'full' | 'captioned' | 'artwork' | 'transparent';

export type SoundPreset = 'off' | 'powder' | 'chalk' | 'paper' | 'ambience';

export type UiLang = 'en' | 'kn';

export type MirrorOrientation = 'vertical' | 'horizontal';

export interface MirrorPosition {
  readonly orientation: MirrorOrientation;
  readonly row: number;
  readonly col: number;
}

/**
 * Internal mirror configuration on a rows × cols dot grid.
 *
 * Coordinate convention (unit grid of size [0, 2*cols] × [0, 2*rows]):
 * - Dot (r, c) sits at (2c + 1, 2r + 1).
 * - vertical[r][c] sits between dot (r, c) and dot (r, c + 1), at (2c + 2, 2r + 1).
 *   1 = vertical mirror (reflects dx), 0 = crossing (passes straight through).
 * - horizontal[r][c] sits between dot (r, c) and dot (r + 1, c), at (2c + 1, 2r + 2).
 *   1 = horizontal mirror (reflects dy), 0 = crossing (passes straight through).
 */
export interface MirrorGrid {
  readonly rows: number;
  readonly cols: number;
  readonly vertical: Bit[][];
  readonly horizontal: Bit[][];
}

export type ValidationErrorCode =
  | 'EMPTY'
  | 'MIXED_SCRIPT'
  | 'INVALID_CHARS'
  | 'TOO_LONG';

export interface BitFieldSegment {
  readonly label: string;
  readonly bits: readonly Bit[];
  readonly value: number;
  readonly description: string;
}

export interface EncodedName {
  readonly normalizedName: string;
  readonly script: Script;
  readonly length: number;
  readonly symbols: readonly number[];
  readonly headerBits: readonly Bit[];
  readonly payloadBits: readonly Bit[];
  readonly bits: readonly Bit[];
  readonly fields: readonly BitFieldSegment[];
}

export interface EncodedPair {
  readonly primary: EncodedName;
  readonly secondary: EncodedName;
  readonly displayLabel: string;
  readonly headerBits: readonly Bit[];
  readonly payloadBits: readonly Bit[];
  readonly bits: readonly Bit[];
  readonly fields: readonly BitFieldSegment[];
}

export type EncodingResult =
  | { readonly ok: true; readonly encoded: EncodedName }
  | {
      readonly ok: false;
      readonly code: ValidationErrorCode;
      readonly error: string;
      readonly invalidChars?: readonly string[];
    };

export interface SymmetryOrbit {
  readonly id: number;
  readonly orientation: MirrorOrientation;
  readonly positions: readonly MirrorPosition[];
}

export type WaypointKind =
  | 'crossing'
  | 'boundary-vertical'
  | 'boundary-horizontal'
  | 'mirror-vertical'
  | 'mirror-horizontal';

export type StepDir = -1 | 1;

export interface LoopWaypoint {
  readonly x: number;
  readonly y: number;
  readonly dxIn: StepDir;
  readonly dyIn: StepDir;
  readonly dxOut: StepDir;
  readonly dyOut: StepDir;
  readonly kind: WaypointKind;
  readonly reflected: boolean;
  readonly site?: MirrorPosition;
}

export interface CurveLoop {
  readonly id: number;
  readonly segmentCount: number;
  readonly waypoints: readonly LoopWaypoint[];
}

export interface SiteLoopMap {
  readonly vertical: [number, number][][];
  readonly horizontal: [number, number][][];
}

export interface TraceResult {
  readonly rows: number;
  readonly cols: number;
  readonly loops: readonly CurveLoop[];
  readonly loopCount: number;
  readonly totalSegments: number;
  readonly siteLoops: SiteLoopMap;
}

export interface MirrorFlip {
  readonly orientation: MirrorOrientation;
  readonly row: number;
  readonly col: number;
  readonly from: Bit;
  readonly to: Bit;
  readonly loopsBefore: number;
  readonly loopsAfter: number;
  readonly stepIndex: number;
  readonly stepSymmetry: 'four-fold' | 'two-fold' | 'single';
}

export interface OneLineStepSnapshot {
  readonly stepIndex: number; // 0 = base grid before flips
  readonly loopCount: number;
  readonly flippedSites: readonly MirrorPosition[];
  readonly stepSymmetry: 'base' | 'four-fold' | 'two-fold' | 'single';
  readonly grid: MirrorGrid;
  readonly trace: TraceResult;
  readonly geometry: PatternGeometry;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface CubicBezierSegment {
  readonly p0: Point;
  readonly c1: Point;
  readonly c2: Point;
  readonly p1: Point;
  readonly length: number;
  readonly dotRow: number;
  readonly dotCol: number;
}

export interface LoopGeometry {
  readonly id: number;
  readonly segments: readonly CubicBezierSegment[];
  readonly totalLength: number;
}

export interface MirrorSegment {
  readonly orientation: MirrorOrientation;
  readonly row: number;
  readonly col: number;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly active: boolean;
  readonly flippedForOneLine: boolean;
}

export interface PatternGeometry {
  readonly width: number;
  readonly height: number;
  readonly rows: number;
  readonly cols: number;
  readonly dots: readonly Point[];
  readonly loops: readonly LoopGeometry[];
  readonly totalLength: number;
  readonly mirrors: readonly MirrorSegment[];
}

export type BorderStyle = 'none' | 'lotus' | 'peacock' | 'diya' | 'mango';

export type ThemeId =
  | 'rice-red'
  | 'slate-chalk'
  | 'turmeric-kumkum'
  | 'indigo-ivory'
  | 'forest-sandal';

export interface SymmetryFlags {
  readonly horizontal: boolean;
  readonly vertical: boolean;
  readonly rotational180: boolean;
  readonly rotational90: boolean;
  readonly eightFold: boolean;
}

export interface KolamOptions {
  /** Legacy boolean alias (true -> 'd2', false -> 'none') used when symmetryMode is omitted. */
  readonly symmetric?: boolean;
  readonly symmetryMode?: SymmetryMode;
  readonly oneLine?: boolean;
  readonly mirrorGap?: number;
}

export interface KolamPattern {
  readonly normalizedName: string;
  readonly script: Script | 'combined';
  readonly isCombined: boolean;
  readonly partnerNames?: readonly [string, string];
  readonly encoded: EncodedName;
  readonly encodedPair?: EncodedPair;
  readonly bits: readonly Bit[];
  readonly headerBits: readonly Bit[];
  readonly payloadBits: readonly Bit[];
  readonly rows: number;
  readonly cols: number;
  readonly capacity: number;
  readonly baseGrid: MirrorGrid;
  readonly grid: MirrorGrid;
  readonly symmetric: boolean;
  readonly symmetryMode: SymmetryMode;
  readonly oneLine: boolean;
  readonly isFourFoldSymmetric: boolean;
  readonly symmetryFlags: SymmetryFlags;
  readonly orbits: readonly SymmetryOrbit[];
  readonly headerOrbitCount: number;
  readonly baseLoopCount: number;
  readonly loopCount: number;
  readonly flips: readonly MirrorFlip[];
  readonly trace: TraceResult;
  readonly geometry: PatternGeometry;
}

export type GenerateResult =
  | { readonly ok: true; readonly pattern: KolamPattern }
  | {
      readonly ok: false;
      readonly code: ValidationErrorCode;
      readonly error: string;
      readonly invalidChars?: readonly string[];
    };
