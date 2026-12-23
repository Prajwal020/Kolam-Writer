export { gcd, clamp } from './math';
export {
  MAX_NAME_LENGTH,
  TAG_BITS,
  LENGTH_BITS,
  HEADER_BITS,
  ENGLISH_BITS_PER_CHAR,
  ENGLISH_SPACE_VALUE,
  KANNADA_BLOCK_START,
  KANNADA_BLOCK_END,
  KANNADA_DIGIT_START,
  KANNADA_DIGIT_END,
  KANNADA_BITS_PER_CHAR,
  KANNADA_SPACE_VALUE,
  toBits,
  fromBits,
  normalizeRawInput,
  stripZeroWidthJoiners,
  encodeName,
  decodeName,
} from './encoding';
export { COMBINED_TAG, PAIR_HEADER_BITS, encodeNamePair, decodeNamePair } from './combine';
export type { PairEncodingResult } from './combine';
export { DEFAULT_SHARE_STATE, encodeShareHash, decodeShareHash } from './share';
export type { ShareState } from './share';
export {
  createEmptyGrid,
  cloneGrid,
  getMirror,
  setMirror,
  getInternalSiteCount,
  getSymmetricOrbitCount,
  getSymmetricOrbits,
  getDirectSites,
  chooseGridSize,
  buildMirrorGridWithHeaderTail,
  buildMirrorGridFromBits,
  getSymmetryFlags,
  isFourFoldSymmetric,
} from './grid';
export { traceMirrorLoops, makeOneLine } from './mirrorCurve';
export { buildPatternGeometry, sampleCubicBezier } from './geometry';
export type { GeometryOptions } from './geometry';
export { generateKolam, generateCombinedKolam } from './generate';
export type {
  Bit,
  Script,
  MirrorOrientation,
  MirrorPosition,
  MirrorGrid,
  ValidationErrorCode,
  BitFieldSegment,
  EncodedName,
  EncodedPair,
  EncodingResult,
  SymmetryOrbit,
  WaypointKind,
  StepDir,
  LoopWaypoint,
  CurveLoop,
  SiteLoopMap,
  TraceResult,
  MirrorFlip,
  Point,
  CubicBezierSegment,
  LoopGeometry,
  MirrorSegment,
  PatternGeometry,
  BorderStyle,
  ThemeId,
  SymmetryFlags,
  KolamOptions,
  KolamPattern,
  GenerateResult,
} from './types';
