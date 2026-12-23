import {
  decodeShareHash,
  encodeShareHash,
  generateCombinedKolam,
  generateKolam,
  stripZeroWidthJoiners,
  type BorderStyle,
  type KolamPattern,
  type ShareState,
  type ThemeId,
} from './core';
import {
  downloadPng,
  downloadSvg,
  drawEmptyPreviewCanvas,
  drawKolamToCanvas,
  getTheme,
  THEME_LIST,
  type RenderSettings,
} from './render';
import { createHowItWorksDrawer } from './ui/howItWorks';
import './styles.css';

const SINGLE_SAMPLES = ['ADA', 'KAVYA', 'ರಾಮ', 'ಕನ್ನಡ', 'ಬೆಂಗಳೂರು'] as const;
const PAIR_SAMPLES: readonly [string, string][] = [
  ['RAM', 'SITA'],
  ['PRIYA', 'ARJUN'],
  ['ರಾಮ', 'ಸೀತಾ'],
  ['ADA', 'ಕನ್ನಡ'],
];
const SPEED_OPTIONS = [0.5, 1, 2, 4] as const;

const THEME_SHORT_NAMES: Record<ThemeId, string> = {
  'rice-red': 'Rice / Red',
  'turmeric-kumkum': 'Turmeric',
  'indigo-ivory': 'Indigo',
  'forest-sandal': 'Forest',
  'slate-chalk': 'Slate',
};

const reducedMotionQuery =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

function prefersReducedMotion(): boolean {
  return reducedMotionQuery?.matches ?? false;
}

function durationMsForPattern(pattern: KolamPattern): number {
  // Smooth duration scaling: ~2.6s for 5×5, ~4.2s for 8×8, capped at 7.2s for huge grids.
  return Math.min(7200, Math.max(2400, 1400 + pattern.geometry.totalLength * 26));
}

function applyThemeToRoot(themeId: ThemeId): void {
  const t = getTheme(themeId);
  const root = document.documentElement.style;
  root.setProperty('--ui-bg', t.uiBg);
  root.setProperty('--ui-surface', t.uiSurface);
  root.setProperty('--ui-surface-alt', t.uiSurfaceAlt);
  root.setProperty('--ui-border', t.uiBorder);
  root.setProperty('--ui-text', t.uiText);
  root.setProperty('--ui-muted', t.uiMuted);
  root.setProperty('--ui-accent', t.uiAccent);
  root.setProperty('--ui-accent-text', t.uiAccentText);
  root.setProperty('--floor-bg', t.floorBg);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', t.floorBg);
}

function mountApp(): void {
  const app = document.getElementById('app');
  if (!app) return;

  let state: ShareState = decodeShareHash(window.location.hash);
  let currentPattern: KolamPattern | null = null;
  let currentError: { message: string; hasJoiner: boolean } | null = null;

  let progress = 0;
  let isPlaying = false;
  let rafId: number | null = null;
  let lastFrameTime = 0;
  let emptyPulse = 0;
  let toastTimer: number | null = null;
  let hashSyncTimer: number | null = null;

  const drawer = createHowItWorksDrawer();

  app.innerHTML = `
    <div class="app-shell">
      <header class="site-header">
        <div class="brand">
          <img class="brand-mark" src="./favicon.svg" alt="" width="42" height="42" />
          <div>
            <h1 class="brand-title">Kolam Writer</h1>
            <p class="brand-subtitle">Names woven into kolam-inspired mirror curves</p>
          </div>
        </div>
        <div class="header-actions">
          <button type="button" id="open-how-btn" class="btn btn-secondary">
            How it works
          </button>
        </div>
      </header>

      <main class="workspace">
        <section class="stage-column" aria-label="Pattern preview">
          <div class="canvas-frame" id="canvas-frame">
            <canvas
              id="kolam-canvas"
              class="kolam-canvas"
              role="img"
              aria-label="Generated kolam-inspired mirror curve canvas"
            ></canvas>
            <div id="empty-overlay" class="empty-overlay">
              <p class="empty-overlay-title">Begin with a name</p>
              <p class="empty-overlay-text">
                Type an English or Kannada name — or pick a sample — to trace a kolam-inspired mirror curve.
              </p>
            </div>
          </div>

          <div class="playback-bar" role="region" aria-label="Animation playback controls">
            <button type="button" id="play-pause-btn" class="btn btn-primary btn-sm" aria-label="Play animation" disabled>
              Play
            </button>
            <button type="button" id="replay-btn" class="btn btn-secondary btn-sm" aria-label="Replay animation" disabled>
              Replay
            </button>
            <div class="scrub-wrap">
              <label for="scrub-slider" class="sr-only">Animation progress</label>
              <input id="scrub-slider" class="scrub-slider" type="range" min="0" max="1000" value="0" disabled />
              <span id="progress-label" class="progress-label">0%</span>
            </div>
            <div class="speed-group" role="group" aria-label="Animation speed">
              ${SPEED_OPTIONS.map(
                (sp) =>
                  `<button type="button" class="speed-btn" data-speed="${sp}" aria-pressed="${sp === state.speed}">${sp}×</button>`,
              ).join('')}
            </div>
          </div>

          <div id="metrics-strip" class="metrics-strip" aria-live="polite"></div>
        </section>

        <aside class="controls-panel" aria-label="Pattern controls">
          <div class="panel-section">
            <div class="mode-tabs" role="tablist" aria-label="Name mode">
              <button type="button" role="tab" id="tab-single" class="mode-tab" aria-selected="true">
                Single Name
              </button>
              <button type="button" role="tab" id="tab-pair" class="mode-tab" aria-selected="false">
                Two Names (A + B)
              </button>
            </div>

            <div id="single-inputs" class="input-group">
              <label for="name-input" class="field-label">Name (English A–Z or Kannada)</label>
              <input
                id="name-input"
                class="text-input"
                type="text"
                maxlength="48"
                placeholder="e.g. Kavya or ಕನ್ನಡ"
                autocomplete="off"
                spellcheck="false"
                aria-describedby="name-helper name-error"
              />
            </div>

            <div id="pair-inputs" class="input-group" hidden>
              <div class="pair-row">
                <div>
                  <label for="pair-a-input" class="field-label">First name</label>
                  <input
                    id="pair-a-input"
                    class="text-input"
                    type="text"
                    maxlength="48"
                    placeholder="e.g. Ram"
                    autocomplete="off"
                    spellcheck="false"
                  />
                </div>
                <button type="button" id="swap-btn" class="btn btn-secondary btn-icon swap-btn" title="Swap names (produces the exact same pattern)" aria-label="Swap first and second name">
                  ⇄
                </button>
                <div>
                  <label for="pair-b-input" class="field-label">Second name</label>
                  <input
                    id="pair-b-input"
                    class="text-input"
                    type="text"
                    maxlength="48"
                    placeholder="e.g. Sita"
                    autocomplete="off"
                    spellcheck="false"
                  />
                </div>
              </div>
              <p class="input-helper">Commutative pairing: A + B always produces the exact same kolam as B + A.</p>
            </div>

            <p id="name-helper" class="input-helper">
              Spaces are supported for multi-word names (up to 32 characters). English and Kannada can be paired in Two Names mode.
            </p>

            <div id="name-error" class="error-box" role="alert" aria-live="polite" hidden>
              <span id="name-error-text"></span>
              <button type="button" id="strip-joiners-btn" class="btn btn-secondary btn-sm" hidden>
                Remove invisible joiners
              </button>
            </div>

            <div id="sample-chips" class="chip-row" aria-label="Sample names"></div>
          </div>

          <div class="panel-section">
            <span class="section-label">Pattern &amp; Overlay</span>
            <div class="toggle-list">
              <label class="toggle-item" for="toggle-symmetric">
                <span class="toggle-copy">
                  <span class="toggle-title">Symmetric mode (4-fold)</span>
                  <span class="toggle-desc">Each bit drives a mirrored group of up to 4 positions</span>
                </span>
                <input id="toggle-symmetric" class="toggle-input" type="checkbox" />
              </label>

              <label class="toggle-item" for="toggle-oneline">
                <span class="toggle-copy">
                  <span class="toggle-title">One-line mode</span>
                  <span class="toggle-desc">Flips bridges between loops until 1 closed line remains</span>
                </span>
                <input id="toggle-oneline" class="toggle-input" type="checkbox" />
              </label>

              <label class="toggle-item" for="toggle-colorloops">
                <span class="toggle-copy">
                  <span class="toggle-title">Color each loop</span>
                  <span class="toggle-desc">Makes separate loops &amp; one-line merges easy to see</span>
                </span>
                <input id="toggle-colorloops" class="toggle-input" type="checkbox" />
              </label>

              <label class="toggle-item" for="toggle-dots">
                <span class="toggle-copy">
                  <span class="toggle-title">Show pulli dots</span>
                  <span class="toggle-desc">Display the underlying m×n dot grid</span>
                </span>
                <input id="toggle-dots" class="toggle-input" type="checkbox" />
              </label>

              <label class="toggle-item" for="toggle-mirrors">
                <span class="toggle-copy">
                  <span class="toggle-title">Show mirrors &amp; flips</span>
                  <span class="toggle-desc">Reveal active mirror bars and one-line flipped bridges</span>
                </span>
                <input id="toggle-mirrors" class="toggle-input" type="checkbox" />
              </label>
            </div>
          </div>

          <div class="panel-section">
            <span class="section-label">Border</span>
            <div class="segmented-3" role="group" aria-label="Border style">
              ${(['none', 'lotus', 'peacock'] as BorderStyle[])
                .map(
                  (br) =>
                    `<button type="button" class="seg-btn" data-border="${br}" aria-pressed="${state.border === br}">${br[0]!.toUpperCase() + br.slice(1)}</button>`,
                )
                .join('')}
            </div>
          </div>

          <div class="panel-section">
            <span class="section-label">Colour Theme</span>
            <div class="theme-grid" role="group" aria-label="Colour theme">
              ${THEME_LIST.map(
                (t) => `
                  <button type="button" class="theme-swatch" data-theme="${t.id}" aria-label="${t.name}" aria-pressed="${state.theme === t.id}" title="${t.name} — ${t.subtitle}">
                    <span class="swatch-disc" style="background: radial-gradient(circle at 45% 40%, ${t.floorBgInner}, ${t.floorBg});">
                      <span class="swatch-diamond" style="border-color: ${t.stroke};"></span>
                    </span>
                    <span class="swatch-name">${THEME_SHORT_NAMES[t.id]}</span>
                  </button>
                `,
              ).join('')}
            </div>
          </div>

          <div class="panel-section">
            <span class="section-label">Share &amp; Export</span>
            <label class="toggle-item" for="toggle-caption">
              <span class="toggle-copy">
                <span class="toggle-title">Include name caption</span>
                <span class="toggle-desc">Add the name and pattern summary below the kolam</span>
              </span>
              <input id="toggle-caption" class="toggle-input" type="checkbox" />
            </label>
            <div class="export-actions">
              <button type="button" id="copy-link-btn" class="btn btn-primary btn-full">
                Copy shareable link
              </button>
              <button type="button" id="download-svg-btn" class="btn btn-secondary" disabled>
                Download SVG
              </button>
              <button type="button" id="download-png-btn" class="btn btn-secondary" disabled>
                Download PNG
              </button>
            </div>
            <p id="share-toast" class="share-toast" role="status" aria-live="polite"></p>
          </div>
        </aside>
      </main>

      <footer class="site-footer">
        <span>Kolam-inspired generative mirror curves · Pure client-side TypeScript, Canvas &amp; SVG · No backend.</span>
        <span>Shortcuts: <kbd>Space</kbd> play/pause · <kbd>R</kbd> replay · <kbd>Esc</kbd> close guide</span>
      </footer>
    </div>
  `;

  // Element refs
  const canvasFrame = document.getElementById('canvas-frame') as HTMLDivElement;
  const canvas = document.getElementById('kolam-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const emptyOverlay = document.getElementById('empty-overlay') as HTMLDivElement;
  const metricsStrip = document.getElementById('metrics-strip') as HTMLDivElement;

  const openHowBtn = document.getElementById('open-how-btn') as HTMLButtonElement;
  const playPauseBtn = document.getElementById('play-pause-btn') as HTMLButtonElement;
  const replayBtn = document.getElementById('replay-btn') as HTMLButtonElement;
  const scrubSlider = document.getElementById('scrub-slider') as HTMLInputElement;
  const progressLabel = document.getElementById('progress-label') as HTMLSpanElement;

  const tabSingle = document.getElementById('tab-single') as HTMLButtonElement;
  const tabPair = document.getElementById('tab-pair') as HTMLButtonElement;
  const singleInputs = document.getElementById('single-inputs') as HTMLDivElement;
  const pairInputs = document.getElementById('pair-inputs') as HTMLDivElement;
  const nameInput = document.getElementById('name-input') as HTMLInputElement;
  const pairAInput = document.getElementById('pair-a-input') as HTMLInputElement;
  const pairBInput = document.getElementById('pair-b-input') as HTMLInputElement;
  const swapBtn = document.getElementById('swap-btn') as HTMLButtonElement;
  const errorBox = document.getElementById('name-error') as HTMLDivElement;
  const errorText = document.getElementById('name-error-text') as HTMLSpanElement;
  const stripJoinersBtn = document.getElementById('strip-joiners-btn') as HTMLButtonElement;
  const sampleChips = document.getElementById('sample-chips') as HTMLDivElement;

  const toggleSymmetric = document.getElementById('toggle-symmetric') as HTMLInputElement;
  const toggleOneLine = document.getElementById('toggle-oneline') as HTMLInputElement;
  const toggleColorLoops = document.getElementById('toggle-colorloops') as HTMLInputElement;
  const toggleDots = document.getElementById('toggle-dots') as HTMLInputElement;
  const toggleMirrors = document.getElementById('toggle-mirrors') as HTMLInputElement;
  const toggleCaption = document.getElementById('toggle-caption') as HTMLInputElement;

  const copyLinkBtn = document.getElementById('copy-link-btn') as HTMLButtonElement;
  const downloadSvgBtn = document.getElementById('download-svg-btn') as HTMLButtonElement;
  const downloadPngBtn = document.getElementById('download-png-btn') as HTMLButtonElement;
  const shareToast = document.getElementById('share-toast') as HTMLParagraphElement;

  const speedButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('.speed-btn'));
  const borderButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-border]'));
  const themeButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-theme]'));

  function getRenderSettings(): RenderSettings {
    return {
      border: state.border,
      theme: state.theme,
      colorLoops: state.colorLoops,
      showDots: state.showDots,
      showMirrors: state.showMirrors,
      showCaption: state.showCaption,
    };
  }

  function resizeCanvas(): void {
    const rect = canvasFrame.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.max(240, Math.round(rect.width * dpr));
    if (canvas.width !== size || canvas.height !== size) {
      canvas.width = size;
      canvas.height = size;
    }
  }

  function renderFrame(): void {
    resizeCanvas();
    if (currentPattern) {
      drawKolamToCanvas(
        ctx,
        currentPattern,
        getRenderSettings(),
        progress,
        canvas.width,
        canvas.height,
      );
      canvas.setAttribute(
        'aria-label',
        `Kolam-inspired mirror curve for ${currentPattern.normalizedName}, ${currentPattern.rows} by ${currentPattern.cols} dots, ${currentPattern.loopCount} loop${currentPattern.loopCount === 1 ? '' : 's'}`,
      );
    } else {
      drawEmptyPreviewCanvas(
        ctx,
        { border: state.border, theme: state.theme },
        canvas.width,
        canvas.height,
        emptyPulse,
      );
      canvas.setAttribute('aria-label', 'Empty dot grid waiting for a name');
    }

    const pct = Math.round(progress * 100);
    scrubSlider.value = String(Math.round(progress * 1000));
    progressLabel.textContent = `${pct}%`;
    playPauseBtn.textContent = isPlaying ? 'Pause' : 'Play';
    playPauseBtn.setAttribute('aria-label', isPlaying ? 'Pause animation' : 'Play animation');
  }

  function stopLoop(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function tick(now: number): void {
    const dt = lastFrameTime === 0 ? 16 : Math.min(64, now - lastFrameTime);
    lastFrameTime = now;

    if (currentPattern && isPlaying) {
      const duration = durationMsForPattern(currentPattern) / state.speed;
      progress = Math.min(1, progress + dt / duration);
      renderFrame();
      if (progress >= 1) {
        isPlaying = false;
        stopLoop();
        renderFrame();
        return;
      }
      rafId = requestAnimationFrame(tick);
      return;
    }

    if (!currentPattern && !prefersReducedMotion()) {
      emptyPulse = (emptyPulse + dt / 4200) % 1;
      renderFrame();
      rafId = requestAnimationFrame(tick);
      return;
    }

    stopLoop();
  }

  function startAnimation(fromStart: boolean): void {
    stopLoop();
    if (!currentPattern) {
      if (!prefersReducedMotion()) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(tick);
      }
      return;
    }
    if (fromStart) {
      progress = 0;
    } else if (progress >= 1) {
      progress = 0;
    }
    isPlaying = true;
    lastFrameTime = 0;
    renderFrame();
    rafId = requestAnimationFrame(tick);
  }

  function showToast(msg: string): void {
    shareToast.textContent = msg;
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      shareToast.textContent = '';
      toastTimer = null;
    }, 2600);
  }

  function scheduleHashSync(): void {
    if (hashSyncTimer !== null) window.clearTimeout(hashSyncTimer);
    hashSyncTimer = window.setTimeout(() => {
      const hash = encodeShareHash(state);
      const next = hash ? `#${hash}` : window.location.pathname + window.location.search;
      window.history.replaceState(null, '', next);
      hashSyncTimer = null;
    }, 120);
  }

  function renderSampleChips(): void {
    sampleChips.innerHTML = '';
    if (state.combineMode) {
      for (const [a, b] of PAIR_SAMPLES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn';
        btn.textContent = `${a} + ${b}`;
        btn.addEventListener('click', () => {
          state = { ...state, name: a, partnerName: b, combineMode: true };
          pairAInput.value = a;
          pairBInput.value = b;
          regenerate(true);
        });
        sampleChips.append(btn);
      }
    } else {
      for (const sample of SINGLE_SAMPLES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn';
        btn.textContent = sample;
        btn.addEventListener('click', () => {
          state = { ...state, name: sample };
          nameInput.value = sample;
          regenerate(true);
        });
        sampleChips.append(btn);
      }
    }
  }

  function syncControls(): void {
    applyThemeToRoot(state.theme);

    tabSingle.classList.toggle('is-active', !state.combineMode);
    tabSingle.setAttribute('aria-selected', String(!state.combineMode));
    tabPair.classList.toggle('is-active', state.combineMode);
    tabPair.setAttribute('aria-selected', String(state.combineMode));
    singleInputs.hidden = state.combineMode;
    pairInputs.hidden = !state.combineMode;

    nameInput.value = state.name;
    pairAInput.value = state.name;
    pairBInput.value = state.partnerName;

    toggleSymmetric.checked = state.symmetric;
    toggleOneLine.checked = state.oneLine;
    toggleColorLoops.checked = state.colorLoops;
    toggleDots.checked = state.showDots;
    toggleMirrors.checked = state.showMirrors;
    toggleCaption.checked = state.showCaption;

    for (const btn of speedButtons) {
      const active = Number(btn.dataset.speed) === state.speed;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of borderButtons) {
      const active = btn.dataset.border === state.border;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of themeButtons) {
      const active = btn.dataset.theme === state.theme;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    renderSampleChips();
  }

  function updateMetricsAndErrors(): void {
    if (currentError) {
      errorBox.hidden = false;
      errorText.textContent = currentError.message;
      stripJoinersBtn.hidden = !currentError.hasJoiner;
      nameInput.classList.add('is-invalid');
      pairAInput.classList.add('is-invalid');
      pairBInput.classList.add('is-invalid');
    } else {
      errorBox.hidden = true;
      errorText.textContent = '';
      stripJoinersBtn.hidden = true;
      nameInput.classList.remove('is-invalid');
      pairAInput.classList.remove('is-invalid');
      pairBInput.classList.remove('is-invalid');
    }

    const hasPattern = currentPattern !== null;
    emptyOverlay.hidden = hasPattern;
    playPauseBtn.disabled = !hasPattern;
    replayBtn.disabled = !hasPattern;
    scrubSlider.disabled = !hasPattern;
    downloadSvgBtn.disabled = !hasPattern;
    downloadPngBtn.disabled = !hasPattern;

    metricsStrip.innerHTML = '';
    if (!currentPattern) return;

    const p = currentPattern;
    const makeChip = (label: string, value: string, highlight = false) => {
      const span = document.createElement('span');
      span.className = highlight ? 'metric-chip is-highlight' : 'metric-chip';
      if (label) {
        span.innerHTML = `${label}: <strong>${value}</strong>`;
      } else {
        span.textContent = value;
      }
      return span;
    };

    metricsStrip.append(makeChip('Grid', `${p.rows}×${p.cols} dots`));
    metricsStrip.append(makeChip('Bits', `${p.bits.length}/${p.capacity}`));
    if (p.oneLine && p.flips.length > 0) {
      metricsStrip.append(makeChip('Loops', `${p.baseLoopCount} → 1 (${p.flips.length} flips)`));
    } else {
      metricsStrip.append(makeChip('Loops', `${p.loopCount}`));
    }
    const symText = p.isFourFoldSymmetric
      ? '4-fold'
      : p.symmetryFlags.horizontal || p.symmetryFlags.vertical || p.symmetryFlags.rotational180
        ? '2-fold'
        : 'Asymmetric';
    metricsStrip.append(makeChip('Symmetry', symText));
    if (p.isCombined) {
      metricsStrip.append(makeChip('', 'A + B = B + A', true));
    }
  }

  function regenerate(shouldAnimate: boolean): void {
    const rawA = state.name;
    const rawB = state.partnerName;
    const isEmpty = state.combineMode
      ? rawA.trim().length === 0 && rawB.trim().length === 0
      : rawA.trim().length === 0;

    if (isEmpty) {
      currentPattern = null;
      currentError = null;
      progress = 0;
      isPlaying = false;
      updateMetricsAndErrors();
      renderFrame();
      if (!prefersReducedMotion()) {
        startAnimation(false);
      }
      scheduleHashSync();
      return;
    }

    const result = state.combineMode
      ? generateCombinedKolam(rawA, rawB, {
          symmetric: state.symmetric,
          oneLine: state.oneLine,
        })
      : generateKolam(rawA, {
          symmetric: state.symmetric,
          oneLine: state.oneLine,
        });

    if (!result.ok) {
      // Keep the empty-state canvas calm when the user is still typing the second name.
      if (state.combineMode && result.code === 'EMPTY') {
        currentPattern = null;
        currentError = { message: 'Enter both names to weave a combined kolam.', hasJoiner: false };
      } else {
        currentPattern = null;
        const hasJoiner =
          result.invalidChars?.some((c) => c === '\u200c' || c === '\u200d') ?? false;
        currentError = { message: result.error, hasJoiner };
      }
      isPlaying = false;
      stopLoop();
      progress = 0;
      updateMetricsAndErrors();
      renderFrame();
      scheduleHashSync();
      return;
    }

    currentPattern = result.pattern;
    currentError = null;
    updateMetricsAndErrors();
    scheduleHashSync();

    if (shouldAnimate && !prefersReducedMotion()) {
      startAnimation(true);
    } else {
      isPlaying = false;
      stopLoop();
      progress = 1;
      renderFrame();
    }
  }

  // Event wiring
  openHowBtn.addEventListener('click', () => drawer.open(currentPattern, openHowBtn));

  playPauseBtn.addEventListener('click', () => {
    if (!currentPattern) return;
    if (isPlaying) {
      isPlaying = false;
      stopLoop();
      renderFrame();
    } else {
      startAnimation(progress >= 1);
    }
  });

  replayBtn.addEventListener('click', () => {
    if (!currentPattern) return;
    // Explicit user replay animates even when reduced motion is enabled.
    stopLoop();
    progress = 0;
    isPlaying = true;
    lastFrameTime = 0;
    renderFrame();
    rafId = requestAnimationFrame(tick);
  });

  scrubSlider.addEventListener('input', () => {
    if (!currentPattern) return;
    isPlaying = false;
    stopLoop();
    progress = Number(scrubSlider.value) / 1000;
    renderFrame();
  });

  for (const btn of speedButtons) {
    btn.addEventListener('click', () => {
      const next = Number(btn.dataset.speed);
      state = { ...state, speed: next };
      for (const b of speedButtons) {
        const active = Number(b.dataset.speed) === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      scheduleHashSync();
    });
  }

  function switchCombineMode(combineMode: boolean): void {
    if (state.combineMode === combineMode) return;
    state = { ...state, combineMode };
    syncControls();
    regenerate(true);
  }

  tabSingle.addEventListener('click', () => switchCombineMode(false));
  tabPair.addEventListener('click', () => switchCombineMode(true));

  tabSingle.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      switchCombineMode(true);
      tabPair.focus();
    }
  });
  tabPair.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      switchCombineMode(false);
      tabSingle.focus();
    }
  });

  nameInput.addEventListener('input', () => {
    state = { ...state, name: nameInput.value };
    regenerate(false);
  });
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && currentPattern) {
      e.preventDefault();
      startAnimation(true);
    }
  });

  pairAInput.addEventListener('input', () => {
    state = { ...state, name: pairAInput.value };
    regenerate(false);
  });
  pairBInput.addEventListener('input', () => {
    state = { ...state, partnerName: pairBInput.value };
    regenerate(false);
  });

  swapBtn.addEventListener('click', () => {
    const a = state.name;
    const b = state.partnerName;
    state = { ...state, name: b, partnerName: a };
    pairAInput.value = b;
    pairBInput.value = a;
    regenerate(false);
    if (currentPattern) {
      showToast('Swapped — exact same kolam (A + B = B + A)');
    }
  });

  stripJoinersBtn.addEventListener('click', () => {
    state = {
      ...state,
      name: stripZeroWidthJoiners(state.name),
      partnerName: stripZeroWidthJoiners(state.partnerName),
    };
    nameInput.value = state.name;
    pairAInput.value = state.name;
    pairBInput.value = state.partnerName;
    regenerate(true);
  });

  toggleSymmetric.addEventListener('change', () => {
    state = { ...state, symmetric: toggleSymmetric.checked };
    regenerate(true);
  });
  toggleOneLine.addEventListener('change', () => {
    state = { ...state, oneLine: toggleOneLine.checked };
    regenerate(true);
  });
  toggleColorLoops.addEventListener('change', () => {
    state = { ...state, colorLoops: toggleColorLoops.checked };
    renderFrame();
    scheduleHashSync();
  });
  toggleDots.addEventListener('change', () => {
    state = { ...state, showDots: toggleDots.checked };
    renderFrame();
    scheduleHashSync();
  });
  toggleMirrors.addEventListener('change', () => {
    state = { ...state, showMirrors: toggleMirrors.checked };
    renderFrame();
    scheduleHashSync();
  });
  toggleCaption.addEventListener('change', () => {
    state = { ...state, showCaption: toggleCaption.checked };
    renderFrame();
    scheduleHashSync();
  });

  for (const btn of borderButtons) {
    btn.addEventListener('click', () => {
      state = { ...state, border: btn.dataset.border as BorderStyle };
      for (const b of borderButtons) {
        const active = b.dataset.border === state.border;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      renderFrame();
      scheduleHashSync();
    });
  }

  for (const btn of themeButtons) {
    btn.addEventListener('click', () => {
      state = { ...state, theme: btn.dataset.theme as ThemeId };
      applyThemeToRoot(state.theme);
      for (const b of themeButtons) {
        const active = b.dataset.theme === state.theme;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      renderFrame();
      scheduleHashSync();
    });
  }

  copyLinkBtn.addEventListener('click', async () => {
    const hash = encodeShareHash(state);
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}${hash ? `#${hash}` : ''}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Shareable link copied!');
    } catch {
      window.history.replaceState(null, '', hash ? `#${hash}` : window.location.pathname);
      showToast('Link updated in the address bar.');
    }
  });

  downloadSvgBtn.addEventListener('click', () => {
    if (!currentPattern) return;
    downloadSvg(currentPattern, getRenderSettings());
    showToast('SVG downloaded.');
  });

  downloadPngBtn.addEventListener('click', async () => {
    if (!currentPattern) return;
    downloadPngBtn.disabled = true;
    try {
      await downloadPng(currentPattern, getRenderSettings(), 1600);
      showToast('PNG downloaded (1600×1600).');
    } catch {
      showToast('PNG export failed in this browser.');
    } finally {
      downloadPngBtn.disabled = !currentPattern;
    }
  });

  // Global keyboard shortcuts (ignored when typing or inside dialog)
  document.addEventListener('keydown', (e) => {
    if (drawer.isOpen()) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') {
      return;
    }
    if (e.key === ' ' && currentPattern) {
      e.preventDefault();
      playPauseBtn.click();
    } else if ((e.key === 'r' || e.key === 'R') && currentPattern) {
      e.preventDefault();
      replayBtn.click();
    }
  });

  // Hash navigation (e.g. pasting a shared URL)
  window.addEventListener('hashchange', () => {
    state = decodeShareHash(window.location.hash);
    syncControls();
    regenerate(true);
  });

  // Responsive canvas resize
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => renderFrame());
    ro.observe(canvasFrame);
  } else {
    window.addEventListener('resize', renderFrame);
  }

  // Initial mount
  syncControls();
  regenerate(true);
}

mountApp();
