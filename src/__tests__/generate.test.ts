import { describe, expect, it } from 'vitest';
import { generateKolam } from '../core/generate';
import { getInternalSiteCount, getSymmetricOrbitCount } from '../core/grid';
import type { MirrorGrid } from '../core/types';

function gridSignature(rows: number, cols: number, grid: MirrorGrid): string {
  const v = grid.vertical.map((r) => r.join('')).join('/');
  const h = grid.horizontal.map((r) => r.join('')).join('/');
  return `${rows}x${cols}|V:${v}|H:${h}`;
}

describe('generateKolam', () => {
  it('is strictly deterministic across repeated invocations', () => {
    for (const name of ['ADA', 'PRIYA', 'ಕನ್ನಡ', 'ರಾಮ ರಾವ್']) {
      const a = generateKolam(name);
      const b = generateKolam(name);
      expect(a).toEqual(b);

      const c = generateKolam(name, { oneLine: true });
      const d = generateKolam(name, { oneLine: true });
      expect(c).toEqual(d);
    }
  });

  it('picks the smallest square grid large enough for every encoded bit', () => {
    for (const name of ['A', 'AD', 'ADA', 'KAVYA', 'VIKRAM', 'KARNATAKA', 'ಕನ್ನಡ', 'ವಿಶ್ವೇಶ್ವರಯ್ಯ']) {
      const sym = generateKolam(name, { symmetric: true });
      expect(sym.ok).toBe(true);
      if (sym.ok) {
        const { rows, cols, bits } = sym.pattern;
        expect(rows).toBe(cols);
        expect(getSymmetricOrbitCount(rows, cols)).toBeGreaterThanOrEqual(bits.length);
        if (rows > 3) {
          expect(getSymmetricOrbitCount(rows - 1, cols - 1)).toBeLessThan(bits.length);
        }
      }

      const raw = generateKolam(name, { symmetric: false });
      expect(raw.ok).toBe(true);
      if (raw.ok) {
        const { rows, cols, bits } = raw.pattern;
        expect(rows).toBe(cols);
        expect(getInternalSiteCount(rows, cols)).toBeGreaterThanOrEqual(bits.length);
        if (rows > 3) {
          expect(getInternalSiteCount(rows - 1, cols - 1)).toBeLessThan(bits.length);
        }
      }
    }
  });

  it('guarantees zero pattern collisions across hundreds of English and Kannada names in default mode', () => {
    const names = new Set<string>([
      'A', 'B', 'Z', 'AA', 'AB', 'BA', 'AAA', 'AAAA', 'AAAAA',
      'ADA', 'BOB', 'EVE', 'RAM', 'MAR', 'ARM', 'SAM', 'MAX', 'ZOE',
      'ANANYA', 'AARAV', 'ADITYA', 'ARJUN', 'DEV', 'DIYA', 'ISHA', 'KAVYA',
      'KRISHNA', 'LAKSHMI', 'MAYA', 'MEERA', 'NAINA', 'NEHA', 'PRIYA', 'RAGHAV',
      'ROHAN', 'SAKSHI', 'SARA', 'SHIVA', 'SITA', 'SNEHA', 'TANVI', 'VARUN',
      'VIDYA', 'VIKRAM', 'ZARA', 'RAM RAO', 'RAMRAO', 'LISTEN', 'SILENT',
      'ಕನ್ನಡ', 'ರಾಮ', 'ಸೀತಾ', 'ಕಾವ್ಯ', 'ಗೌರಿ', 'ಆರತಿ', 'ಕೃಷ್ಣ', 'ಲಕ್ಷ್ಮಿ',
      'ಬೆಂಗಳೂರು', 'ಮೈಸೂರು', 'ಕರ್ನಾಟಕ', 'ದೇವ', 'ಪ್ರಿಯ', 'ಅನು', 'ಅನಿ', 'ಅನಿತಾ',
    ]);
    // Add all 26*10 two-letter combinations starting with A..J
    for (let i = 0; i < 26; i++) {
      for (let j = 0; j < 10; j++) {
        names.add(String.fromCharCode(65 + i) + String.fromCharCode(65 + j));
      }
    }

    const seen = new Map<string, string>();
    for (const name of names) {
      const res = generateKolam(name);
      expect(res.ok, `failed for ${name}`).toBe(true);
      if (!res.ok) continue;

      expect(res.pattern.symmetric).toBe(true);
      expect(res.pattern.isFourFoldSymmetric).toBe(true);

      const sig = gridSignature(res.pattern.rows, res.pattern.cols, res.pattern.grid);
      expect(seen.has(sig), `pattern collision between ${name} and ${seen.get(sig)}`).toBe(false);
      seen.set(sig, name);
    }
  });

  it('produces a single continuous loop in one-line mode for every tested name', () => {
    const names = [
      'A', 'ADA', 'KAVYA', 'VIKRAM', 'KARNATAKA', 'ANANYA', 'ROHAN',
      'ಕನ್ನಡ', 'ರಾಮ', 'ಬೆಂಗಳೂರು', 'ಕೃಷ್ಣಮೂರ್ತಿ',
    ];
    for (const name of names) {
      const res = generateKolam(name, { symmetric: true, oneLine: true });
      expect(res.ok).toBe(true);
      if (!res.ok) continue;

      expect(res.pattern.loopCount).toBe(1);
      expect(res.pattern.flips.length).toBe(res.pattern.baseLoopCount - 1);
      expect(res.pattern.trace.loops[0]?.segmentCount).toBe(4 * res.pattern.rows * res.pattern.cols);
    }
  });

  it('gives distinct outputs when switching between English and Kannada scripts', () => {
    const en = generateKolam('KANNADA');
    const kn = generateKolam('ಕನ್ನಡ');
    expect(en.ok && kn.ok).toBe(true);
    if (!en.ok || !kn.ok) return;

    expect(en.pattern.script).toBe('english');
    expect(kn.pattern.script).toBe('kannada');
    expect(gridSignature(en.pattern.rows, en.pattern.cols, en.pattern.grid)).not.toBe(
      gridSignature(kn.pattern.rows, kn.pattern.cols, kn.pattern.grid),
    );
  });
});
