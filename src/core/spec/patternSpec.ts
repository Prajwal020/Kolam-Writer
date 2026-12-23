import { truncateGraphemes, type ShareState } from '../share';
import type {
  Bit,
  KolamPattern,
  MirrorFlip,
  MirrorGrid,
  Script,
  SymmetryMode,
} from '../types';

export const SPEC_SCHEMA_VERSION = 'kw-spec-v1';
export const MAX_SPEC_JSON_BYTES = 256_000;
export const MAX_SPEC_GRID_DIM = 48;

export interface PatternSpec {
  readonly schemaVersion: typeof SPEC_SCHEMA_VERSION;
  readonly encodingVersion: 2;
  readonly privacyNote: string;
  readonly grid: MirrorGrid;
  readonly baseGrid?: MirrorGrid;
  readonly scripts: readonly (Script | 'combined')[];
  readonly symmetryMode: SymmetryMode;
  readonly oneLine: boolean;
  readonly flips: readonly MirrorFlip[];
  readonly material?: string;
  readonly surface?: string;
  readonly composition?: {
    readonly aspect: string;
    readonly border: string;
    readonly theme: string;
    readonly captionPosition?: string;
    readonly typography?: string;
  };
  readonly captions?: {
    readonly occasion?: string;
    readonly sender?: string;
    readonly message?: string;
  };
}

export function buildPatternSpec(
  pattern: KolamPattern,
  share?: Partial<ShareState>,
): PatternSpec {
  return {
    schemaVersion: SPEC_SCHEMA_VERSION,
    encodingVersion: 2,
    privacyNote: 'Plaintext geometric specification — not encrypted.',
    grid: pattern.grid,
    ...(pattern.oneLine && pattern.flips.length > 0 ? { baseGrid: pattern.baseGrid } : {}),
    scripts: [pattern.script],
    symmetryMode: pattern.symmetryMode,
    oneLine: pattern.oneLine,
    flips: pattern.flips,
    ...(share?.material ? { material: share.material } : {}),
    ...(share?.surface ? { surface: share.surface } : {}),
    ...(share
      ? {
          composition: {
            aspect: share.aspect ?? '1:1',
            border: share.border ?? 'lotus',
            theme: share.theme ?? 'rice-red',
            ...(share.captionPosition ? { captionPosition: share.captionPosition } : {}),
            ...(share.typography ? { typography: share.typography } : {}),
          },
        }
      : {}),
    ...(share && (share.occasion || share.sender || share.message)
      ? {
          captions: {
            ...(share.occasion ? { occasion: truncateGraphemes(share.occasion, 48) } : {}),
            ...(share.sender ? { sender: truncateGraphemes(share.sender, 48) } : {}),
            ...(share.message ? { message: truncateGraphemes(share.message, 160) } : {}),
          },
        }
      : {}),
  };
}

function validateBitMatrix(
  raw: unknown,
  expectedRows: number,
  expectedCols: number,
  label: string,
): Bit[][] | string {
  if (!Array.isArray(raw) || raw.length !== expectedRows) {
    return `${label} must have exactly ${expectedRows} rows.`;
  }
  const out: Bit[][] = [];
  for (let r = 0; r < expectedRows; r++) {
    const row = raw[r];
    if (!Array.isArray(row) || row.length !== expectedCols) {
      return `${label}[${r}] must have exactly ${expectedCols} entries.`;
    }
    const cleanRow: Bit[] = [];
    for (let c = 0; c < expectedCols; c++) {
      const v = row[c];
      if (v !== 0 && v !== 1) return `${label}[${r}][${c}] must be 0 or 1.`;
      cleanRow.push(v);
    }
    out.push(cleanRow);
  }
  return out;
}

function validateMirrorGrid(raw: unknown, label: string): { ok: true; grid: MirrorGrid } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: `Missing ${label} object.` };
  const obj = raw as Record<string, unknown>;
  const rows = obj.rows;
  const cols = obj.cols;
  if (
    typeof rows !== 'number' ||
    typeof cols !== 'number' ||
    !Number.isInteger(rows) ||
    !Number.isInteger(cols) ||
    rows < 1 ||
    cols < 1 ||
    rows > MAX_SPEC_GRID_DIM ||
    cols > MAX_SPEC_GRID_DIM
  ) {
    return {
      ok: false,
      error: `${label} dimensions must be integers between 1 and ${MAX_SPEC_GRID_DIM}.`,
    };
  }
  const vertical = validateBitMatrix(obj.vertical, rows, Math.max(0, cols - 1), `${label}.vertical`);
  if (typeof vertical === 'string') return { ok: false, error: vertical };
  const horizontal = validateBitMatrix(
    obj.horizontal,
    Math.max(0, rows - 1),
    cols,
    `${label}.horizontal`,
  );
  if (typeof horizontal === 'string') return { ok: false, error: horizontal };
  return { ok: true, grid: { rows, cols, vertical, horizontal } };
}

const VALID_SYM = new Set<SymmetryMode>(['d2', 'c4', 'd4', 'none']);

export function parsePatternSpec(
  rawJson: string,
): { ok: true; spec: PatternSpec } | { ok: false; error: string } {
  if (rawJson.length > MAX_SPEC_JSON_BYTES) {
    return { ok: false, error: 'Specification exceeds 256 KB limit.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Specification must be a JSON object.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== SPEC_SCHEMA_VERSION) {
    return { ok: false, error: `Unsupported schemaVersion (expected "${SPEC_SCHEMA_VERSION}").` };
  }
  const symmetryMode = obj.symmetryMode as SymmetryMode;
  if (!VALID_SYM.has(symmetryMode)) {
    return { ok: false, error: 'Invalid symmetryMode (expected d2, c4, d4, or none).' };
  }
  const gridRes = validateMirrorGrid(obj.grid, 'grid');
  if (!gridRes.ok) return gridRes;

  let baseGrid: MirrorGrid | undefined;
  if (obj.baseGrid !== undefined) {
    const baseRes = validateMirrorGrid(obj.baseGrid, 'baseGrid');
    if (!baseRes.ok) return baseRes;
    if (baseRes.grid.rows !== gridRes.grid.rows || baseRes.grid.cols !== gridRes.grid.cols) {
      return { ok: false, error: 'baseGrid dimensions must match grid dimensions.' };
    }
    baseGrid = baseRes.grid;
  }

  const flips: MirrorFlip[] = [];
  if (Array.isArray(obj.flips)) {
    if (obj.flips.length > 2000) {
      return { ok: false, error: 'Too many flip records (max 2000).' };
    }
    for (let i = 0; i < obj.flips.length; i++) {
      const f = obj.flips[i] as Record<string, unknown> | null;
      if (
        !f ||
        (f.orientation !== 'vertical' && f.orientation !== 'horizontal') ||
        typeof f.row !== 'number' ||
        typeof f.col !== 'number' ||
        !Number.isInteger(f.row) ||
        !Number.isInteger(f.col) ||
        (f.from !== 0 && f.from !== 1) ||
        (f.to !== 0 && f.to !== 1)
      ) {
        return { ok: false, error: `Invalid flip entry at index ${i}.` };
      }
      flips.push({
        orientation: f.orientation,
        row: f.row,
        col: f.col,
        from: f.from,
        to: f.to,
        loopsBefore: typeof f.loopsBefore === 'number' ? f.loopsBefore : 0,
        loopsAfter: typeof f.loopsAfter === 'number' ? f.loopsAfter : 0,
        stepIndex: typeof f.stepIndex === 'number' ? f.stepIndex : i,
        stepSymmetry:
          f.stepSymmetry === 'four-fold' || f.stepSymmetry === 'two-fold'
            ? f.stepSymmetry
            : 'single',
      });
    }
  }

  return {
    ok: true,
    spec: {
      schemaVersion: SPEC_SCHEMA_VERSION,
      encodingVersion: 2,
      privacyNote: 'Plaintext geometric specification — not encrypted.',
      grid: gridRes.grid,
      ...(baseGrid ? { baseGrid } : {}),
      scripts: Array.isArray(obj.scripts)
        ? obj.scripts.filter((s): s is Script | 'combined' => typeof s === 'string').slice(0, 2)
        : [],
      symmetryMode,
      oneLine: Boolean(obj.oneLine),
      flips,
      ...(typeof obj.material === 'string' ? { material: obj.material.slice(0, 32) } : {}),
      ...(typeof obj.surface === 'string' ? { surface: obj.surface.slice(0, 32) } : {}),
    },
  };
}

/**
 * Safely embed portable JSON metadata inside an exported SVG inside <metadata id="kw-spec">.
 * Neutralizes closing CDATA tokens (`]]>`) so user captions can never break XML structure.
 */
export function embedSpecInSvg(svg: string, spec: PatternSpec): string {
  const safeJson = JSON.stringify(spec).replace(/\]\]>/g, ']]&gt;');
  const block = `  <metadata id="kw-spec"><![CDATA[${safeJson}]]></metadata>\n`;
  const idx = svg.indexOf('</svg>');
  if (idx === -1) return svg;
  return `${svg.slice(0, idx)}${block}${svg.slice(idx)}`;
}

export function extractSpecFromSvg(
  svg: string,
): { ok: true; spec: PatternSpec } | { ok: false; error: string } {
  const match = svg.match(/<metadata\s+id="kw-spec">\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/metadata>/);
  if (!match || !match[1]) {
    return {
      ok: false,
      error: 'This SVG does not contain embedded Kolam Writer metadata (<metadata id="kw-spec">).',
    };
  }
  const json = match[1].replace(/\]\]&gt;/g, ']]>');
  return parsePatternSpec(json);
}
