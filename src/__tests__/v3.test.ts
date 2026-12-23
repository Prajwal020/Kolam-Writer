import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHARE_STATE,
  decodeShareHash,
  encodeShareHash,
  generateKolam,
  type AspectPreset,
  type CaptionPosition,
  type ShareState,
} from '../core';
import {
  applyExportScope,
  buildRasterPdf,
  computeExportDimensions,
  computeLayout,
  fbm2D,
  getTheme,
  makeSeed,
  MATERIAL_LIST,
  mulberry32,
  renderPatternSvg,
  resolveEffectivePalette,
  SURFACE_LIST,
  wrapCaptionText,
} from '../render';
import {
  deleteCreation,
  duplicateCreation,
  exportCollectionJson,
  importCollectionJson,
  loadCollection,
  renameCreation,
  saveCreation,
  toggleFavoriteCreation,
  type StorageLike,
} from '../collection/storage';

function makeMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

describe('V3.0 Artistic Experience', () => {
  it('round-trips all V3 share hash fields while preserving default v1/v2 URLs', () => {
    expect(encodeShareHash(DEFAULT_SHARE_STATE)).toBe('');

    const fullV3: ShareState = {
      ...DEFAULT_SHARE_STATE,
      name: 'ಕಾವ್ಯ',
      aspect: 'custom',
      customWidth: 1600,
      customHeight: 2000,
      material: 'gold-foil',
      surface: 'dark-granite',
      particleDensity: 1.5,
      quality: 'high',
      animationStyle: 'golden-reveal',
      captionPosition: 'top',
      typography: 'serif',
      occasion: 'ಶುಭಾಶಯಗಳು',
      sender: 'Ananya',
      message: 'May your home stay bright with joy and curiosity.',
      soundPreset: 'powder',
      presentMode: true,
    };

    const hash = encodeShareHash(fullV3);
    const decoded = decodeShareHash(`#${hash}`);
    expect(decoded).toEqual(fullV3);

    // Invalid V3 values fall back safely & custom dims clamp cleanly
    const bad = decodeShareHash(
      '#n=ADA&mat=plastic&surf=lava&pd=99&q=ultra&anim=boom&cp=middle&ty=comic&ar=custom&cw=10&ch=99999&snd=dubstep',
    );
    expect(bad.material).toBeUndefined();
    expect(bad.surface).toBeUndefined();
    expect(bad.particleDensity).toBe(2);
    expect(bad.quality).toBeUndefined();
    expect(bad.animationStyle).toBeUndefined();
    expect(bad.captionPosition).toBeUndefined();
    expect(bad.typography).toBeUndefined();
    expect(bad.customWidth).toBe(320);
    expect(bad.customHeight).toBe(4000);
    expect(bad.soundPreset).toBeUndefined();
  });

  it('provides deterministic PRNG and noise independent of Math.random', () => {
    const s1 = makeSeed('kw', 'KAVYA', 'rice-flour');
    const s2 = makeSeed('kw', 'KAVYA', 'rice-flour');
    const s3 = makeSeed('kw', 'KAVYA', 'chalk');
    expect(s1).toBe(s2);
    expect(s1).not.toBe(s3);

    const rA = mulberry32(s1);
    const rB = mulberry32(s2);
    for (let i = 0; i < 32; i++) {
      expect(rA()).toBe(rB());
    }
    expect(fbm2D(1.5, 2.5, s1, 3)).toBe(fbm2D(1.5, 2.5, s2, 3));
  });

  it('defines distinct materials and surfaces with readable light-surface contrast', () => {
    expect(MATERIAL_LIST.length).toBe(7);
    expect(SURFACE_LIST.length).toBe(10);
    const paperPalette = resolveEffectivePalette(getTheme('rice-red'), 'handmade-paper');
    expect(paperPalette.isDark).toBe(false);
    expect(paperPalette.stroke).not.toBe('#faf3e4'); // dark ink on ivory paper
    const classicPalette = resolveEffectivePalette(getTheme('rice-red'), 'theme');
    expect(classicPalette).toEqual(getTheme('rice-red'));
  });

  it('computes non-overlapping layouts across all 6 aspects and caption placements', () => {
    const gen = generateKolam('ಕನ್ನಡ', { symmetryMode: 'd2' });
    if (!gen.ok) throw new Error(gen.error);

    const aspects: AspectPreset[] = ['1:1', '4:5', '9:16', '16:9', 'a4', 'custom'];
    const placements: CaptionPosition[] = ['bottom', 'top', 'none'];

    for (const aspect of aspects) {
      for (const captionPosition of placements) {
        const layout = computeLayout(
          gen.pattern,
          'peacock',
          captionPosition !== 'none',
          aspect,
          'Happy Diwali 2026',
          {
            captionPosition,
            sender: 'With love, Ram',
            message: 'ಶುಭಾಶಯಗಳು — Wishing peace, warmth, and bright mornings ahead.',
            customWidth: 1400,
            customHeight: 900,
          },
        );
        expect(layout.patternRect.width).toBeGreaterThan(0);
        expect(layout.patternRect.height).toBeGreaterThan(0);
        expect(layout.borderOuter.x).toBeGreaterThanOrEqual(0);
        expect(layout.borderOuter.y).toBeGreaterThanOrEqual(0);
        expect(layout.borderOuter.x + layout.borderOuter.width).toBeLessThanOrEqual(layout.width + 0.01);
        expect(layout.borderOuter.y + layout.borderOuter.height).toBeLessThanOrEqual(layout.height + 0.01);

        if (captionPosition === 'bottom') {
          expect(layout.occasionY).toBeGreaterThan(layout.borderOuter.y + layout.borderOuter.height - 2);
          expect(layout.subCaptionY).toBeLessThan(layout.height);
        } else if (captionPosition === 'top') {
          expect(layout.subCaptionY).toBeLessThanOrEqual(layout.borderOuter.y + 10);
        }
      }
    }

    const wrapped = wrapCaptionText('SuperlongunbrokenIndicorEnglishwordwithoutspaces12345', 16, 3);
    expect(wrapped.length).toBeGreaterThan(1);
    expect(wrapped.length).toBeLessThanOrEqual(3);
  });

  it('caps export dimensions safely and generates valid escaped SVG & transparent SVG', () => {
    const dims = computeExportDimensions(
      {
        border: 'lotus',
        theme: 'rice-red',
        aspect: 'custom',
        customWidth: 4000,
        customHeight: 4000,
        colorLoops: false,
        showDots: true,
        showMirrors: false,
        showCaption: true,
      },
      'print',
    );
    expect(Math.max(dims.width, dims.height)).toBeLessThanOrEqual(4096);
    expect(dims.width * dims.height).toBeLessThanOrEqual(16_000_000);

    const gen = generateKolam('KAVYA');
    if (!gen.ok) throw new Error(gen.error);

    const goldSvg = renderPatternSvg(gen.pattern, {
      border: 'lotus',
      theme: 'rice-red',
      surface: 'dark-granite',
      material: 'gold-foil',
      colorLoops: false,
      showDots: true,
      showMirrors: false,
      showCaption: true,
      occasion: 'Test <script>&"quote"',
      sender: 'A & B',
      message: 'Warm <wishes>',
    });
    expect(goldSvg).toContain('id="kw-gold"');
    expect(goldSvg).toContain('simplified');
    expect(goldSvg).not.toContain('<script>');
    expect(goldSvg).toContain('&lt;script&gt;&amp;&quot;quote&quot;');
    expect(goldSvg).toContain('&lt;wishes&gt;');

    const transSettings = applyExportScope(
      {
        border: 'peacock',
        theme: 'rice-red',
        colorLoops: false,
        showDots: true,
        showMirrors: false,
        showCaption: true,
      },
      'transparent',
    );
    const transSvg = renderPatternSvg(gen.pattern, transSettings);
    expect(transSvg).not.toContain('id="kw-floor"');
    expect(transSvg).not.toContain('id="kw-border"');
    expect(transSvg).not.toContain('id="kw-caption"');
  });

  it('builds a valid PDF 1.4 document with exact byte-accurate xref offsets', () => {
    // Minimal synthetic JPEG SOI/EOI payload for container structural verification
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
    const pdf = buildRasterPdf({
      jpegBytes: fakeJpeg,
      pixelWidth: 2480,
      pixelHeight: 3508,
      title: 'Kolam Test (A4)',
      pageWidthPt: 595.28,
      pageHeightPt: 841.89,
    });
    const text = new TextDecoder('latin1').decode(pdf);
    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(text).toContain('/Filter /DCTDecode');
    expect(text).toContain('/Title (Kolam Test \\(A4\\))');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);

    // Check every xref offset actually points to its "n 0 obj" marker
    const xrefMatch = text.match(/xref\n0 7\n([\s\S]*?)trailer/);
    expect(xrefMatch).not.toBeNull();
    const lines = xrefMatch![1]!.trim().split('\n');
    expect(lines.length).toBe(7);
    for (let i = 1; i <= 6; i++) {
      const offset = Number(lines[i]!.slice(0, 10));
      expect(text.slice(offset, offset + 7)).toBe(`${i} 0 obj`);
    }
  });

  it('manages local collection CRUD, JSON export/import, corruption, and quota errors', () => {
    const mem = makeMemoryStorage();
    const saved = saveCreation(
      { ...DEFAULT_SHARE_STATE, name: 'PRIYA', material: 'rice-flour', surface: 'red-oxide' },
      undefined,
      mem,
    );
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;

    expect(loadCollection(mem).items).toHaveLength(1);
    expect(renameCreation(saved.data.id, 'Priya Gift', mem).ok).toBe(true);
    expect(toggleFavoriteCreation(saved.data.id, mem).ok).toBe(true);
    const dup = duplicateCreation(saved.data.id, mem);
    expect(dup.ok).toBe(true);

    const exported = exportCollectionJson(loadCollection(mem).items);
    const mem2 = makeMemoryStorage();
    const imported = importCollectionJson(exported, mem2);
    expect(imported.ok).toBe(true);
    if (imported.ok) expect(imported.data.added).toBe(2);

    // Duplicate re-import adds nothing new
    const reimport = importCollectionJson(exported, mem2);
    expect(reimport.ok).toBe(false);

    // Oversized import rejected
    expect(importCollectionJson('x'.repeat(600_000), mem2).ok).toBe(false);

    // Delete works
    expect(deleteCreation(saved.data.id, mem).ok).toBe(true);
    expect(loadCollection(mem).items).toHaveLength(1);

    // Corrupted JSON handled gracefully
    mem.store.set('kolam-writer-collection-v1', '{broken json');
    const badLoad = loadCollection(mem);
    expect(badLoad.items).toEqual([]);
    expect(badLoad.warning).toBeTruthy();

    // QuotaExceededError handled cleanly
    const fullStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        const e = new Error('QuotaExceededError');
        e.name = 'QuotaExceededError';
        throw e;
      },
    };
    const quotaRes = saveCreation({ ...DEFAULT_SHARE_STATE, name: 'ADA' }, 'ADA', fullStorage);
    expect(quotaRes.ok).toBe(false);
    if (!quotaRes.ok) expect(quotaRes.error).toContain('Storage quota');

    // Unavailable storage handled cleanly
    expect(loadCollection(null).warning).toBeTruthy();
  });
});
