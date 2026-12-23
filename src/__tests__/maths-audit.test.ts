import { describe, expect, it } from 'vitest';
import { decodeNamePair, encodeNamePair } from '../core/combine';
import { decodeName, encodeName, INDIC_BLOCKS, stripZeroWidthJoiners } from '../core/encoding';
import { generateCombinedKolam, generateKolam } from '../core/generate';
import { sampleCubicBezier } from '../core/geometry';
import { createEmptyGrid, getModeCapacity } from '../core/grid';
import { gcd } from '../core/math';
import { buildOneLineTimeline, traceMirrorLoops } from '../core/mirrorCurve';
import { truncateGraphemes } from '../core/share';
import type { MirrorGrid, Point, Script, SymmetryMode } from '../core/types';

// Deterministic Mulberry32 PRNG so every audit run is 100% reproducible.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gridSig(grid: MirrorGrid): string {
  return `${grid.rows}x${grid.cols}|V:${grid.vertical.map((r) => r.join('')).join('/')}|H:${grid.horizontal.map((r) => r.join('')).join('/')}`;
}

function allowedCodePoints(script: Script): number[] {
  if (script === 'english') {
    const cps: number[] = [];
    for (let c = 0x41; c <= 0x5a; c++) cps.push(c);
    return cps;
  }
  const spec = INDIC_BLOCKS.find((b) => b.script === script)!;
  const cps: number[] = [];
  for (let c = spec.start; c <= spec.end; c++) {
    if (c >= spec.digitStart && c <= spec.digitEnd) continue;
    cps.push(c);
  }
  return cps;
}

const SCRIPT_POOL: Record<Script, number[]> = {
  english: allowedCodePoints('english'),
  kannada: allowedCodePoints('kannada'),
  devanagari: allowedCodePoints('devanagari'),
  tamil: allowedCodePoints('tamil'),
  telugu: allowedCodePoints('telugu'),
};

const ALL_SCRIPTS: Script[] = ['english', 'kannada', 'devanagari', 'tamil', 'telugu'];

function randomName(rng: () => number, script: Script, len: number, allowSpace = true): string {
  const pool = SCRIPT_POOL[script];
  const chars: string[] = [];
  for (let i = 0; i < len; i++) {
    if (allowSpace && i > 0 && i < len - 1 && chars[i - 1] !== ' ' && rng() < 0.1) {
      chars.push(' ');
    } else {
      chars.push(String.fromCodePoint(pool[Math.floor(rng() * pool.length)]!));
    }
  }
  return chars.join('').normalize('NFC');
}

// Independent group-theoretic symmetry verifier (does NOT call src/core getSymmetryFlags).
function verifyMirrorTransform(
  grid: MirrorGrid,
  mapV: (r: number, c: number) => { o: 'v' | 'h'; r: number; c: number },
  mapH: (r: number, c: number) => { o: 'v' | 'h'; r: number; c: number },
): boolean {
  const read = (o: 'v' | 'h', r: number, c: number) =>
    o === 'v' ? grid.vertical[r]![c]! : grid.horizontal[r]![c]!;
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols - 1; c++) {
      const t = mapV(r, c);
      if (read('v', r, c) !== read(t.o, t.r, t.c)) return false;
    }
  }
  for (let r = 0; r < grid.rows - 1; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const t = mapH(r, c);
      if (read('h', r, c) !== read(t.o, t.r, t.c)) return false;
    }
  }
  return true;
}

function checkIndependentGroupSymmetry(grid: MirrorGrid, mode: SymmetryMode): void {
  const m = grid.rows;
  const n = grid.cols;
  if (mode === 'none') return;

  const hFlipOk = verifyMirrorTransform(
    grid,
    (r, c) => ({ o: 'v', r, c: n - 2 - c }),
    (r, c) => ({ o: 'h', r, c: n - 1 - c }),
  );
  const vFlipOk = verifyMirrorTransform(
    grid,
    (r, c) => ({ o: 'v', r: m - 1 - r, c }),
    (r, c) => ({ o: 'h', r: m - 2 - r, c }),
  );
  const rot180Ok = verifyMirrorTransform(
    grid,
    (r, c) => ({ o: 'v', r: m - 1 - r, c: n - 2 - c }),
    (r, c) => ({ o: 'h', r: m - 2 - r, c: n - 1 - c }),
  );

  if (mode === 'd2' || mode === 'd4') {
    expect(hFlipOk).toBe(true);
    expect(vFlipOk).toBe(true);
    expect(rot180Ok).toBe(true);
  }
  if (mode === 'c4' || mode === 'd4') {
    expect(m).toBe(n);
    const rot90Ok = verifyMirrorTransform(
      grid,
      (r, c) => ({ o: 'h', r: c, c: n - 1 - r }),
      (r, c) => ({ o: 'v', r: c, c: n - 2 - r }),
    );
    const rot270Ok = verifyMirrorTransform(
      grid,
      (r, c) => ({ o: 'h', r: n - 2 - c, c: r }),
      (r, c) => ({ o: 'v', r: n - 1 - c, c: r }),
    );
    expect(rot90Ok).toBe(true);
    expect(rot180Ok).toBe(true);
    expect(rot270Ok).toBe(true);
  }
  if (mode === 'd4') {
    // Main diagonal transpose: (x, y) <-> (y, x) swaps V(r,c) <-> H(c,r)
    const transposeOk = verifyMirrorTransform(
      grid,
      (r, c) => ({ o: 'h', r: c, c: r }),
      (r, c) => ({ o: 'v', r: c, c: r }),
    );
    // Anti-diagonal reflection: (x, y) -> (2n-y, 2n-x)
    const antiDiagOk = verifyMirrorTransform(
      grid,
      (r, c) => ({ o: 'h', r: n - 2 - c, c: n - 1 - r }),
      (r, c) => ({ o: 'v', r: n - 1 - c, c: n - 2 - r }),
    );
    expect(transposeOk).toBe(true);
    expect(antiDiagOk).toBe(true);
  }
}

describe('Phase 3 maths & encoding audit', () => {
  it('round-trips seeded random names across all 5 scripts and lengths 1..32', () => {
    const rng = mulberry32(0x20261223);
    for (const script of ALL_SCRIPTS) {
      for (let len = 1; len <= 32; len++) {
        for (let trial = 0; trial < 6; trial++) {
          const input = randomName(rng, script, len);
          const nfcLen = Array.from(input.normalize('NFC')).length;
          const enc = encodeName(input);
          if (nfcLen > 32) {
            expect(enc).toMatchObject({ ok: false, code: 'TOO_LONG' });
            continue;
          }
          expect(enc.ok, `encode failed for ${script} len=${len} (nfcLen=${nfcLen})`).toBe(true);
          if (!enc.ok) continue;

          const dec = decodeName(enc.encoded.bits);
          expect(dec.script).toBe(script);
          expect(dec.normalizedName).toBe(enc.encoded.normalizedName);
          expect(dec.bits).toEqual(enc.encoded.bits);
        }
      }
    }
  });

  it('guarantees zero base-bit and zero base-grid collisions across exhaustive 1-2 letter English & 1,000 seeded multi-script names', () => {
    const rng = mulberry32(0x5eed1234);
    const seenBits = new Map<string, string>();
    const seenBaseGrid = new Map<string, string>();

    const testSet: string[] = [];
    // Exhaustive all 26 + 676 = 702 one- and two-letter English names
    for (let i = 0; i < 26; i++) {
      const a = String.fromCharCode(65 + i);
      testSet.push(a);
      for (let j = 0; j < 26; j++) {
        testSet.push(a + String.fromCharCode(65 + j));
      }
    }
    // Plus 1,000 seeded random names across all 5 scripts & lengths 1..16
    for (let k = 0; k < 1000; k++) {
      const script = ALL_SCRIPTS[k % ALL_SCRIPTS.length]!;
      const len = 1 + Math.floor(rng() * 16);
      testSet.push(randomName(rng, script, len));
    }

    const uniqueNormalized = new Set<string>();
    for (const raw of testSet) {
      const res = generateKolam(raw, { symmetryMode: 'd2', oneLine: false });
      expect(res.ok, `failed for ${raw}`).toBe(true);
      if (!res.ok) continue;
      const keyName = `${res.pattern.script}:${res.pattern.normalizedName}`;
      if (uniqueNormalized.has(keyName)) continue;
      uniqueNormalized.add(keyName);

      const bitKey = res.pattern.bits.join('');
      expect(seenBits.has(bitKey), `bit collision: ${keyName} vs ${seenBits.get(bitKey)}`).toBe(false);
      seenBits.set(bitKey, keyName);

      const gKey = gridSig(res.pattern.baseGrid);
      expect(seenBaseGrid.has(gKey), `base-grid collision: ${keyName} vs ${seenBaseGrid.get(gKey)}`).toBe(false);
      seenBaseGrid.set(gKey, keyName);

      expect(res.pattern.capacity).toBeGreaterThanOrEqual(res.pattern.bits.length);
      expect(getModeCapacity(res.pattern.rows, 'd2')).toBe(res.pattern.capacity);
    }
  });

  it('measures one-line final-pattern collisions honestly across all 702 1- & 2-letter English names', () => {
    const seenBase = new Set<string>();
    const seenOneLine = new Map<string, string>();
    let oneLineCollisions = 0;
    const collisionExamples: string[] = [];

    for (let i = 0; i < 26; i++) {
      const a = String.fromCharCode(65 + i);
      const batch = [a];
      for (let j = 0; j < 26; j++) batch.push(a + String.fromCharCode(65 + j));
      for (const name of batch) {
        const res = generateKolam(name, { symmetryMode: 'd2', oneLine: true });
        expect(res.ok).toBe(true);
        if (!res.ok) continue;
        expect(res.pattern.loopCount).toBe(1);
        seenBase.add(gridSig(res.pattern.baseGrid));

        const finalKey = gridSig(res.pattern.grid);
        if (seenOneLine.has(finalKey)) {
          oneLineCollisions++;
          if (collisionExamples.length < 5) {
            collisionExamples.push(`${seenOneLine.get(finalKey)} & ${name}`);
          }
        } else {
          seenOneLine.set(finalKey, name);
        }
      }
    }

    // Base grids MUST remain strictly unique (702/702).
    expect(seenBase.size).toBe(702);
    // Log exact one-line collision measurement transparently (never hidden with artificial tweaks).
    console.log(
      `[MATHS AUDIT] 1- & 2-letter English (702 names): base-grid unique=${seenBase.size}/702, one-line unique=${seenOneLine.size}/702, one-line collisions=${oneLineCollisions}${collisionExamples.length ? ` (examples: ${collisionExamples.join(', ')})` : ''}`,
    );

    // Also measure typical 4-8 letter English names (500 seeded unique names).
    const rng = mulberry32(0x1234abcd);
    const typNames = new Set<string>();
    while (typNames.size < 500) {
      typNames.add(randomName(rng, 'english', 4 + Math.floor(rng() * 5), false));
    }
    const typBase = new Set<string>();
    const typOneLine = new Set<string>();
    for (const name of typNames) {
      const res = generateKolam(name, { symmetryMode: 'd2', oneLine: true });
      if (!res.ok) continue;
      typBase.add(gridSig(res.pattern.baseGrid));
      typOneLine.add(gridSig(res.pattern.grid));
    }
    expect(typBase.size).toBe(500);
    console.log(
      `[MATHS AUDIT] 500 seeded 4-8 letter English names: base-grid unique=${typBase.size}/500, one-line unique=${typOneLine.size}/500, one-line collisions=${500 - typOneLine.size}`,
    );
  });

  it('verifies gcd(m, n) empty-grid loops across 1..14 x 1..14', () => {
    for (let m = 1; m <= 14; m++) {
      for (let n = 1; n <= 14; n++) {
        const trace = traceMirrorLoops(createEmptyGrid(m, n));
        expect(trace.loopCount).toBe(gcd(m, n));
        expect(trace.totalSegments).toBe(4 * m * n);
      }
    }
  });

  it('verifies D2, C4, and D4 mathematically and geometrically against independent group definitions', () => {
    const modes: SymmetryMode[] = ['d2', 'c4', 'd4'];
    const names = ['ADA', 'KAVYA', 'ಕನ್ನಡ', 'नमस्ते', 'தமிழ்', 'తెలుగు'];
    for (const mode of modes) {
      for (const name of names) {
        const res = generateKolam(name, { symmetryMode: mode, oneLine: false });
        expect(res.ok).toBe(true);
        if (!res.ok) continue;

        checkIndependentGroupSymmetry(res.pattern.grid, mode);

        // Also check rendered cubic Bézier midpoint symmetry under 90° rotation for C4/D4
        if (mode === 'c4' || mode === 'd4') {
          const { width, loops } = res.pattern.geometry;
          const pts = new Set<string>();
          const samples: Point[] = [];
          const key = (p: Point) => `${p.x.toFixed(5)},${p.y.toFixed(5)}`;
          for (const loop of loops) {
            for (const seg of loop.segments) {
              const mid = sampleCubicBezier(seg, 0.5);
              samples.push(mid);
              pts.add(key(mid));
            }
          }
          for (const p of samples) {
            expect(pts.has(key({ x: width - p.y, y: p.x }))).toBe(true);
          }
        }
      }
    }
  });

  it('verifies one-line termination, valid geometry, and timeline consistency across seeded names and all 4 modes', () => {
    const rng = mulberry32(0xc0ffee);
    const modes: SymmetryMode[] = ['d2', 'c4', 'd4', 'none'];
    for (const mode of modes) {
      for (let i = 0; i < 20; i++) {
        const script = ALL_SCRIPTS[i % ALL_SCRIPTS.length]!;
        const len = 1 + Math.floor(rng() * 10);
        const name = randomName(rng, script, len);
        const res = generateKolam(name, { symmetryMode: mode, oneLine: true });
        expect(res.ok).toBe(true);
        if (!res.ok) continue;

        const p = res.pattern;
        expect(p.loopCount).toBe(1);
        expect(p.trace.loops[0]?.segmentCount).toBe(4 * p.rows * p.cols);

        const timeline = buildOneLineTimeline(p.baseGrid, p.flips);
        expect(timeline[0]!.loopCount).toBe(p.baseLoopCount);
        expect(timeline[timeline.length - 1]!.loopCount).toBe(1);
        expect(gridSig(timeline[timeline.length - 1]!.grid)).toBe(gridSig(p.grid));
        for (let s = 1; s < timeline.length; s++) {
          expect(timeline[s]!.loopCount).toBeLessThan(timeline[s - 1]!.loopCount);
        }
      }
    }
  });

  it('verifies A + B === B + A and capacity >= bits across all 25 script combinations (5 x 5)', () => {
    const rng = mulberry32(0xab1234cd);
    for (const sA of ALL_SCRIPTS) {
      for (const sB of ALL_SCRIPTS) {
        const a = randomName(rng, sA, 1 + Math.floor(rng() * 6), false);
        const b = randomName(rng, sB, 1 + Math.floor(rng() * 6), false);
        const ab = encodeNamePair(a, b);
        const ba = encodeNamePair(b, a);
        expect(ab.ok && ba.ok, `pair failed for ${sA}+${sB}`).toBe(true);
        if (!ab.ok || !ba.ok) continue;

        expect(ab.pair.bits).toEqual(ba.pair.bits);
        expect(decodeNamePair(ab.pair.bits).displayLabel).toBe(ab.pair.displayLabel);

        const gab = generateCombinedKolam(a, b, { symmetryMode: 'd2', oneLine: true });
        const gba = generateCombinedKolam(b, a, { symmetryMode: 'd2', oneLine: true });
        expect(gab.ok && gba.ok).toBe(true);
        if (!gab.ok || !gba.ok) continue;

        expect(gab.pattern.capacity).toBeGreaterThanOrEqual(gab.pattern.bits.length);
        expect(gridSig(gab.pattern.grid)).toBe(gridSig(gba.pattern.grid));
        expect(gab.pattern.loopCount).toBe(1);
      }
    }
  });

  it('handles edge cases: max lengths (32 and 32+32), repeated chars, malformed Unicode, ZWJ/ZWNJ, mixed scripts, NFC/NFD', () => {
    // Max-length single names & 32+32 worst-case Kannada pair
    for (const script of ALL_SCRIPTS) {
      const ch = String.fromCodePoint(SCRIPT_POOL[script][0]!);
      const maxStr = ch.repeat(32);
      const res = generateKolam(maxStr, { symmetryMode: 'd2', oneLine: false });
      expect(res.ok, `max len failed for ${script}`).toBe(true);
      if (res.ok) {
        expect(res.pattern.capacity).toBeGreaterThanOrEqual(res.pattern.bits.length);
      }
      expect(encodeName(ch.repeat(33))).toMatchObject({ ok: false, code: 'TOO_LONG' });
    }
    const maxKnPair = generateCombinedKolam('ಕ'.repeat(32), 'ನ'.repeat(32), {
      symmetryMode: 'd4',
      oneLine: false,
    });
    expect(maxKnPair.ok).toBe(true);
    if (maxKnPair.ok) {
      expect(maxKnPair.pattern.capacity).toBeGreaterThanOrEqual(maxKnPair.pattern.bits.length);
    }

    // Malformed Unicode (lone surrogates, reversed pair, control chars, bidi controls)
    for (const bad of ['\uD800', '\uDC00', '\uDC00\uD800', 'A\u0000B', 'A\u200FB', 'A\u202EB']) {
      expect(encodeName(bad)).toMatchObject({ ok: false, code: 'INVALID_CHARS' });
    }

    // ZWJ / ZWNJ across Indic scripts
    for (const joinerSample of ['ರ\u0CCD\u200Dಮ', 'क\u094D\u200Cष', 'க\u0BCD\u200Dழ', 'క\u0C4D\u200Dర']) {
      const err = encodeName(joinerSample);
      expect(err.ok).toBe(false);
      if (!err.ok) {
        expect(err.code).toBe('INVALID_CHARS');
        expect(err.error.toLowerCase()).toContain('joiner');
      }
      expect(encodeName(stripZeroWidthJoiners(joinerSample)).ok).toBe(true);
    }

    // All 20 ordered mixed-script combinations rejected
    for (const sA of ALL_SCRIPTS) {
      for (const sB of ALL_SCRIPTS) {
        if (sA === sB) continue;
        const mix = `${String.fromCodePoint(SCRIPT_POOL[sA][0]!)} ${String.fromCodePoint(SCRIPT_POOL[sB][0]!)}`;
        expect(encodeName(mix)).toMatchObject({ ok: false, code: 'MIXED_SCRIPT' });
      }
    }

    // NFC vs NFD equivalence for Tamil and Kannada vowel decompositions
    const knC = '\u0C95\u0CCA';
    const knD = '\u0C95\u0CC6\u0CC2';
    expect(encodeName(knC)).toEqual(encodeName(knD));
    const taC = '\u0B95\u0BCA';
    const taD = '\u0B95\u0BC6\u0BBE';
    expect(encodeName(taC)).toEqual(encodeName(taD));

    // NFC composition exclusions: Devanagari U+0958 (क़) decomposes to U+0915 U+093C (2 code points)
    expect(encodeName('\u0958')).toEqual(encodeName('\u0915\u093C'));
    // Truncation must preserve Devanagari & Tamil combining clusters
    expect(truncateGraphemes('नमस्ते', 2)).toBe('नम');
    expect(truncateGraphemes('தமிழ்', 2)).toBe('தமி');
  });

  it('preserves existing v1/v2 canonical shared patterns verbatim', () => {
    const ada = generateKolam('ADA', { symmetryMode: 'd2', oneLine: false });
    expect(ada.ok).toBe(true);
    if (ada.ok) {
      expect(ada.pattern.rows).toBe(7);
      expect(ada.pattern.bits.join('')).toBe('0000010000000001100000');
      expect(ada.pattern.loopCount).toBe(5);
    }

    const priya = generateKolam('PRIYA', { symmetryMode: 'd2', oneLine: true });
    expect(priya.ok).toBe(true);
    if (priya.ok) {
      expect(priya.pattern.rows).toBe(8);
      expect(priya.pattern.baseLoopCount).toBe(12);
      expect(priya.pattern.loopCount).toBe(1);
      expect(priya.pattern.flips.length).toBe(11);
      expect(priya.pattern.isFourFoldSymmetric).toBe(false);
    }

    const kannada = generateKolam('ಕನ್ನಡ', { symmetryMode: 'd2', oneLine: true });
    expect(kannada.ok).toBe(true);
    if (kannada.ok) {
      expect(kannada.pattern.rows).toBe(10);
      expect(kannada.pattern.baseLoopCount).toBe(16);
      expect(kannada.pattern.loopCount).toBe(1);
      expect(kannada.pattern.flips.length).toBe(15);
      expect(kannada.pattern.symmetryFlags.horizontal).toBe(true);
    }

    const rs = generateCombinedKolam('RAM', 'SITA', { symmetryMode: 'd4', oneLine: false });
    expect(rs.ok).toBe(true);
    if (rs.ok) {
      expect(rs.pattern.rows).toBe(14);
      expect(rs.pattern.loopCount).toBe(38);
      expect(rs.pattern.symmetryFlags.eightFold).toBe(true);
    }
  });
});
