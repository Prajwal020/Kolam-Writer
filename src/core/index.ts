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
  INDIC_BLOCKS,
  SCRIPT_LABELS,
  SCRIPT_TO_CODE,
  CODE_TO_SCRIPT,
  toBits,
  fromBits,
  normalizeRawInput,
  stripZeroWidthJoiners,
  encodeName,
  decodeName,
  decodePayloadForScript,
} from './encoding';
export type { IndicBlockSpec } from './encoding';
export {
  COMBINED_TAG,
  EXTENDED_PAIR_TAG,
  PAIR_HEADER_BITS,
  EXTENDED_PAIR_HEADER_BITS,
  encodeNamePair,
  decodeNamePair,
} from './combine';
export type { PairEncodingResult } from './combine';
export {
  DEFAULT_SHARE_STATE,
  V3_DEFAULTS,
  resolveV3Settings,
  MAX_OCCASION_GRAPHEMES,
  MAX_SENDER_GRAPHEMES,
  MAX_MESSAGE_GRAPHEMES,
  MAX_HASH_NAME_GRAPHEMES,
  MIN_CUSTOM_DIM,
  MAX_CUSTOM_DIM,
  truncateGraphemes,
  encodeShareHash,
  decodeShareHash,
} from './share';
export type { ShareState, ResolvedShareSettings } from './share';
export {
  createEmptyGrid,
  cloneGrid,
  getMirror,
  setMirror,
  getInternalSiteCount,
  getSymmetricOrbitCount,
  getSymmetricOrbits,
  getRotationalC4Orbits,
  getDihedralD4Orbits,
  getDirectSites,
  getOrbitsForMode,
  getModeCapacity,
  chooseGridSize,
  buildMirrorGridWithHeaderTail,
  buildMirrorGridFromBits,
  getSymmetryFlags,
  isFourFoldSymmetric,
} from './grid';
export { traceMirrorLoops, makeOneLine, buildOneLineTimeline } from './mirrorCurve';
export { buildPatternGeometry, sampleCubicBezier } from './geometry';
export type { GeometryOptions } from './geometry';
export { generateKolam, generateCombinedKolam } from './generate';
export {
  decodeKolamGrid,
  reconstructBaseGridFromFlips,
} from './decoding/decoder';
export type { DecodeStep, DecodeGridResult } from './decoding/decoder';
export {
  SPEC_SCHEMA_VERSION,
  MAX_SPEC_JSON_BYTES,
  MAX_SPEC_GRID_DIM,
  buildPatternSpec,
  parsePatternSpec,
  embedSpecInSvg,
  extractSpecFromSvg,
} from './spec/patternSpec';
export type { PatternSpec } from './spec/patternSpec';
export { analyzePattern, formatSymmetryLabel } from './analysis/metrics';
export type { CharacterTraceEntry, PatternMetricsReport } from './analysis/metrics';
export { MATH_CHALLENGES, evaluateChallenge } from './challenges/challenges';
export type { ChallengeOptimality, MathChallenge, ChallengeCheckResult } from './challenges/challenges';
export {
  buildNerPulliGrid,
  buildDiamondIduPulliGrid,
  buildStaggeredHexGrid,
  buildRadialRingGrid,
  validateDotGridSymmetry,
} from './traditional/dotGrids';
export type { TraditionalGridKind, DotPoint, TraditionalDotGrid } from './traditional/dotGrids';
export {
  generateSikkuInterpretation,
  generateDiamondIduPulli,
  generateMugguStar,
  generateKarnatakaRangoli,
  generateKeralaPookalam,
} from './traditional/engines';
export type {
  TraditionFamilyId,
  SvgPrimitive,
  ValidationCheck,
  TraditionalPattern,
} from './traditional/engines';
export {
  MOTIF_LIBRARY,
  REGIONAL_TRADITIONS,
  KNOWLEDGE_LIBRARY,
  INSPIRATION_COLLECTIONS,
} from './traditional/catalog';
export type {
  MotifSpec,
  RegionalTradition,
  KnowledgeArticle,
  CollectionPreset,
} from './traditional/catalog';
export type {
  Bit,
  Script,
  SymmetryMode,
  AspectPreset,
  MaterialId,
  SurfaceId,
  QualityPreset,
  AnimationStyle,
  CaptionPosition,
  TypographyId,
  ExportScope,
  SoundPreset,
  UiLang,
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
  OneLineStepSnapshot,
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
