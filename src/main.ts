import {
  buildOneLineTimeline,
  decodeShareHash,
  encodeShareHash,
  generateCombinedKolam,
  generateKolam,
  stripZeroWidthJoiners,
  type AspectPreset,
  type BorderStyle,
  type KolamPattern,
  type OneLineStepSnapshot,
  type ShareState,
  type SymmetryMode,
  type ThemeId,
  type UiLang,
} from './core';
import {
  ASPECT_PRESETS,
  computeLayout,
  downloadAnimatedSvg,
  downloadPng,
  downloadSvg,
  downloadWebm,
  drawEmptyPreviewCanvas,
  drawKolamToCanvas,
  findClosestLoop,
  getTheme,
  supportsWebmExport,
  THEME_LIST,
  type RenderSettings,
} from './render';
import { createHowItWorksDrawer } from './ui/howItWorks';
import { getUiStrings } from './ui/i18n';
import './styles.css';

const SINGLE_SAMPLES = ['ADA', 'KAVYA', 'ರಾಮ', 'ಕನ್ನಡ', 'नमस्ते', 'தமிழ்', 'తెలుగు'] as const;
const PAIR_SAMPLES: readonly [string, string][] = [
  ['RAM', 'SITA'],
  ['ರಾಮ', 'ಸೀತಾ'],
  ['ADA', 'ಕನ್ನಡ'],
  ['தமிழ்', 'తెలుగు'],
];
const SPEED_OPTIONS = [0.5, 1, 2, 4] as const;
const BORDER_OPTIONS: readonly BorderStyle[] = ['none', 'lotus', 'peacock', 'diya', 'mango'];
const SYMMETRY_OPTIONS: readonly SymmetryMode[] = ['d2', 'c4', 'd4', 'none'];
const ASPECT_OPTIONS: readonly AspectPreset[] = ['1:1', '4:5', '16:9'];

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

function registerServiceWorker(): void {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Offline cache is progressive enhancement; fail silently if blocked.
      });
    });
  }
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

  // Hover/click loop inspection state
  let hoveredLoopId: number | null = null;
  let lockedLoopId: number | null = null;

  // One-line merge step visualizer state
  let mergeMode = false;
  let mergeTimeline: OneLineStepSnapshot[] = [];
  let mergeStepIdx = 0;
  let mergeElapsedMs = 0;
  const mergeStepDurationMs = 1150;

  const drawer = createHowItWorksDrawer();
  const canRecordWebm = supportsWebmExport();

  app.innerHTML = `
    <div class="app-shell">
      <header class="site-header">
        <div class="brand">
          <img class="brand-mark" src="./favicon.svg" alt="" width="42" height="42" />
          <div>
            <h1 id="ui-app-title" class="brand-title">Kolam Writer</h1>
            <p id="ui-app-subtitle" class="brand-subtitle"></p>
          </div>
        </div>
        <div class="header-actions">
          <div class="lang-toggle" role="group" aria-label="Interface language">
            <button type="button" class="lang-btn" data-lang="en" aria-pressed="true">EN</button>
            <button type="button" class="lang-btn" data-lang="kn" aria-pressed="false">ಕನ್ನಡ</button>
          </div>
          <button type="button" id="open-how-btn" class="btn btn-secondary"></button>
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
            <div id="loop-tooltip" class="loop-tooltip" hidden></div>
            <div id="empty-overlay" class="empty-overlay">
              <p id="ui-empty-title" class="empty-overlay-title"></p>
              <p id="ui-empty-text" class="empty-overlay-text"></p>
            </div>
          </div>

          <div class="playback-bar" role="region" aria-label="Animation playback controls">
            <button type="button" id="play-pause-btn" class="btn btn-primary btn-sm" disabled></button>
            <button type="button" id="replay-btn" class="btn btn-secondary btn-sm" disabled></button>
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

          <div id="merge-bar" class="merge-bar" hidden>
            <button type="button" id="merge-toggle-btn" class="btn btn-secondary btn-sm"></button>
            <span id="merge-status" class="merge-status" aria-live="polite" hidden></span>
          </div>

          <div id="metrics-strip" class="metrics-strip" aria-live="polite"></div>
          <p id="ui-hover-hint" class="input-helper" style="text-align:center;margin:0;"></p>
        </section>

        <aside class="controls-panel" aria-label="Pattern controls">
          <div class="panel-section">
            <div class="mode-tabs" role="tablist" aria-label="Name mode">
              <button type="button" role="tab" id="tab-single" class="mode-tab" aria-selected="true"></button>
              <button type="button" role="tab" id="tab-pair" class="mode-tab" aria-selected="false"></button>
            </div>

            <div id="single-inputs" class="input-group">
              <label for="name-input" id="ui-single-label" class="field-label"></label>
              <input
                id="name-input"
                class="text-input"
                type="text"
                maxlength="48"
                autocomplete="off"
                spellcheck="false"
                aria-describedby="name-helper name-error"
              />
            </div>

            <div id="pair-inputs" class="input-group" hidden>
              <div class="pair-row">
                <div>
                  <label for="pair-a-input" id="ui-first-label" class="field-label"></label>
                  <input
                    id="pair-a-input"
                    class="text-input"
                    type="text"
                    maxlength="48"
                    placeholder="Ram"
                    autocomplete="off"
                    spellcheck="false"
                  />
                </div>
                <button type="button" id="swap-btn" class="btn btn-secondary btn-icon swap-btn" title="Swap names (A + B = B + A)" aria-label="Swap first and second name">
                  ⇄
                </button>
                <div>
                  <label for="pair-b-input" id="ui-second-label" class="field-label"></label>
                  <input
                    id="pair-b-input"
                    class="text-input"
                    type="text"
                    maxlength="48"
                    placeholder="Sita"
                    autocomplete="off"
                    spellcheck="false"
                  />
                </div>
              </div>
              <p id="ui-pair-helper" class="input-helper"></p>
            </div>

            <p id="name-helper" class="input-helper"></p>

            <div id="name-error" class="error-box" role="alert" aria-live="polite" hidden>
              <span id="name-error-text"></span>
              <button type="button" id="strip-joiners-btn" class="btn btn-secondary btn-sm" hidden></button>
            </div>

            <div id="sample-chips" class="chip-row" aria-label="Sample names"></div>
          </div>

          <div class="panel-section">
            <span id="ui-section-pattern" class="section-label"></span>
            <span id="ui-sym-label" class="field-label" style="font-size:0.8rem;"></span>
            <div class="segmented-4" role="group" aria-label="Symmetry mode">
              ${SYMMETRY_OPTIONS.map(
                (sm) => `<button type="button" class="seg-btn seg-btn-compact" data-symmetry="${sm}" aria-pressed="${state.symmetryMode === sm}"></button>`,
              ).join('')}
            </div>

            <div class="toggle-list">
              <label class="toggle-item" for="toggle-oneline">
                <span class="toggle-copy">
                  <span id="ui-oneline-title" class="toggle-title"></span>
                  <span id="ui-oneline-desc" class="toggle-desc"></span>
                </span>
                <input id="toggle-oneline" class="toggle-input" type="checkbox" />
              </label>

              <label class="toggle-item" for="toggle-colorloops">
                <span class="toggle-copy">
                  <span id="ui-colorloops-title" class="toggle-title"></span>
                  <span id="ui-colorloops-desc" class="toggle-desc"></span>
                </span>
                <input id="toggle-colorloops" class="toggle-input" type="checkbox" />
              </label>

              <label class="toggle-item" for="toggle-dots">
                <span class="toggle-copy">
                  <span id="ui-dots-title" class="toggle-title"></span>
                  <span id="ui-dots-desc" class="toggle-desc"></span>
                </span>
                <input id="toggle-dots" class="toggle-input" type="checkbox" />
              </label>

              <label class="toggle-item" for="toggle-mirrors">
                <span class="toggle-copy">
                  <span id="ui-mirrors-title" class="toggle-title"></span>
                  <span id="ui-mirrors-desc" class="toggle-desc"></span>
                </span>
                <input id="toggle-mirrors" class="toggle-input" type="checkbox" />
              </label>
            </div>
          </div>

          <div class="panel-section">
            <span id="ui-section-border" class="section-label"></span>
            <div class="segmented-5" role="group" aria-label="Border style">
              ${BORDER_OPTIONS.map(
                (br) => `<button type="button" class="seg-btn seg-btn-compact" data-border="${br}" aria-pressed="${state.border === br}"></button>`,
              ).join('')}
            </div>
          </div>

          <div class="panel-section">
            <span id="ui-section-theme" class="section-label"></span>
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
            <span id="ui-section-framing" class="section-label"></span>
            <div class="segmented-3" role="group" aria-label="Aspect ratio">
              ${ASPECT_OPTIONS.map(
                (ar) => `<button type="button" class="seg-btn seg-btn-compact" data-aspect="${ar}" aria-pressed="${state.aspect === ar}"></button>`,
              ).join('')}
            </div>
            <label for="occasion-input" id="ui-occasion-label" class="field-label" style="margin-top:4px;"></label>
            <input
              id="occasion-input"
              class="text-input"
              type="text"
              maxlength="48"
              autocomplete="off"
              spellcheck="false"
            />
          </div>

          <div class="panel-section">
            <span id="ui-section-share" class="section-label"></span>
            <label class="toggle-item" for="toggle-caption">
              <span class="toggle-copy">
                <span id="ui-caption-title" class="toggle-title"></span>
                <span id="ui-caption-desc" class="toggle-desc"></span>
              </span>
              <input id="toggle-caption" class="toggle-input" type="checkbox" />
            </label>
            <div class="export-actions">
              <button type="button" id="copy-link-btn" class="btn btn-primary btn-full"></button>
              <button type="button" id="download-svg-btn" class="btn btn-secondary" disabled></button>
              <button type="button" id="download-anim-svg-btn" class="btn btn-secondary" disabled></button>
              <button type="button" id="download-png-btn" class="btn btn-secondary" disabled></button>
              <button type="button" id="download-webm-btn" class="btn btn-secondary" disabled></button>
            </div>
            <p id="share-toast" class="share-toast" role="status" aria-live="polite"></p>
          </div>
        </aside>
      </main>

      <footer class="site-footer">
        <span id="ui-footer-note"></span>
        <span>Shortcuts: <kbd>Space</kbd> play/pause · <kbd>R</kbd> replay · <kbd>Esc</kbd> close guide</span>
      </footer>
    </div>
  `;

  // Refs
  const canvasFrame = document.getElementById('canvas-frame') as HTMLDivElement;
  const canvas = document.getElementById('kolam-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const loopTooltip = document.getElementById('loop-tooltip') as HTMLDivElement;
  const emptyOverlay = document.getElementById('empty-overlay') as HTMLDivElement;
  const metricsStrip = document.getElementById('metrics-strip') as HTMLDivElement;

  const openHowBtn = document.getElementById('open-how-btn') as HTMLButtonElement;
  const playPauseBtn = document.getElementById('play-pause-btn') as HTMLButtonElement;
  const replayBtn = document.getElementById('replay-btn') as HTMLButtonElement;
  const scrubSlider = document.getElementById('scrub-slider') as HTMLInputElement;
  const progressLabel = document.getElementById('progress-label') as HTMLSpanElement;
  const mergeBar = document.getElementById('merge-bar') as HTMLDivElement;
  const mergeToggleBtn = document.getElementById('merge-toggle-btn') as HTMLButtonElement;
  const mergeStatus = document.getElementById('merge-status') as HTMLSpanElement;

  const tabSingle = document.getElementById('tab-single') as HTMLButtonElement;
  const tabPair = document.getElementById('tab-pair') as HTMLButtonElement;
  const singleInputs = document.getElementById('single-inputs') as HTMLDivElement;
  const pairInputs = document.getElementById('pair-inputs') as HTMLDivElement;
  const nameInput = document.getElementById('name-input') as HTMLInputElement;
  const pairAInput = document.getElementById('pair-a-input') as HTMLInputElement;
  const pairBInput = document.getElementById('pair-b-input') as HTMLInputElement;
  const swapBtn = document.getElementById('swap-btn') as HTMLButtonElement;
  const occasionInput = document.getElementById('occasion-input') as HTMLInputElement;
  const errorBox = document.getElementById('name-error') as HTMLDivElement;
  const errorText = document.getElementById('name-error-text') as HTMLSpanElement;
  const stripJoinersBtn = document.getElementById('strip-joiners-btn') as HTMLButtonElement;
  const sampleChips = document.getElementById('sample-chips') as HTMLDivElement;

  const toggleOneLine = document.getElementById('toggle-oneline') as HTMLInputElement;
  const toggleColorLoops = document.getElementById('toggle-colorloops') as HTMLInputElement;
  const toggleDots = document.getElementById('toggle-dots') as HTMLInputElement;
  const toggleMirrors = document.getElementById('toggle-mirrors') as HTMLInputElement;
  const toggleCaption = document.getElementById('toggle-caption') as HTMLInputElement;

  const copyLinkBtn = document.getElementById('copy-link-btn') as HTMLButtonElement;
  const downloadSvgBtn = document.getElementById('download-svg-btn') as HTMLButtonElement;
  const downloadAnimSvgBtn = document.getElementById('download-anim-svg-btn') as HTMLButtonElement;
  const downloadPngBtn = document.getElementById('download-png-btn') as HTMLButtonElement;
  const downloadWebmBtn = document.getElementById('download-webm-btn') as HTMLButtonElement;
  const shareToast = document.getElementById('share-toast') as HTMLParagraphElement;

  const langButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-lang]'));
  const speedButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('.speed-btn'));
  const symButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-symmetry]'));
  const borderButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-border]'));
  const aspectButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-aspect]'));
  const themeButtons = Array.from(app.querySelectorAll<HTMLButtonElement>('[data-theme]'));

  function setText(id: string, text: string): void {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function applyLanguage(lang: UiLang): void {
    const t = getUiStrings(lang);
    document.documentElement.lang = lang;
    setText('ui-app-title', t.appTitle);
    setText('ui-app-subtitle', t.appSubtitle);
    openHowBtn.textContent = t.howItWorks;
    setText('ui-empty-title', t.emptyTitle);
    setText('ui-empty-text', t.emptyText);
    replayBtn.textContent = t.replay;
    replayBtn.setAttribute('aria-label', t.replay);
    tabSingle.textContent = t.singleTab;
    tabPair.textContent = t.pairTab;
    setText('ui-single-label', t.singleLabel);
    nameInput.placeholder = t.singlePlaceholder;
    setText('ui-first-label', t.firstNameLabel);
    setText('ui-second-label', t.secondNameLabel);
    setText('ui-pair-helper', t.pairHelper);
    setText('name-helper', t.inputHelper);
    stripJoinersBtn.textContent = t.stripJoiners;
    setText('ui-section-pattern', t.sectionPattern);
    setText('ui-sym-label', t.symmetryLabel);
    setText('ui-oneline-title', t.oneLineTitle);
    setText('ui-oneline-desc', t.oneLineDesc);
    setText('ui-colorloops-title', t.colorLoopsTitle);
    setText('ui-colorloops-desc', t.colorLoopsDesc);
    setText('ui-dots-title', t.showDotsTitle);
    setText('ui-dots-desc', t.showDotsDesc);
    setText('ui-mirrors-title', t.showMirrorsTitle);
    setText('ui-mirrors-desc', t.showMirrorsDesc);
    setText('ui-section-border', t.sectionBorder);
    setText('ui-section-theme', t.sectionTheme);
    setText('ui-section-framing', t.sectionFraming);
    setText('ui-occasion-label', t.occasionLabel);
    occasionInput.placeholder = t.occasionPlaceholder;
    setText('ui-section-share', t.sectionShare);
    setText('ui-caption-title', t.captionTitle);
    setText('ui-caption-desc', t.captionDesc);
    copyLinkBtn.textContent = t.copyLink;
    downloadSvgBtn.textContent = t.downloadSvg;
    downloadAnimSvgBtn.textContent = t.downloadAnimSvg;
    downloadPngBtn.textContent = t.downloadPng;
    downloadWebmBtn.textContent = t.downloadWebm;
    setText('ui-footer-note', t.footerNote);
    setText('ui-hover-hint', t.hoverTipHint);
    mergeToggleBtn.textContent = mergeMode ? t.stopMerge : t.watchMerge;

    for (const b of symButtons) {
      b.textContent = t.symmetryOptions[b.dataset.symmetry as SymmetryMode];
    }
    for (const b of borderButtons) {
      b.textContent = t.borders[b.dataset.border as BorderStyle];
    }
    for (const b of aspectButtons) {
      b.textContent = t.aspectOptions[b.dataset.aspect as AspectPreset];
    }
    for (const b of langButtons) {
      const active = b.dataset.lang === lang;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    }
  }

  function activeLoopHighlight(): number | null {
    return lockedLoopId ?? hoveredLoopId;
  }

  function getRenderSettings(overrides?: Partial<RenderSettings>): RenderSettings {
    return {
      border: state.border,
      theme: state.theme,
      aspect: state.aspect,
      occasion: state.occasion,
      colorLoops: state.colorLoops,
      showDots: state.showDots,
      showMirrors: state.showMirrors,
      showCaption: state.showCaption,
      highlightedLoopId: activeLoopHighlight(),
      ...overrides,
    };
  }

  function syncCanvasAspectClass(): void {
    canvasFrame.classList.toggle('aspect-4-5', state.aspect === '4:5');
    canvasFrame.classList.toggle('aspect-16-9', state.aspect === '16:9');
  }

  function resizeCanvas(): void {
    const dims = ASPECT_PRESETS[state.aspect];
    const rect = canvasFrame.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(240, Math.round(rect.width * dpr));
    const targetH = Math.max(180, Math.round((targetW * dims.logicalHeight) / dims.logicalWidth));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  function updateTooltip(): void {
    if (!currentPattern || mergeMode) {
      loopTooltip.hidden = true;
      return;
    }
    const id = activeLoopHighlight();
    if (id === null) {
      loopTooltip.hidden = true;
      return;
    }
    const loop = currentPattern.geometry.loops.find((l) => l.id === id);
    if (!loop) {
      loopTooltip.hidden = true;
      return;
    }
    const lockNote = lockedLoopId === id ? ' · pinned (click to clear)' : '';
    loopTooltip.textContent = `Loop ${id + 1} of ${currentPattern.loopCount} · ${loop.segments.length} segments${lockNote}`;
    loopTooltip.hidden = false;
  }

  function renderFrame(): void {
    syncCanvasAspectClass();
    resizeCanvas();
    const t = getUiStrings(state.lang);

    if (currentPattern && mergeMode && mergeTimeline.length > 0) {
      const snap = mergeTimeline[Math.min(mergeStepIdx, mergeTimeline.length - 1)]!;
      const pulse = (mergeElapsedMs % mergeStepDurationMs) / mergeStepDurationMs;
      const previewPattern: KolamPattern = {
        ...currentPattern,
        grid: snap.grid,
        trace: snap.trace,
        geometry: snap.geometry,
        loopCount: snap.loopCount,
      };
      drawKolamToCanvas(
        ctx,
        previewPattern,
        getRenderSettings({
          colorLoops: true,
          showMirrors: true,
          highlightedLoopId: null,
          mergeHighlightPulse: snap.flippedSites.length > 0 ? pulse : null,
        }),
        1,
        canvas.width,
        canvas.height,
      );
      mergeStatus.hidden = false;
      mergeStatus.textContent =
        snap.stepIndex === 0
          ? `Start: ${snap.loopCount} loops`
          : `Step ${snap.stepIndex}/${mergeTimeline.length - 1} (${snap.stepSymmetry}) → ${snap.loopCount} ${snap.loopCount === 1 ? 'loop' : 'loops'}`;
      mergeToggleBtn.textContent = t.stopMerge;
    } else if (currentPattern) {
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
      mergeStatus.hidden = true;
      mergeToggleBtn.textContent = t.watchMerge;
    } else {
      drawEmptyPreviewCanvas(
        ctx,
        { border: state.border, theme: state.theme, aspect: state.aspect },
        canvas.width,
        canvas.height,
        emptyPulse,
      );
      canvas.setAttribute('aria-label', 'Empty dot grid waiting for a name');
      mergeStatus.hidden = true;
    }

    updateTooltip();

    const pct = Math.round(progress * 100);
    scrubSlider.value = String(Math.round(progress * 1000));
    progressLabel.textContent = `${pct}%`;
    playPauseBtn.textContent = isPlaying ? t.pause : t.play;
    playPauseBtn.setAttribute('aria-label', isPlaying ? t.pause : t.play);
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

    if (currentPattern && mergeMode && mergeTimeline.length > 0) {
      mergeElapsedMs += dt * state.speed;
      const nextStep = Math.floor(mergeElapsedMs / mergeStepDurationMs);
      if (nextStep < mergeTimeline.length) {
        mergeStepIdx = nextStep;
        renderFrame();
        rafId = requestAnimationFrame(tick);
        return;
      }
      // Done stepping through merges: hold cleanly on final 1-loop frame, then draw stroke!
      mergeMode = false;
      mergeStepIdx = 0;
      mergeElapsedMs = 0;
      progress = 0;
      isPlaying = !prefersReducedMotion();
      if (!isPlaying) progress = 1;
      renderFrame();
      if (isPlaying) {
        rafId = requestAnimationFrame(tick);
      } else {
        stopLoop();
      }
      return;
    }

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
    mergeMode = false;
    if (!currentPattern) {
      if (!prefersReducedMotion()) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(tick);
      }
      return;
    }
    if (fromStart || progress >= 1) progress = 0;
    isPlaying = true;
    lastFrameTime = 0;
    renderFrame();
    rafId = requestAnimationFrame(tick);
  }

  function startMergeVisualizer(): void {
    if (!currentPattern || currentPattern.flips.length === 0) return;
    mergeTimeline = buildOneLineTimeline(currentPattern.baseGrid, currentPattern.flips);
    mergeMode = true;
    mergeStepIdx = 0;
    mergeElapsedMs = 0;
    isPlaying = false;
    stopLoop();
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
    }, 2800);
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
    applyLanguage(state.lang);

    tabSingle.classList.toggle('is-active', !state.combineMode);
    tabSingle.setAttribute('aria-selected', String(!state.combineMode));
    tabPair.classList.toggle('is-active', state.combineMode);
    tabPair.setAttribute('aria-selected', String(state.combineMode));
    singleInputs.hidden = state.combineMode;
    pairInputs.hidden = !state.combineMode;

    nameInput.value = state.name;
    pairAInput.value = state.name;
    pairBInput.value = state.partnerName;
    occasionInput.value = state.occasion;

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
    for (const btn of symButtons) {
      const active = btn.dataset.symmetry === state.symmetryMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of borderButtons) {
      const active = btn.dataset.border === state.border;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of aspectButtons) {
      const active = btn.dataset.aspect === state.aspect;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of themeButtons) {
      const active = btn.dataset.theme === state.theme;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    renderSampleChips();
    syncCanvasAspectClass();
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
    downloadAnimSvgBtn.disabled = !hasPattern;
    downloadPngBtn.disabled = !hasPattern;
    downloadWebmBtn.disabled = !hasPattern || !canRecordWebm;
    if (!canRecordWebm) {
      downloadWebmBtn.title = 'WebM recording requires MediaRecorder & canvas.captureStream support.';
    }

    mergeBar.hidden = !(currentPattern && currentPattern.oneLine && currentPattern.flips.length > 0);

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

    metricsStrip.append(makeChip('Grid', `${p.rows}×${p.cols}`));
    metricsStrip.append(makeChip('Bits', `${p.bits.length}/${p.capacity}`));
    if (p.oneLine && p.flips.length > 0) {
      metricsStrip.append(makeChip('Loops', `${p.baseLoopCount} → 1 (${p.flips.length} flips)`));
    } else {
      metricsStrip.append(makeChip('Loops', `${p.loopCount}`));
    }
    const symText = p.symmetryFlags.eightFold
      ? '8-fold (D₄)'
      : p.symmetryFlags.rotational90
        ? 'Spin (C₄)'
        : p.isFourFoldSymmetric
          ? '4-fold (D₂)'
          : p.symmetryFlags.horizontal || p.symmetryFlags.vertical || p.symmetryFlags.rotational180
            ? '2-fold'
            : 'Asymmetric';
    metricsStrip.append(makeChip('Symmetry', symText));
    if (p.isCombined) {
      metricsStrip.append(makeChip('', 'A + B = B + A', true));
    }
  }

  function regenerate(shouldAnimate: boolean): void {
    hoveredLoopId = null;
    lockedLoopId = null;
    mergeMode = false;
    mergeTimeline = [];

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
      if (!prefersReducedMotion()) startAnimation(false);
      scheduleHashSync();
      return;
    }

    const result = state.combineMode
      ? generateCombinedKolam(rawA, rawB, {
          symmetryMode: state.symmetryMode,
          oneLine: state.oneLine,
        })
      : generateKolam(rawA, {
          symmetryMode: state.symmetryMode,
          oneLine: state.oneLine,
        });

    if (!result.ok) {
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

  // Hit-testing for hover/click loop inspection on Canvas
  function pointerToGridCoords(ev: PointerEvent): { gx: number; gy: number } | null {
    if (!currentPattern || mergeMode || progress < 0.99) return null;
    const rect = canvas.getBoundingClientRect();
    const layout = computeLayout(
      currentPattern,
      state.border,
      state.showCaption,
      state.aspect,
      state.occasion,
    );
    const lx = ((ev.clientX - rect.left) / rect.width) * layout.width;
    const ly = ((ev.clientY - rect.top) / rect.height) * layout.height;
    const gx = (lx - layout.patternRect.x) / layout.scale;
    const gy = (ly - layout.patternRect.y) / layout.scale;
    if (gx < -0.5 || gy < -0.5 || gx > currentPattern.geometry.width + 0.5 || gy > currentPattern.geometry.height + 0.5) {
      return null;
    }
    return { gx, gy };
  }

  canvas.addEventListener('pointermove', (ev) => {
    const coords = pointerToGridCoords(ev);
    if (!coords || !currentPattern) {
      if (hoveredLoopId !== null) {
        hoveredLoopId = null;
        renderFrame();
      }
      return;
    }
    const hit = findClosestLoop(currentPattern.geometry, coords.gx, coords.gy, 0.6);
    const nextId = hit ? hit.loopId : null;
    if (nextId !== hoveredLoopId) {
      hoveredLoopId = nextId;
      renderFrame();
    }
  });

  canvas.addEventListener('pointerleave', () => {
    if (hoveredLoopId !== null) {
      hoveredLoopId = null;
      renderFrame();
    }
  });

  canvas.addEventListener('click', (ev) => {
    if (!currentPattern || mergeMode || progress < 0.99) return;
    const rect = canvas.getBoundingClientRect();
    const layout = computeLayout(
      currentPattern,
      state.border,
      state.showCaption,
      state.aspect,
      state.occasion,
    );
    const lx = ((ev.clientX - rect.left) / rect.width) * layout.width;
    const ly = ((ev.clientY - rect.top) / rect.height) * layout.height;
    const gx = (lx - layout.patternRect.x) / layout.scale;
    const gy = (ly - layout.patternRect.y) / layout.scale;
    const hit = findClosestLoop(currentPattern.geometry, gx, gy, 0.6);
    lockedLoopId = hit && lockedLoopId !== hit.loopId ? hit.loopId : null;
    renderFrame();
  });

  // Event wiring
  openHowBtn.addEventListener('click', () => drawer.open(currentPattern, state.lang, openHowBtn));

  for (const btn of langButtons) {
    btn.addEventListener('click', () => {
      state = { ...state, lang: btn.dataset.lang as UiLang };
      applyLanguage(state.lang);
      renderFrame();
      scheduleHashSync();
    });
  }

  playPauseBtn.addEventListener('click', () => {
    if (!currentPattern) return;
    if (mergeMode) {
      mergeMode = false;
      stopLoop();
      progress = 1;
      renderFrame();
      return;
    }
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
    mergeMode = false;
    stopLoop();
    progress = 0;
    isPlaying = true;
    lastFrameTime = 0;
    renderFrame();
    rafId = requestAnimationFrame(tick);
  });

  mergeToggleBtn.addEventListener('click', () => {
    if (mergeMode) {
      mergeMode = false;
      stopLoop();
      progress = 1;
      renderFrame();
    } else {
      startMergeVisualizer();
    }
  });

  scrubSlider.addEventListener('input', () => {
    if (!currentPattern) return;
    mergeMode = false;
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

  occasionInput.addEventListener('input', () => {
    state = { ...state, occasion: occasionInput.value };
    renderFrame();
    scheduleHashSync();
  });

  swapBtn.addEventListener('click', () => {
    const a = state.name;
    const b = state.partnerName;
    state = { ...state, name: b, partnerName: a };
    pairAInput.value = b;
    pairBInput.value = a;
    regenerate(false);
    if (currentPattern) {
      showToast(getUiStrings(state.lang).swappedMsg);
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

  for (const btn of symButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.symmetry as SymmetryMode;
      state = { ...state, symmetryMode: next, symmetric: next !== 'none' };
      for (const b of symButtons) {
        const active = b.dataset.symmetry === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      regenerate(true);
    });
  }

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

  for (const btn of aspectButtons) {
    btn.addEventListener('click', () => {
      state = { ...state, aspect: btn.dataset.aspect as AspectPreset };
      for (const b of aspectButtons) {
        const active = b.dataset.aspect === state.aspect;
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
      showToast(getUiStrings(state.lang).linkCopied);
    } catch {
      window.history.replaceState(null, '', hash ? `#${hash}` : window.location.pathname);
      showToast('Link updated in the address bar.');
    }
  });

  downloadSvgBtn.addEventListener('click', () => {
    if (!currentPattern) return;
    downloadSvg(currentPattern, getRenderSettings({ highlightedLoopId: null }));
    showToast('SVG downloaded.');
  });

  downloadAnimSvgBtn.addEventListener('click', () => {
    if (!currentPattern) return;
    downloadAnimatedSvg(currentPattern, getRenderSettings({ highlightedLoopId: null }), state.speed);
    showToast('Animated SVG downloaded.');
  });

  downloadPngBtn.addEventListener('click', async () => {
    if (!currentPattern) return;
    downloadPngBtn.disabled = true;
    try {
      const dims = await downloadPng(currentPattern, getRenderSettings({ highlightedLoopId: null }));
      showToast(`PNG downloaded (${dims.width}×${dims.height}).`);
    } catch {
      showToast('PNG export failed in this browser.');
    } finally {
      downloadPngBtn.disabled = !currentPattern;
    }
  });

  downloadWebmBtn.addEventListener('click', async () => {
    if (!currentPattern || !canRecordWebm) return;
    const t = getUiStrings(state.lang);
    downloadWebmBtn.disabled = true;
    try {
      await downloadWebm(
        currentPattern,
        getRenderSettings({ highlightedLoopId: null }),
        state.speed,
        (frac) => {
          downloadWebmBtn.textContent = `${Math.round(frac * 100)}%…`;
        },
      );
      showToast('WebM video downloaded.');
    } catch {
      showToast('WebM export failed in this browser.');
    } finally {
      downloadWebmBtn.textContent = t.downloadWebm;
      downloadWebmBtn.disabled = !currentPattern || !canRecordWebm;
    }
  });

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

  window.addEventListener('hashchange', () => {
    state = decodeShareHash(window.location.hash);
    syncControls();
    regenerate(true);
  });

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => renderFrame());
    ro.observe(canvasFrame);
  } else {
    window.addEventListener('resize', renderFrame);
  }

  syncControls();
  regenerate(true);
  registerServiceWorker();
}

mountApp();
