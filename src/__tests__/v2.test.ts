import { describe, expect, it } from 'vitest';
import { decodeNamePair, encodeNamePair } from '../core/combine';
import { decodeName, encodeName } from '../core/encoding';
import { generateCombinedKolam, generateKolam } from '../core/generate';
import { sampleCubicBezier } from '../core/geometry';
import {
  getDihedralD4Orbits,
  getInternalSiteCount,
  getModeCapacity,
  getRotationalC4Orbits,
} from '../core/grid';
import { buildOneLineTimeline } from '../core/mirrorCurve';
import { decodeShareHash, DEFAULT_SHARE_STATE, encodeShareHash, type ShareState } from '../core/share';
import type { AspectPreset, BorderStyle, MirrorGrid, SymmetryMode } from '../core/types';
import { buildBorderShapes } from '../render/borders';
import { findClosestLoop } from '../render/hitTest';
import { computeLayout } from '../render/layout';
import { renderAnimatedPatternSvg, renderPatternSvg } from '../render/svg';
import { getTheme } from '../render/themes';
import { UI_STRINGS } from '../ui/i18n';

function gridSignature(rows: number, cols: number, grid: MirrorGrid): string {
  return `${rows}x${cols}|V:${grid.vertical.map((r) => r.join('')).join('/')}|H:${grid.horizontal.map((r) => r.join('')).join('/')}`;
}

describe('multi-script encoding (English, Kannada, Devanagari, Tamil, Telugu)', () => {
  const words = [
    { text: 'KAVYA', script: 'english' },
    { text: 'ಕನ್ನಡ', script: 'kannada' },
    { text: 'नमस्ते', script: 'devanagari' },
    { text: 'தமிழ்', script: 'tamil' },
    { text: 'తెలుగు', script: 'telugu' },
    { text: 'राम नाम', script: 'devanagari' },
    { text: 'வணக்கம்', script: 'tamil' },
    { text: 'నమస్కారం', script: 'telugu' },
  ] as const;

  it('encodes and decodes every supported script losslessly', () => {
    for (const { text, script } of words) {
      const res = encodeName(text);
      expect(res.ok, `failed for ${text}`).toBe(true);
      if (!res.ok) continue;

      expect(res.encoded.script).toBe(script);
      const decoded = decodeName(res.encoded.bits);
      expect(decoded.normalizedName).toBe(text.normalize('NFC'));
      expect(decoded.script).toBe(script);
    }
  });

  it('rejects mixed scripts inside a single name and Indic digits', () => {
    expect(encodeName('राम Ram')).toMatchObject({ ok: false, code: 'MIXED_SCRIPT' });
    expect(encodeName('தமிழ் తెలుగు')).toMatchObject({ ok: false, code: 'MIXED_SCRIPT' });
    expect(encodeName('नमस्ते१')).toMatchObject({ ok: false, code: 'INVALID_CHARS' });
    expect(encodeName('தமிழ்௧')).toMatchObject({ ok: false, code: 'INVALID_CHARS' });
    expect(encodeName('తెలుగు౧')).toMatchObject({ ok: false, code: 'INVALID_CHARS' });
  });

  it('supports commutative extended pairs across all 5 scripts without collisions', () => {
    const pairs: [string, string][] = [
      ['नमस्ते', 'தமிழ்'],
      ['தமிழ்', 'తెలుగు'],
      ['Ada', 'தமிழ்'],
      ['ಕನ್ನಡ', 'తెలుగు'],
      ['Ram', 'Sita'],
      ['ರಾಮ', 'ಸೀತಾ'],
    ];
    const seen = new Map<string, string>();
    for (const [a, b] of pairs) {
      const ab = encodeNamePair(a, b);
      const ba = encodeNamePair(b, a);
      expect(ab.ok && ba.ok, `pair failed for ${a} + ${b}`).toBe(true);
      if (!ab.ok || !ba.ok) continue;
      expect(ab.pair.bits).toEqual(ba.pair.bits);
      expect(decodeNamePair(ab.pair.bits).displayLabel).toBe(ab.pair.displayLabel);

      const ga = generateCombinedKolam(a, b);
      const gb = generateCombinedKolam(b, a);
      expect(ga.ok && gb.ok).toBe(true);
      if (!ga.ok || !gb.ok) continue;
      const sigA = gridSignature(ga.pattern.rows, ga.pattern.cols, ga.pattern.grid);
      const sigB = gridSignature(gb.pattern.rows, gb.pattern.cols, gb.pattern.grid);
      expect(sigA).toBe(sigB);
      expect(seen.has(sigA), `collision for ${a}+${b} vs ${seen.get(sigA)}`).toBe(false);
      seen.set(sigA, `${a}+${b}`);
    }
  });

  it('produces unique grids across all 5 scripts even when variable header lengths share the same grid size', () => {
    const seen = new Map<string, string>();
    const samples = [
      'A', 'AA', 'ADA', 'KAVYA',
      'ಕ', 'ರಾಮ', 'ಕನ್ನಡ',
      'क', 'राम', 'नमस्ते',
      'அ', 'தமிழ்',
      'అ', 'తెలుగు',
    ];
    for (const s of samples) {
      const res = generateKolam(s);
      expect(res.ok, `failed for ${s}`).toBe(true);
      if (!res.ok) continue;
      const sig = gridSignature(res.pattern.rows, res.pattern.cols, res.pattern.grid);
      expect(seen.has(sig), `collision between ${s} and ${seen.get(sig)}`).toBe(false);
      seen.set(sig, s);
    }
  });
});

describe('C4 rotational and D4 mandala symmetry modes', () => {
  it('partitions all internal sites cleanly for C4 and D4 orbits', () => {
    for (let n = 3; n <= 9; n++) {
      const c4 = getRotationalC4Orbits(n);
      expect(c4.length).toBe(getModeCapacity(n, 'c4'));
      const c4Seen = new Set<string>();
      for (const orb of c4) {
        expect(orb.positions.length).toBe(4);
        for (const p of orb.positions) c4Seen.add(`${p.orientation}:${p.row}:${p.col}`);
      }
      expect(c4Seen.size).toBe(getInternalSiteCount(n, n));

      const d4 = getDihedralD4Orbits(n);
      expect(d4.length).toBe(getModeCapacity(n, 'd4'));
      const d4Seen = new Set<string>();
      for (const orb of d4) {
        expect([4, 8]).toContain(orb.positions.length);
        for (const p of orb.positions) d4Seen.add(`${p.orientation}:${p.row}:${p.col}`);
      }
      expect(d4Seen.size).toBe(getInternalSiteCount(n, n));
    }
  });

  it('produces exact symmetry flags and valid one-line curves across all symmetry modes', () => {
    const modes: SymmetryMode[] = ['d2', 'c4', 'd4', 'none'];
    for (const symmetryMode of modes) {
      const base = generateKolam('KAVYA', { symmetryMode, oneLine: false });
      expect(base.ok).toBe(true);
      if (!base.ok) continue;
      if (symmetryMode === 'd2') expect(base.pattern.isFourFoldSymmetric).toBe(true);
      if (symmetryMode === 'c4') expect(base.pattern.symmetryFlags.rotational90).toBe(true);
      if (symmetryMode === 'd4') expect(base.pattern.symmetryFlags.eightFold).toBe(true);

      const ol = generateKolam('KAVYA', { symmetryMode, oneLine: true });
      expect(ol.ok).toBe(true);
      if (!ol.ok) continue;
      expect(ol.pattern.loopCount).toBe(1);
    }
  });
});

describe('one-line merge timeline & hit testing', () => {
  it('records strictly decreasing loop counts down to 1', () => {
    const res = generateKolam('PRIYA', { symmetryMode: 'd2', oneLine: true });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const timeline = buildOneLineTimeline(res.pattern.baseGrid, res.pattern.flips);
    expect(timeline.length).toBeGreaterThan(1);
    expect(timeline[0]!.loopCount).toBe(res.pattern.baseLoopCount);
    expect(timeline[timeline.length - 1]!.loopCount).toBe(1);
    for (let i = 1; i < timeline.length; i++) {
      expect(timeline[i]!.loopCount).toBeLessThan(timeline[i - 1]!.loopCount);
      expect(timeline[i]!.flippedSites.length).toBeGreaterThan(0);
    }
  });

  it('detects the exact loop under a curve point via findClosestLoop', () => {
    const res = generateKolam('KAVYA', { symmetryMode: 'd2', oneLine: false });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    for (const loop of res.pattern.geometry.loops) {
      const seg = loop.segments[0]!;
      const mid = sampleCubicBezier(seg, 0.5);
      const hit = findClosestLoop(res.pattern.geometry, mid.x, mid.y, 0.4);
      expect(hit).not.toBeNull();
      expect(hit!.loopId).toBe(loop.id);
    }
    expect(findClosestLoop(res.pattern.geometry, -10, -10, 0.5)).toBeNull();
  });
});

describe('v2 borders, card framing, occasion captions, animated SVG, URL hash & i18n', () => {
  it('builds valid bounded geometry for all 5 borders across 1:1, 4:5, and 16:9', () => {
    const res = generateKolam('KAVYA');
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const borders: BorderStyle[] = ['none', 'lotus', 'peacock', 'diya', 'mango'];
    const aspects: AspectPreset[] = ['1:1', '4:5', '16:9'];
    const theme = getTheme('rice-red');

    for (const aspect of aspects) {
      for (const border of borders) {
        const layout = computeLayout(res.pattern, border, true, aspect, 'Happy Diwali 2026');
        expect(layout.patternRect.width).toBeGreaterThan(100);
        expect(layout.patternRect.height).toBeGreaterThan(100);
        const shapes = buildBorderShapes(border, layout, theme);
        for (const sh of shapes) {
          if (sh.kind === 'path') {
            expect(sh.d).not.toContain('NaN');
          } else if (sh.kind === 'circle') {
            expect(Number.isFinite(sh.cx) && Number.isFinite(sh.cy)).toBe(true);
          } else if (sh.kind === 'ellipse') {
            expect(Number.isFinite(sh.cx) && Number.isFinite(sh.cy)).toBe(true);
          } else {
            expect(sh.width > 0 && sh.height > 0).toBe(true);
          }
        }

        const svg = renderPatternSvg(res.pattern, {
          border,
          theme: 'rice-red',
          aspect,
          occasion: 'Happy Diwali 2026',
          colorLoops: false,
          showDots: true,
          showMirrors: false,
          showCaption: true,
        });
        expect(svg).toContain('Happy Diwali 2026');
        expect(svg).not.toContain('NaN');
      }
    }
  });

  it('embeds CSS keyframe drawing and reduced-motion override in animated SVG', () => {
    const res = generateKolam('ADA', { oneLine: true });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const animSvg = renderAnimatedPatternSvg(res.pattern, {
      border: 'diya',
      theme: 'turmeric-kumkum',
      aspect: '4:5',
      occasion: 'With Love',
      colorLoops: false,
      showDots: true,
      showMirrors: false,
      showCaption: true,
    });
    expect(animSvg).toContain('@keyframes kw-draw');
    expect(animSvg).toContain('pathLength="1"');
    expect(animSvg).toContain('prefers-reduced-motion: reduce');
    expect(animSvg).toContain('With Love');
  });

  it('round-trips v2 share state and stays backward-compatible with v1 URL hashes', () => {
    const v2: ShareState = {
      name: 'தமிழ்',
      partnerName: 'తెలుగు',
      combineMode: true,
      symmetric: true,
      symmetryMode: 'd4',
      oneLine: true,
      border: 'mango',
      theme: 'forest-sandal',
      aspect: '4:5',
      occasion: 'ಶುಭಾಶಯಗಳು',
      lang: 'kn',
      colorLoops: true,
      showDots: false,
      showMirrors: true,
      showCaption: true,
      speed: 2,
    };
    expect(decodeShareHash(`#${encodeShareHash(v2)}`)).toEqual(v2);

    const legacyDirect = decodeShareHash('#n=Ada&sym=0&br=peacock');
    expect(legacyDirect.symmetryMode).toBe('none');
    expect(legacyDirect.symmetric).toBe(false);
    expect(legacyDirect.border).toBe('peacock');
    expect(legacyDirect.aspect).toBe(DEFAULT_SHARE_STATE.aspect);
    expect(legacyDirect.lang).toBe('en');
  });

  it('keeps English and Kannada UI string dictionaries structurally complete', () => {
    const enKeys = Object.keys(UI_STRINGS.en).sort();
    const knKeys = Object.keys(UI_STRINGS.kn).sort();
    expect(knKeys).toEqual(enKeys);
  });
});
