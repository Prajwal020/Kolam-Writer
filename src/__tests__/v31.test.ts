import { describe, expect, it } from 'vitest';
import {
  analyzePattern,
  buildPatternSpec,
  createEmptyGrid,
  decodeKolamGrid,
  embedSpecInSvg,
  evaluateChallenge,
  extractSpecFromSvg,
  generateCombinedKolam,
  generateKolam,
  getSymmetryFlags,
  MATH_CHALLENGES,
  parsePatternSpec,
  setMirror,
  type SymmetryMode,
} from '../core';
import { renderPatternSvg } from '../render';
import { getConstraintOrbit } from '../studio/editor';

describe('V3.1 Mathematical Exploration', () => {
  it('decodes base grids losslessly across all 5 scripts and all 4 symmetry modes', () => {
    const samples = ['ADA', 'KAVYA', 'ಕನ್ನಡ', 'नमस्ते', 'தமிழ்', 'తెలుగు'];
    const modes: SymmetryMode[] = ['d2', 'c4', 'd4', 'none'];

    for (const name of samples) {
      for (const mode of modes) {
        const gen = generateKolam(name, { symmetryMode: mode, oneLine: false });
        if (!gen.ok) throw new Error(gen.error);
        const dec = decodeKolamGrid(gen.pattern.grid, mode);
        expect(dec.ok).toBe(true);
        if (dec.ok) {
          expect(dec.normalizedName).toBe(gen.pattern.normalizedName);
          expect(dec.steps.length).toBe(7);
          expect(dec.paddingBits.every((b) => b === 0)).toBe(true);
        }
      }
    }
  });

  it('decodes combined pairs (compact EN/KN and extended v2) and one-line grids via flip history', () => {
    const compact = generateCombinedKolam('RAM', 'ರಾಮ', { symmetryMode: 'd2', oneLine: true });
    if (!compact.ok) throw new Error(compact.error);
    // With flip history => succeeds!
    const decOk = decodeKolamGrid(compact.pattern.grid, 'd2', compact.pattern.flips);
    expect(decOk.ok).toBe(true);
    if (decOk.ok) {
      expect(decOk.normalizedName).toBe(compact.pattern.normalizedName);
      expect(decOk.usedFlipsToInvert).toBe(compact.pattern.flips.length);
    }

    const extended = generateCombinedKolam('தமிழ்', 'తెలుగు', { symmetryMode: 'd4', oneLine: false });
    if (!extended.ok) throw new Error(extended.error);
    const decExt = decodeKolamGrid(extended.pattern.grid, 'd4');
    expect(decExt.ok).toBe(true);
    if (decExt.ok) {
      expect(decExt.encodingVersion).toBe(2);
      expect(decExt.isCombined).toBe(true);
      expect(decExt.normalizedName).toBe(extended.pattern.normalizedName);
    }
  });

  it('rejects arbitrary grids, broken orbits, truncated headers, and mismatched flips honestly', () => {
    // 1. Broken orbit (one-line PRIYA without flip history)
    const priya = generateKolam('PRIYA', { symmetryMode: 'd2', oneLine: true });
    if (!priya.ok) throw new Error(priya.error);
    const broken = decodeKolamGrid(priya.pattern.grid, 'd2');
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.code).toBe('ORBIT_BROKEN');

    // 2. Non-zero padding (arbitrary custom mirror placed in gap orbit)
    const ada = generateKolam('ADA', { symmetryMode: 'd2' });
    if (!ada.ok) throw new Error(ada.error);
    const noisy = {
      rows: ada.pattern.rows,
      cols: ada.pattern.cols,
      vertical: ada.pattern.grid.vertical.map((r) => [...r]),
      horizontal: ada.pattern.grid.horizontal.map((r) => [...r]),
    };
    const gapOrbit = ada.pattern.orbits[ada.pattern.payloadBits.length]!;
    for (const p of gapOrbit.positions) setMirror(noisy, p, 1);
    const padFail = decodeKolamGrid(noisy, 'd2');
    expect(padFail.ok).toBe(false);
    if (!padFail.ok) expect(padFail.code).toBe('NONZERO_PADDING');

    // 3. Truncated 2x2 grid
    const tiny = decodeKolamGrid(createEmptyGrid(2, 2), 'none');
    expect(tiny.ok).toBe(false);
    if (!tiny.ok) expect(tiny.code).toBe('TRUNCATED_HEADER');

    // 4. Non-square grid with C4/D4
    const rect = decodeKolamGrid(createEmptyGrid(4, 5), 'd4');
    expect(rect.ok).toBe(false);
    if (!rect.ok) expect(rect.code).toBe('SYMMETRY_MISMATCH');

    // 5. Bad flip history
    const badFlip = decodeKolamGrid(priya.pattern.baseGrid, 'd2', priya.pattern.flips);
    expect(badFlip.ok).toBe(false);
    if (!badFlip.ok) expect(badFlip.code).toBe('BAD_FLIP_HISTORY');
  });

  it('validates portable PatternSpec JSON and safe SVG metadata embedding (CDATA-safe)', () => {
    const gen = generateKolam('KAVYA', { symmetryMode: 'd2', oneLine: true });
    if (!gen.ok) throw new Error(gen.error);

    const spec = buildPatternSpec(gen.pattern, {
      occasion: 'Test ]]> closing',
      border: 'lotus',
      theme: 'rice-red',
      aspect: '1:1',
    });
    const parsed = parsePatternSpec(JSON.stringify(spec));
    expect(parsed.ok).toBe(true);

    // SVG metadata embed & extract round trip + neutralization of ]]>
    const rawSvg = renderPatternSvg(gen.pattern, {
      border: 'lotus',
      theme: 'rice-red',
      colorLoops: false,
      showDots: true,
      showMirrors: false,
      showCaption: false,
    });
    const embedded = embedSpecInSvg(rawSvg, spec);
    expect(embedded).toContain('<metadata id="kw-spec">');
    expect(embedded).not.toContain('Test ]]> closing');
    const extracted = extractSpecFromSvg(embedded);
    expect(extracted.ok).toBe(true);
    if (extracted.ok) {
      const dec = decodeKolamGrid(extracted.spec.grid, extracted.spec.symmetryMode, extracted.spec.flips);
      expect(dec.ok).toBe(true);
      if (dec.ok) expect(dec.normalizedName).toBe('KAVYA');
    }

    // Reject oversized / malformed specs
    expect(parsePatternSpec('x'.repeat(300_000)).ok).toBe(false);
    expect(parsePatternSpec('{"schemaVersion":"bad"}').ok).toBe(false);
  });

  it('computes accurate analysis metrics and enforces studio symmetry orbits', () => {
    const gen = generateKolam('RAM', { symmetryMode: 'd4' });
    if (!gen.ok) throw new Error(gen.error);
    const report = analyzePattern(gen.pattern);
    expect(report.dotCount).toBe(gen.pattern.rows * gen.pattern.cols);
    expect(report.headerLength + report.payloadLength).toBeLessThanOrEqual(report.capacity);
    expect(report.charTraces).toHaveLength(3);
    expect(report.charTraces[0]!.label).toBe('R');

    // Verify D4 constraint orbit produces genuine 8-fold symmetric grid
    const g = createEmptyGrid(5, 5);
    const orbit = getConstraintOrbit(5, 5, { orientation: 'vertical', row: 0, col: 0 }, 'd4');
    expect(orbit.length).toBe(8);
    for (const p of orbit) setMirror(g, p, 1);
    expect(getSymmetryFlags(g).eightFold).toBe(true);
  });

  it('evaluates deterministic math challenges accurately (optimal vs any-valid)', () => {
    const optimal = MATH_CHALLENGES.find((c) => c.id === 'optimal-2x2-merge')!;
    const g2 = createEmptyGrid(2, 2);
    setMirror(g2, { orientation: 'vertical', row: 0, col: 0 }, 1);
    expect(evaluateChallenge(optimal, { grid: g2, flipCount: 1 }).solved).toBe(true);
    expect(evaluateChallenge(optimal, { grid: g2, flipCount: 3 }).solved).toBe(false);

    const decodeCh = MATH_CHALLENGES.find((c) => c.id === 'decode-ada')!;
    expect(evaluateChallenge(decodeCh, { guessName: 'ada' }).solved).toBe(true);
    expect(evaluateChallenge(decodeCh, { guessName: 'XYZ' }).solved).toBe(false);

    const hSym = MATH_CHALLENGES.find((c) => c.id === 'complete-h-symmetry')!;
    const g4 = hSym.initialGrid();
    expect(evaluateChallenge(hSym, { grid: g4 }).solved).toBe(false);
    setMirror(g4, { orientation: 'vertical', row: 0, col: 2 }, 1);
    expect(evaluateChallenge(hSym, { grid: g4 }).solved).toBe(true);
  });
});
