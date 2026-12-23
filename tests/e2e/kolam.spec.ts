import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { generateKolam } from '../../src/core/generate';
import { sampleCubicBezier } from '../../src/core/geometry';
import { computeLayout } from '../../src/render/layout';
import { hexToRgb } from '../../src/render/materials/prng';
import { THEMES } from '../../src/render/themes';

const SHOT_DIR = join(process.cwd(), 'tests', 'e2e', 'screenshots');
mkdirSync(SHOT_DIR, { recursive: true });

// Run the full suite on local Chrome and CI's bundled Chromium.
function isPrimaryProject(name: string): boolean {
  return name === 'chrome' || name === 'chromium';
}

function readPngDimensions(buf: Buffer): { width: number; height: number } {
  // Verify PNG signature
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    expect(buf[i]).toBe(sig[i]);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

async function waitForComplete(page: Page): Promise<void> {
  await expect(page.locator('#progress-label')).toHaveText('100%', { timeout: 12_000 });
}

async function ensureFramingOpen(page: Page): Promise<void> {
  const details = page.locator('details', { has: page.locator('#ui-section-framing') });
  const isOpen = await details.evaluate((el) => (el as HTMLDetailsElement).open);
  if (!isOpen) await page.click('#ui-section-framing');
}

test.describe('Kolam Writer production-hardening E2E', () => {
  test('Bugs 1-3: hidden inputs, joiner button scoping, mode switching, ARIA, swap, and samples', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');

    // Bug 1: single and pair inputs must NOT show simultaneously
    await expect(page.locator('#single-inputs')).toBeVisible();
    await expect(page.locator('#pair-inputs')).toBeHidden();
    await expect(page.locator('#pair-a-input')).not.toBeVisible();

    // Bug 2: "Remove invisible joiners" must stay hidden on unrelated errors
    await page.fill('#name-input', 'Ada123');
    await expect(page.locator('#name-error')).toBeVisible();
    await expect(page.locator('#name-error')).toContainText('Unsupported characters');
    await expect(page.locator('#strip-joiners-btn')).toBeHidden();
    await expect(page.locator('#name-input')).toHaveAttribute('aria-invalid', 'true');

    // Joiner error DOES reveal the button, and clicking it fixes the input
    await page.fill('#name-input', 'ರ\u0CCD\u200Dಮ');
    await expect(page.locator('#strip-joiners-btn')).toBeVisible();
    await page.click('#strip-joiners-btn');
    await expect(page.locator('#name-error')).toBeHidden();
    await expect(page.locator('#strip-joiners-btn')).toBeHidden();
    await expect(page.locator('#name-input')).not.toHaveAttribute('aria-invalid');

    // Bug 3: keyboard tab switching keeps state & ARIA synced
    await page.fill('#name-input', 'ADA');
    await page.focus('#tab-single');
    await expect(page.locator('#tab-single')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#tab-single')).toHaveAttribute('tabindex', '0');
    await expect(page.locator('#tab-pair')).toHaveAttribute('tabindex', '-1');

    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#tab-pair')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#single-inputs')).toBeHidden();
    await expect(page.locator('#pair-inputs')).toBeVisible();
    await expect(page.locator('#pair-a-input')).toHaveValue('ADA');
    // Only missing second field should be aria-invalid
    await expect(page.locator('#pair-a-input')).not.toHaveAttribute('aria-invalid');
    await expect(page.locator('#pair-b-input')).toHaveAttribute('aria-invalid', 'true');

    // Pair sample chip fills both fields and draws
    await page.locator('#sample-chips button', { hasText: 'RAM + SITA' }).click();
    await expect(page.locator('#pair-a-input')).toHaveValue('RAM');
    await expect(page.locator('#pair-b-input')).toHaveValue('SITA');
    await expect(page.locator('#name-error')).toBeHidden();
    await waitForComplete(page);
    const canvasBeforeSwap = await page.locator('#kolam-canvas').screenshot();

    // Swap yields identical canvas pixels
    await page.click('#swap-btn');
    await expect(page.locator('#pair-a-input')).toHaveValue('SITA');
    await expect(page.locator('#pair-b-input')).toHaveValue('RAM');
    const canvasAfterSwap = await page.locator('#kolam-canvas').screenshot();
    expect(Buffer.compare(canvasBeforeSwap, canvasAfterSwap)).toBe(0);

    // Switch back to single via ArrowLeft keeps valid name
    await page.focus('#tab-pair');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#single-inputs')).toBeVisible();
    await expect(page.locator('#pair-inputs')).toBeHidden();
    await expect(page.locator('#name-input')).toHaveValue('SITA');
    await expect(page.locator('#name-error')).toBeHidden();

    expect(errors).toEqual([]);
  });

  test('all 5 scripts, symmetry modes, one-line symmetry note, merge player, animation controls & shortcuts', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');

    // All 5 scripts generate cleanly and complete immediately under reduced motion
    for (const sample of ['ADA', 'ಕನ್ನಡ', 'नमस्ते', 'தமிழ்', 'తెలుగు']) {
      await page.fill('#name-input', sample);
      await expect(page.locator('#name-error')).toBeHidden();
      await waitForComplete(page);
    }

    // Check D2 -> one-line symmetry explanation for PRIYA
    await page.fill('#name-input', 'PRIYA');
    await page.click('#toggle-oneline');
    await waitForComplete(page);
    await expect(page.locator('#symmetry-note')).toBeVisible();
    await expect(page.locator('#symmetry-note')).toContainText('Requested 4-fold (D₂)');
    await expect(page.locator('#symmetry-note')).toContainText('achieved Asymmetric');
    await expect(page.locator('#merge-bar')).toBeVisible();

    await page.screenshot({ path: join(SHOT_DIR, 'desktop-1440-priya-oneline.png'), fullPage: true });

    // Start "Watch loops merge" player and verify step status appears, then exit
    await page.click('[data-speed="4"]');
    await page.click('#merge-toggle-btn');
    await expect(page.locator('#merge-status')).toBeVisible();
    await expect(page.locator('#merge-status')).toContainText('Start: 12 loops');
    await page.click('#merge-toggle-btn');
    await expect(page.locator('#merge-status')).toBeHidden();

    // Switch to 8-fold mandala (D4) and Peacock border for screenshot
    await page.click('#toggle-oneline');
    await page.click('[data-symmetry="d4"]');
    await page.click('[data-border="peacock"]');
    await waitForComplete(page);

    // Animation controls: replay, pause, scrub, typing shortcuts guard
    await page.click('#replay-btn');
    await expect(page.locator('#play-pause-btn')).toHaveText('Pause');
    await page.click('#play-pause-btn');
    await expect(page.locator('#play-pause-btn')).toHaveText('Play');

    await page.locator('#scrub-slider').fill('500');
    await page.locator('#scrub-slider').dispatchEvent('input');
    await expect(page.locator('#progress-label')).toHaveText('50%');

    // Space and r inside inputs must NOT trigger playback shortcuts
    await ensureFramingOpen(page);
    await page.focus('#occasion-input');
    await page.keyboard.type('For r space');
    await expect(page.locator('#progress-label')).toHaveText('50%');
    await expect(page.locator('#occasion-input')).toHaveValue('For r space');

    // Open How it works drawer and test interactive mini sandbox
    await page.click('#open-how-btn');
    await expect(page.locator('.drawer-dialog')).toBeVisible();
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-how-it-works.png') });
    await page.keyboard.press('Escape');
    await expect(page.locator('.drawer-dialog')).toBeHidden();

    expect(errors).toEqual([]);
    await context.close();
  });

  test('share links (v2, legacy v1, malformed, back/forward, clipboard failure) and SVG/PNG/Animated SVG/WebM exports', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    // Legacy v1 link (#n=Ada&sym=0&br=peacock)
    await page.goto('/#n=Ada&sym=0&br=peacock');
    await expect(page.locator('#name-input')).toHaveValue('Ada');
    await expect(page.locator('[data-symmetry="none"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-border="peacock"]')).toHaveAttribute('aria-pressed', 'true');

    // Full v2 Kannada UI + mixed pair + 4:5 card + occasion line
    const v2Hash =
      '#n=' +
      encodeURIComponent('தமிழ்') +
      '&b=' +
      encodeURIComponent('తెలుగు') +
      '&pair=1&sm=d4&line=0&br=diya&th=turmeric-kumkum&ar=4:5&occ=' +
      encodeURIComponent('ಶುಭಾಶಯಗಳು') +
      '&lang=kn';
    await page.goto('/' + v2Hash);
    await expect(page.locator('#ui-app-title')).toHaveText('ಕೋಲಂ ರೈಟರ್');
    await expect(page.locator('#pair-a-input')).toHaveValue('தமிழ்');
    await expect(page.locator('#pair-b-input')).toHaveValue('తెలుగు');
    await ensureFramingOpen(page);
    await expect(page.locator('[data-aspect="4:5"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-border="diya"]')).toHaveAttribute('aria-pressed', 'true');
    await waitForComplete(page);

    // Back/forward navigation restores legacy v1 link
    await page.goBack();
    await expect(page.locator('#name-input')).toHaveValue('Ada');
    await page.goForward();
    await expect(page.locator('#pair-a-input')).toHaveValue('தமிழ்');

    // Malformed hash falls back safely with zero crash
    await page.goto('/#n=%E0%A4%A&br=bogus&th=nope&sp=999');
    await expect(page.locator('[data-border="lotus"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-speed="4"]')).toHaveAttribute('aria-pressed', 'true');

    // Clipboard failure shows clear feedback
    await page.goto('/#n=KAVYA&br=peacock&ar=4:5&occ=Happy+Diwali+2026');
    await waitForComplete(page);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('denied')) },
      });
    });
    await page.click('#copy-link-btn');
    await expect(page.locator('#share-toast')).toContainText('Copy failed');

    // Static SVG export
    const [svgDl] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#download-svg-btn'),
    ]);
    expect(svgDl.suggestedFilename()).toBe('kolam-writer-kavya-d2.svg');
    const svgPath = await svgDl.path();
    const svgText = readFileSync(svgPath!, 'utf8');
    expect(svgText).toContain('<svg ');
    expect(svgText).toContain('Happy Diwali 2026');
    expect(svgText).not.toContain('Copy shareable link');
    expect(svgText).not.toContain('How it works');
    const xmlValid = await page.evaluate((xml) => {
      const doc = new DOMParser().parseFromString(xml, 'image/svg+xml');
      return !doc.querySelector('parsererror');
    }, svgText);
    expect(xmlValid).toBe(true);

    // Animated SVG export
    const [animDl] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#download-anim-svg-btn'),
    ]);
    expect(animDl.suggestedFilename()).toBe('kolam-writer-kavya-d2-animated.svg');
    const animText = readFileSync((await animDl.path())!, 'utf8');
    expect(animText).toContain('@keyframes kw-draw');

    // PNG export (4:5 => 1440 x 1800)
    const [pngDl] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#download-png-btn'),
    ]);
    expect(pngDl.suggestedFilename()).toBe('kolam-writer-kavya-d2.png');
    const pngBuf = readFileSync((await pngDl.path())!);
    expect(readPngDimensions(pngBuf)).toEqual({ width: 1440, height: 1800 });

    // 16:9 wide card + long Indic caption screenshot & PNG check
    await ensureFramingOpen(page);
    await page.click('[data-aspect="16:9"]');
    await page.click('[data-border="mango"]');
    await page.fill('#occasion-input', 'ಶುಭಾಶಯಗಳು · Happy New Year 2027');
    await waitForComplete(page);
    await page.screenshot({ path: join(SHOT_DIR, 'desktop-16-9-mango.png') });

    const [widePng] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#download-png-btn'),
    ]);
    expect(readPngDimensions(readFileSync((await widePng.path())!))).toEqual({
      width: 1920,
      height: 1080,
    });

    // WebM video export check: must either produce a valid EBML WebM (>1 KB) or fail gracefully (never download a broken stub)
    if (isPrimaryProject(testInfo.project.name) && (await page.locator('#download-webm-btn').isEnabled())) {
      await page.click('[data-speed="4"]');
      const outcome = await Promise.all([
        page.click('#download-webm-btn'),
        Promise.race([
          page.waitForEvent('download', { timeout: 12_000 }).then((dl) => ({ kind: 'download' as const, dl })),
          page.locator('#share-toast').filter({ hasText: /WebM/ }).waitFor({ timeout: 12_000 }).then(() => ({ kind: 'toast' as const })),
        ]),
      ]).then(([, res]) => res);

      if (outcome.kind === 'download') {
        expect(outcome.dl.suggestedFilename()).toBe('kolam-writer-kavya-d2-animated.webm');
        const webmBuf = readFileSync((await outcome.dl.path())!);
        expect(webmBuf.length).toBeGreaterThan(1024);
        expect([webmBuf[0], webmBuf[1], webmBuf[2], webmBuf[3]]).toEqual([0x1a, 0x45, 0xdf, 0xa3]);
      } else {
        await expect(page.locator('#share-toast')).toContainText('Animated SVG');
        await expect(page.locator('#download-webm-btn')).toBeEnabled();
      }
    }

    expect(errors).toEqual([]);
  });

  test('responsive matrix (320/375/768/1024/1440 portrait & landscape), 24px targets & axe WCAG 2.2 AA', async ({ page }, testInfo) => {
    const viewports = [
      { width: 320, height: 640 },
      { width: 375, height: 812 },
      { width: 812, height: 375 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
    ];

    await page.goto('/#n=KAVYA&br=lotus');
    await waitForComplete(page);

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `horizontal overflow at ${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);

      if (isPrimaryProject(testInfo.project.name) && vp.width === 375 && vp.height === 812) {
        await page.screenshot({ path: join(SHOT_DIR, 'mobile-375-single.png'), fullPage: true });
      }
    }

    // Check WCAG 2.2 AA 24x24px minimum target size for visible buttons & inputs at 375px
    await page.setViewportSize({ width: 375, height: 812 });
    const smallTargets = await page.evaluate(() => {
      const bad: string[] = [];
      const nodes = document.querySelectorAll('button, input[type="checkbox"], input[type="text"]');
      for (const el of nodes) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (rect.width < 24 || rect.height < 24) {
          bad.push(`${el.tagName}#${el.id || el.className}: ${rect.width.toFixed(1)}x${rect.height.toFixed(1)}`);
        }
      }
      return bad;
    });
    expect(smallTargets, `targets smaller than 24px: ${smallTargets.join(', ')}`).toEqual([]);

    // Run axe WCAG 2.2 AA audit across all 5 themes
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const theme of ['rice-red', 'turmeric-kumkum', 'indigo-ivory', 'forest-sandal', 'slate-chalk']) {
      await page.click(`[data-theme="${theme}"]`);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        results.violations,
        `axe violations on theme ${theme}: ${JSON.stringify(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.length })), null, 2)}`,
      ).toEqual([]);
    }
  });

  test('service worker: fresh install, cache isolation, obsolete cleanup, offline start & SVG export, online recovery', async ({ browser, baseURL }, testInfo) => {
    test.skip(!isPrimaryProject(testInfo.project.name), 'Run full SW lifecycle on the primary project');

    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();

    // Seed sibling app cache + obsolete kolam-writer cache BEFORE visiting
    await page.goto('/favicon.svg');
    await page.evaluate(async () => {
      const sibling = await caches.open('sibling-app-keep-v1');
      await sibling.put('/sibling-app/data.json', new Response('{"ok":true}'));
      const oldKw = await caches.open('kolam-writer-obsolete-0000');
      await oldKw.put('/old.js', new Response('// old'));
    });

    // Fresh load registers & activates SW
    await page.goto('/');
    await page.waitForFunction(async () => {
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active && navigator.serviceWorker.controller);
    }, { timeout: 15_000 });

    const cacheKeys = await page.evaluate(() => caches.keys());
    expect(cacheKeys).toContain('sibling-app-keep-v1');
    expect(cacheKeys).not.toContain('kolam-writer-obsolete-0000');
    const activeKw = cacheKeys.find((k) => k.startsWith('kolam-writer-') && k !== 'kolam-writer-fonts-v1');
    expect(activeKw).toBeTruthy();

    const precachedEntries = await page.evaluate(async (name) => {
      const cache = await caches.open(name!);
      const reqs = await cache.keys();
      return reqs.map((r) => new URL(r.url).pathname);
    }, activeKw);
    expect(precachedEntries).toContain('/index.html');
    expect(precachedEntries.some((p) => p.startsWith('/assets/') && p.endsWith('.js'))).toBe(true);
    expect(precachedEntries.some((p) => p.startsWith('/assets/') && p.endsWith('.css'))).toBe(true);
    expect(precachedEntries).toContain('/manifest.webmanifest');
    expect(precachedEntries).toContain('/icons/icon-192.png');
    expect(precachedEntries).toContain('/icons/icon-512.png');
    expect(precachedEntries).toContain('/icons/icon-maskable-512.png');

    // Go OFFLINE immediately after first load (no second online reload!)
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#ui-app-title')).toHaveText('Kolam Writer');

    // Generate pattern & export SVG completely offline
    await page.fill('#name-input', 'ಕನ್ನಡ');
    await expect(page.locator('#name-error')).toBeHidden();
    await waitForComplete(page);
    const [offSvg] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#download-svg-btn'),
    ]);
    expect(offSvg.suggestedFilename()).toBe('kolam-writer-ಕನ್ನಡ-d2.svg');

    // Recover online cleanly
    await context.setOffline(false);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#ui-app-title')).toHaveText('Kolam Writer');

    await context.close();
  });

  test('V3.0: materials, surfaces, keepsake card, transparent PNG, PDF, presentation mode, collection & axe', async ({ page }, testInfo) => {
    test.skip(!isPrimaryProject(testInfo.project.name), 'Run V3.0 visual & export checks on the primary project');
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto('/#n=KAVYA&br=peacock&mat=rice-flour&surf=red-oxide');
    await waitForComplete(page);
    await page.screenshot({ path: join(SHOT_DIR, 'v3-rice-flour-red-oxide.png') });

    // Switch to Gold Foil on Dark Granite + D4 mandala
    await page.click('[data-symmetry="d4"]');
    await page.click('[data-material="gold-foil"]');
    await page.click('[data-surface="dark-granite"]');
    await waitForComplete(page);
    const goldShotA = await page.locator('#kolam-canvas').screenshot();
    // Deterministic texture check: re-clicking same surface/material yields identical pixels
    await page.click('[data-material="vector"]');
    await page.click('[data-material="gold-foil"]');
    await waitForComplete(page);
    const goldShotB = await page.locator('#kolam-canvas').screenshot();
    expect(Buffer.compare(goldShotA, goldShotB)).toBe(0);
    await page.screenshot({ path: join(SHOT_DIR, 'v3-gold-foil-dark-granite.png') });

    // Ink on Handmade Cotton Paper with keepsake card (A4 + occasion + sender + Kannada message)
    await page.click('[data-material="ink-paper"]');
    await page.click('[data-surface="handmade-paper"]');
    await ensureFramingOpen(page);
    await page.click('[data-aspect="a4"]');
    await page.fill('#occasion-input', 'Happy Diwali 2026');
    await page.fill('#sender-input', 'With love, Ananya');
    await page.fill('#message-input', 'ಶುಭಾಶಯಗಳು · May your home be bright and peaceful.');
    await waitForComplete(page);
    await page.screenshot({ path: join(SHOT_DIR, 'v3-ink-handmade-paper.png') });

    // Transparent PNG export (RGBA colorType === 6)
    const [transDl] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#download-transparent-btn'),
    ]);
    expect(transDl.suggestedFilename()).toContain('-transparent');
    const transBuf = readFileSync((await transDl.path())!);
    expect(readPngDimensions(transBuf).width).toBeGreaterThan(1000);
    expect(transBuf[25]).toBe(6); // PNG IHDR color type 6 = RGBA

    // Print PDF export (valid PDF 1.4 A4)
    const [pdfDl] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#download-pdf-btn'),
    ]);
    expect(pdfDl.suggestedFilename()).toMatch(/\.pdf$/);
    const pdfBuf = readFileSync((await pdfDl.path())!);
    const pdfText = pdfBuf.toString('latin1');
    expect(pdfText.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdfText).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(pdfText.trimEnd().endsWith('%%EOF')).toBe(true);

    // Save to Local Collection, inspect Collection view, favourite, duplicate, delete & axe check
    await page.click('#save-collection-btn');
    await expect(page.locator('#share-toast')).toContainText('Collection');
    await page.click('#nav-collection');
    await expect(page.locator('#collection-panel')).toBeVisible();
    await expect(page.locator('#workspace-main')).toBeHidden();
    await expect(page.locator('.collection-card')).toHaveCount(1);
    await page.screenshot({ path: join(SHOT_DIR, 'v3-collection-view.png'), fullPage: true });

    const colAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(colAxe.violations, JSON.stringify(colAxe.violations.map((v) => v.id))).toEqual([]);

    await page.locator('.icon-star').first().click();
    await page.click('#collection-fav-filter');
    await expect(page.locator('.collection-card')).toHaveCount(1);
    await page.click('#collection-fav-filter');
    await page.locator('.collection-card button', { hasText: 'Duplicate' }).first().click();
    await expect(page.locator('.collection-card')).toHaveCount(2);
    await page.locator('.collection-card button', { hasText: 'Delete' }).first().click();
    await expect(page.locator('.collection-card')).toHaveCount(1);

    // Direct shareable presentation-mode link opens overlay with muted sound by default
    await page.goto('/#n=KAVYA&mat=gold-foil&surf=dark-granite&br=diya&occ=With+Love&msg=Bright+blessings&from=Ananya&present=1');
    await expect(page.locator('#presentation-overlay')).toBeVisible();
    await expect(page.locator('#present-sound-btn')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#present-name')).toHaveText('KAVYA');
    await expect(page.locator('#present-message')).toContainText('Bright blessings');
    await page.waitForTimeout(350);
    await page.screenshot({ path: join(SHOT_DIR, 'v3-presentation-mode.png') });
    await page.keyboard.press('Escape');
    await expect(page.locator('#presentation-overlay')).toBeHidden();

    expect(errors).toEqual([]);
  });

  test('V3.1: Studio editor, Merge Lab, Decoder 7-step trace, Embedded SVG spec, Learn lab, Challenges & axe', async ({ page }, testInfo) => {
    test.skip(!isPrimaryProject(testInfo.project.name), 'Run V3.1 exploration checks on the primary project');
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto('/#n=KAVYA&sym=1');
    await waitForComplete(page);

    // Optional Math Analysis dashboard + bit-to-mirror highlighting
    await page.locator('#analysis-details summary').click();
    await expect(page.locator('#analysis-grid')).toContainText('8×8 (64 dots)');
    await page.locator('#analysis-traces button').first().click();
    await expect(page.locator('#toggle-mirrors')).toBeChecked();

    // Embedded portable SVG spec round-trip into Decoder
    await page.check('#toggle-embed-spec');
    const [specSvgDl] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#download-svg-btn'),
    ]);
    const specSvgText = readFileSync((await specSvgDl.path())!, 'utf8');
    expect(specSvgText).toContain('<metadata id="kw-spec">');

    // Decode tab: paste embedded SVG & verify 7-step decode + Beginner/Advanced toggle
    await page.click('#nav-decode');
    await expect(page.locator('#decode-panel')).toBeVisible();
    await page.fill('#decode-input', specSvgText);
    await page.click('#decode-run-btn');
    await expect(page.locator('#decode-summary')).toContainText('Decoded: KAVYA');
    await expect(page.locator('#decode-steps li')).toHaveCount(7);
    await page.click('#decode-mode-advanced');
    await expect(page.locator('#decode-steps')).toContainText('Tail-reversed slots');
    await page.screenshot({ path: join(SHOT_DIR, 'v31-decode-view.png'), fullPage: true });
    const decAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(decAxe.violations, JSON.stringify(decAxe.violations.map((v) => v.id))).toEqual([]);

    // Studio tab: symmetry-aware editing, Undo/Redo, Strategy Comparison, Auto 1-line & axe
    await page.click('#nav-studio');
    await expect(page.locator('#studio-panel')).toBeVisible();
    await expect(page.locator('#studio-readout')).toContainText('5 loops'); // empty 5x5 => gcd(5,5)=5
    await page.locator('.studio-site').first().click();
    await expect(page.locator('#studio-undo-btn')).toBeEnabled();
    await page.click('#studio-undo-btn');
    await expect(page.locator('#studio-redo-btn')).toBeEnabled();
    await page.click('#studio-redo-btn');
    await page.click('#studio-auto-merge-btn');
    await expect(page.locator('#studio-readout')).toContainText('1 loop');
    await page.screenshot({ path: join(SHOT_DIR, 'v31-studio-view.png'), fullPage: true });
    const stuAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(stuAxe.violations, JSON.stringify(stuAxe.violations.map((v) => v.id))).toEqual([]);

    // Learn tab: interactive experiments + challenge validation & axe
    await page.click('#nav-learn');
    await expect(page.locator('#learn-panel')).toBeVisible();
    await expect(page.locator('#edu-gcd-out')).toContainText('gcd(4, 6) = 2');
    await page.click('#edu-det-btn');
    await expect(page.locator('#edu-det-out')).toContainText('Identical across runs!');
    await page.fill('input[aria-label="Decoded name guess for Decode a Secret Base Grid"]', 'ADA');
    await page.locator('.learn-card', { hasText: 'Decode a Secret Base Grid' }).locator('button', { hasText: 'Check answer' }).click();
    await expect(page.locator('.learn-card', { hasText: 'Decode a Secret Base Grid' })).toContainText('Solved!');
    await page.screenshot({ path: join(SHOT_DIR, 'v31-learn-view.png'), fullPage: true });
    const learnAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(learnAxe.violations, JSON.stringify(learnAxe.violations.map((v) => v.id))).toEqual([]);

    expect(errors).toEqual([]);
  });

  test('V4.0: Traditions regional families, tutorials, printable A4 guide, mobile nav & axe', async ({ page }, testInfo) => {
    test.skip(!isPrimaryProject(testInfo.project.name), 'Run V4.0 heritage checks on the primary project');
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto('/');
    await page.click('#nav-traditions');
    await expect(page.locator('#traditions-panel')).toBeVisible();
    await expect(page.locator('#trad-active-title')).toContainText('Sikku Kolam');

    // Cycle through distinct regional families
    await page.click('[data-trad="diamond-idu-pulli"]');
    await expect(page.locator('#trad-active-title')).toContainText('Idu Pulli Diamond');
    await page.click('[data-trad="andhra-muggu"]');
    await expect(page.locator('#trad-active-title')).toContainText('Muggu Star');
    await page.click('[data-trad="karnataka-rangoli"]');
    await expect(page.locator('#trad-active-title')).toContainText('Rangoli');
    await page.click('[data-trad="kerala-pookalam"]');
    await expect(page.locator('#trad-active-title')).toContainText('Pookalam');

    // Step tutorial player forward & back to full
    await page.click('#trad-tut-next');
    await expect(page.locator('#trad-tut-status')).toContainText('Tutorial step 1');
    await page.click('#trad-tut-full');
    await expect(page.locator('#trad-tut-status')).toContainText('Showing complete pattern');

    // Download physically scaled printable A4 drawing guide SVG
    const [guideDl] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#print-download-svg'),
    ]);
    const guideText = readFileSync((await guideDl.path())!, 'utf8');
    expect(guideText).toContain('width="210mm" height="297mm"');
    expect(guideText).toContain('50 mm (1.97 in) calibration bar');

    // Screenshot showing regional heritage + dot grids + motifs + knowledge
    await page.click('[data-trad="tamil-sikku"]');
    await page.screenshot({ path: join(SHOT_DIR, 'v4-traditions-view.png'), fullPage: true });

    // axe WCAG 2.2 AA check on Traditions view
    const tradAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(tradAxe.violations, JSON.stringify(tradAxe.violations.map((v) => v.id))).toEqual([]);

    // Confirm 0 horizontal overflow on 375px phone with all 6 nav items
    await page.setViewportSize({ width: 375, height: 812 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    // Open a curated inspiration collection straight into Create
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.locator('#trad-collections button', { hasText: 'Open in Create' }).nth(1).click();
    await expect(page.locator('#workspace-main')).toBeVisible();
    await expect(page.locator('#pair-a-input')).toHaveValue('RAM');

    expect(errors).toEqual([]);
  });

  test('print preview tracks the exported spacing, paper, grid and units', async ({ page }) => {
    await page.goto('/');
    await page.click('#nav-traditions');
    const spacing = page.locator('#print-spacing');
    const preview = page.locator('#print-conversion');
    await expect(spacing).toHaveAccessibleName('Dot spacing');
    await spacing.fill('');
    await expect(page.locator('#print-download-svg')).toBeDisabled();
    await spacing.fill('1');
    await expect(preview).toContainText('5.00 mm');
    await expect(preview).toContainText('limited');
    await page.selectOption('#print-unit', 'in');
    await expect(preview).toContainText('25.40 mm');
    await spacing.fill('2');
    await expect(preview).toContainText('36.40 mm');
    await expect(preview).toContainText('Reduced to fit');
    await page.selectOption('#print-paper', 'letter');
    await expect(preview).toContainText('37.58 mm');
    await page.locator('#trad-param-slider').fill('7');
    await expect(preview).toContainText('26.84 mm');
    await page.click('[data-trad="kerala-pookalam"]');
    await expect(spacing).toHaveAccessibleName('Radial ring spacing');
    await expect(preview).toContainText('17.08 mm');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#print-download-svg'),
    ]);
    expect(readFileSync((await download.path())!, 'utf8')).toContain('Radial ring spacing ≈ 17.08 mm');
    await page.click('[data-trad="tamil-sikku"]');
    await expect(spacing).toHaveAccessibleName('Dot spacing');
    await expect(preview).toContainText('26.84 mm');
  });

  test('regression: Color each loop and hover use the assigned palette across materials', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/#n=KAVYA&sm=d2&br=none&cap=0&th=rice-red');
    await waitForComplete(page);

    const result = generateKolam('KAVYA', { symmetryMode: 'd2' });
    if (!result.ok) throw new Error(result.error);
    const layout = computeLayout(result.pattern, 'none', false);
    // Sample away from crossings on two distinct loops (mint and blue).
    const probes = [2, 4].map((id) => {
      const loop = result.pattern.geometry.loops.find((l) => l.id === id)!;
      const pt = sampleCubicBezier(loop.segments[0]!, 0.5);
      return {
        x: (layout.patternRect.x + pt.x * layout.scale) / layout.width,
        y: (layout.patternRect.y + pt.y * layout.scale) / layout.height,
        color: hexToRgb(THEMES['rice-red'].loopPalette[id]!),
      };
    });
    const canvas = page.locator('canvas#kolam-canvas');
    const tooltip = page.locator('#loop-tooltip');
    const toggle = page.locator('#toggle-colorloops');
    const paletteMatches = () => canvas.evaluate((el: HTMLCanvasElement, points) => {
      const ctx = el.getContext('2d')!;
      return points.map(({ x, y, color }) => {
        // Inspect a short stretch of stroke so foil glints cannot hide the base tint.
        const radius = Math.round(el.width * 0.02);
        const pixels = ctx.getImageData(
          Math.round(x * el.width) - radius, Math.round(y * el.height) - radius,
          2 * radius + 1, 2 * radius + 1,
        ).data;
        let matches = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (Math.abs(pixels[i]! - color.r) <= 24 &&
              Math.abs(pixels[i + 1]! - color.g) <= 24 &&
              Math.abs(pixels[i + 2]! - color.b) <= 24) matches++;
        }
        return matches >= 4;
      });
    }, probes);

    for (const mat of ['vector', 'turmeric-kumkum', 'gold-foil'] as const) {
      await page.click(`[data-material="${mat}"]`);
      await toggle.uncheck();
      await waitForComplete(page);
      await canvas.scrollIntoViewIfNeeded();
      const box = (await canvas.boundingBox())!;
      const target = probes[0]!;
      await page.mouse.move(0, 0);
      expect(await paletteMatches(), `${mat} default`).toEqual([false, false]);
      await canvas.hover({ position: { x: box.width * target.x, y: box.height * target.y } });
      await expect(tooltip).toContainText('Loop 3 of');
      expect(await paletteMatches(), `${mat} hover`).toEqual([true, false]);
      await page.mouse.move(0, 0);
      await expect(tooltip).toBeHidden();
      expect(await paletteMatches(), `${mat} pointer leave`).toEqual([false, false]);
      await toggle.check();
      await waitForComplete(page);
      expect(await paletteMatches(), `${mat} colored loops`).toEqual([true, true]);

      if (isPrimaryProject(testInfo.project.name) && mat !== 'vector') {
        await canvas.screenshot({
          path: join(SHOT_DIR, `fix-colorloops-${mat}.png`),
        });
      }
      await canvas.hover({ position: { x: box.width * target.x, y: box.height * target.y } });
      expect(await paletteMatches(), `${mat} dims other loops`).toEqual([true, false]);
      await page.mouse.move(0, 0);
      expect(await paletteMatches(), `${mat} restores other loops`).toEqual([true, true]);
    }
  });
});
