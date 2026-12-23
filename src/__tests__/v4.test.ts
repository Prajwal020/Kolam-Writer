import { describe, expect, it } from 'vitest';
import {
  buildDiamondIduPulliGrid,
  buildNerPulliGrid,
  buildRadialRingGrid,
  buildStaggeredHexGrid,
  decodeShareHash,
  generateDiamondIduPulli,
  generateKarnatakaRangoli,
  generateKeralaPookalam,
  generateMugguStar,
  generateSikkuInterpretation,
  INSPIRATION_COLLECTIONS,
  KNOWLEDGE_LIBRARY,
  MOTIF_LIBRARY,
  REGIONAL_TRADITIONS,
  validateDotGridSymmetry,
} from '../core';
import {
  buildPrintableGuideSvg,
  computePrintLayout,
  fromMillimetres,
  mmToPoints,
  toMillimetres,
} from '../traditions/printGuide';

describe('V4.0 Cultural Heritage & Traditional Art', () => {
  it('constructs and validates all 4 independent dot-grid families', () => {
    const ner = buildNerPulliGrid(5, 5);
    expect(ner.dots).toHaveLength(25);
    expect(validateDotGridSymmetry(ner).horizontal).toBe(true);
    expect(validateDotGridSymmetry(ner).vertical).toBe(true);

    const diamond = buildDiamondIduPulliGrid(5); // 1-3-5-3-1 = 13 dots
    expect(diamond.rowCounts).toEqual([1, 3, 5, 3, 1]);
    expect(diamond.dots).toHaveLength(13);
    expect(validateDotGridSymmetry(diamond).horizontal).toBe(true);
    expect(validateDotGridSymmetry(diamond).vertical).toBe(true);

    const hex = buildStaggeredHexGrid(5, 5); // 5-4-5-4-5 = 23 dots
    expect(hex.rowCounts).toEqual([5, 4, 5, 4, 5]);
    expect(hex.dots).toHaveLength(23);

    const radial = buildRadialRingGrid(3, 8); // 1 + 8 + 16 + 24 = 49 dots
    expect(radial.dots).toHaveLength(49);
  });

  it('generates 5 distinct regional pattern interpretations with formal checks and honest labels', () => {
    const patterns = [
      generateSikkuInterpretation(5, true),
      generateDiamondIduPulli(5),
      generateMugguStar(5),
      generateKarnatakaRangoli(8),
      generateKeralaPookalam(4),
    ];

    const families = new Set(patterns.map((p) => p.family));
    expect(families.size).toBe(5);

    for (const pat of patterns) {
      expect(pat.label).toBe('Algorithmic interpretation');
      expect(pat.primitives.length).toBeGreaterThan(0);
      expect(pat.tutorialSteps.length).toBeGreaterThan(0);
      expect(pat.citations.length).toBeGreaterThan(0);
      // Only Symmetry check on unified one-line Sikku may honestly report Asymmetric when flips break symmetry
      const requiredChecks = pat.checks.filter((c) => c.label !== 'Symmetry check');
      expect(requiredChecks.every((c) => c.passed)).toBe(true);
    }

    // Tamil Sikku unified yields 1 closed loop
    expect(patterns[0]!.checks.find((c) => c.label === 'Continuous single line')?.passed).toBe(true);
    // Diamond Idu Pulli reports symmetric dot layout passing
    expect(patterns[1]!.checks.find((c) => c.label === 'Symmetric dot layout')?.passed).toBe(true);
  });

  it('maintains attributed motifs, cited knowledge articles, and valid inspiration collections', () => {
    expect(MOTIF_LIBRARY.length).toBe(5);
    expect(REGIONAL_TRADITIONS.length).toBe(5);
    expect(KNOWLEDGE_LIBRARY.length).toBeGreaterThanOrEqual(4);
    expect(KNOWLEDGE_LIBRARY.some((a) => /Siromoney/i.test(a.citations))).toBe(true);
    expect(KNOWLEDGE_LIBRARY.some((a) => /Nagarajan/i.test(a.citations))).toBe(true);

    for (const col of INSPIRATION_COLLECTIONS) {
      expect(col.label).toBe('Contemporary inspired composition');
      const parsed = decodeShareHash(col.hash);
      expect(parsed.name.length).toBeGreaterThan(0);
    }
  });

  it('converts physical units accurately and builds scaled printable drawing guides', () => {
    expect(toMillimetres(2.54, 'cm')).toBeCloseTo(25.4, 4);
    expect(toMillimetres(1, 'in')).toBeCloseTo(25.4, 4);
    expect(fromMillimetres(25.4, 'in')).toBeCloseTo(1, 4);
    expect(mmToPoints(210)).toBeCloseTo(595.2756, 2);

    const pat = generateDiamondIduPulli(5);
    const refSvg = buildPrintableGuideSvg(pat, {
      paper: 'a4',
      spacingValue: 18,
      unit: 'mm',
      mode: 'reference',
    });
    expect(refSvg).toContain('width="210mm" height="297mm"');
    expect(refSvg).toContain('50 mm (1.97 in) calibration bar');
    expect(refSvg).toContain('<path ');

    const dotsOnly = buildPrintableGuideSvg(pat, {
      paper: 'letter',
      spacingValue: 0.75,
      unit: 'in',
      mode: 'dots-only',
    });
    expect(dotsOnly).toContain('width="215.9mm" height="279.4mm"');
    expect(dotsOnly).not.toContain('<path ');

    const mono = buildPrintableGuideSvg(pat, {
      paper: 'a4',
      spacingValue: 1.5,
      unit: 'cm',
      mode: 'monochrome',
    });
    expect(mono).toContain('stroke="#111111"');
  });

  it.each([
    ['a4', 1, 'mm', 5, true, false],
    ['a4', 0.75, 'in', 19.05, false, false],
    ['a4', 5, 'cm', 40, true, false],
    ['a4', 40, 'mm', 182 / 7, false, true],
    ['letter', 2, 'in', 187.9 / 7, true, true],
  ] as const)('prints %s at %s %s with physical limits and page fit', (paper, spacingValue, unit, expected, limited, scaledToFit) => {
    const pattern = generateSikkuInterpretation(scaledToFit ? 7 : 3);
    const options = { paper, spacingValue, unit, mode: 'dots-only' } as const;
    const layout = computePrintLayout(pattern, options);
    expect(layout).toMatchObject({ limited, scaledToFit });
    expect(layout.effectiveSpacingMm).toBeCloseTo(expected, 6);
    const svg = buildPrintableGuideSvg(pattern, options);
    expect(svg).toContain(`Dot spacing ≈ ${expected.toFixed(2)} mm`);
    // The viewBox is in mm. Measure the first pair of printed dots independently.
    const xs = [...svg.matchAll(/<circle cx="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(Math.abs(xs[1]! - xs[0]! - expected)).toBeLessThan(0.011);
  });

  it('measures radial spacing from the centre to the first ring in both radial families', () => {
    for (const pattern of [generateKeralaPookalam(4), generateKarnatakaRangoli(8)]) {
      const svg = buildPrintableGuideSvg(pattern, {
        paper: 'a4', spacingValue: 18, unit: 'mm', mode: 'dots-only',
      });
      expect(svg).toContain('Radial ring spacing ≈ 18.00 mm');
      const ys = [...svg.matchAll(/<circle cx="[\d.]+" cy="([\d.]+)"/g)].map((m) => Number(m[1]));
      expect(ys[0]! - ys[1]!).toBeCloseTo(18, 2);
    }
  });
});
