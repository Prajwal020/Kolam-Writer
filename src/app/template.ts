import type { AspectPreset, BorderStyle, ShareState, SymmetryMode, ThemeId } from '../core';
import { THEME_LIST } from '../render';

export const SINGLE_SAMPLES = ['ADA', 'KAVYA', 'ರಾಮ', 'ಕನ್ನಡ', 'नमस्ते', 'தமிழ்', 'తెలుగు'] as const;
export const PAIR_SAMPLES: readonly [string, string][] = [
  ['RAM', 'SITA'],
  ['ರಾಮ', 'ಸೀತಾ'],
  ['ADA', 'ಕನ್ನಡ'],
  ['தமிழ்', 'తెలుగు'],
];
export const SPEED_OPTIONS = [0.5, 1, 2, 4] as const;
export const BORDER_OPTIONS: readonly BorderStyle[] = ['none', 'lotus', 'peacock', 'diya', 'mango'];
export const SYMMETRY_OPTIONS: readonly SymmetryMode[] = ['d2', 'c4', 'd4', 'none'];
export const ASPECT_OPTIONS: readonly AspectPreset[] = ['1:1', '4:5', '16:9'];

const THEME_SHORT_NAMES: Record<ThemeId, string> = {
  'rice-red': 'Rice / Red',
  'turmeric-kumkum': 'Turmeric',
  'indigo-ivory': 'Indigo',
  'forest-sandal': 'Forest',
  'slate-chalk': 'Slate',
};

export interface AppRefs {
  readonly canvasFrame: HTMLDivElement;
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly loopTooltip: HTMLDivElement;
  readonly emptyOverlay: HTMLDivElement;
  readonly metricsStrip: HTMLDivElement;
  readonly symmetryNote: HTMLParagraphElement;
  readonly openHowBtn: HTMLButtonElement;
  readonly playPauseBtn: HTMLButtonElement;
  readonly replayBtn: HTMLButtonElement;
  readonly scrubSlider: HTMLInputElement;
  readonly progressLabel: HTMLSpanElement;
  readonly mergeBar: HTMLDivElement;
  readonly mergeToggleBtn: HTMLButtonElement;
  readonly mergeStatus: HTMLSpanElement;
  readonly tabSingle: HTMLButtonElement;
  readonly tabPair: HTMLButtonElement;
  readonly singleInputs: HTMLDivElement;
  readonly pairInputs: HTMLDivElement;
  readonly nameInput: HTMLInputElement;
  readonly pairAInput: HTMLInputElement;
  readonly pairBInput: HTMLInputElement;
  readonly swapBtn: HTMLButtonElement;
  readonly occasionInput: HTMLInputElement;
  readonly errorBox: HTMLDivElement;
  readonly errorText: HTMLSpanElement;
  readonly stripJoinersBtn: HTMLButtonElement;
  readonly sampleChips: HTMLDivElement;
  readonly toggleOneLine: HTMLInputElement;
  readonly toggleColorLoops: HTMLInputElement;
  readonly toggleDots: HTMLInputElement;
  readonly toggleMirrors: HTMLInputElement;
  readonly toggleCaption: HTMLInputElement;
  readonly copyLinkBtn: HTMLButtonElement;
  readonly downloadSvgBtn: HTMLButtonElement;
  readonly downloadAnimSvgBtn: HTMLButtonElement;
  readonly downloadPngBtn: HTMLButtonElement;
  readonly downloadWebmBtn: HTMLButtonElement;
  readonly shareToast: HTMLParagraphElement;
  readonly langButtons: HTMLButtonElement[];
  readonly speedButtons: HTMLButtonElement[];
  readonly symButtons: HTMLButtonElement[];
  readonly borderButtons: HTMLButtonElement[];
  readonly aspectButtons: HTMLButtonElement[];
  readonly themeButtons: HTMLButtonElement[];
}

export function createAppDom(root: HTMLElement, initial: ShareState): AppRefs {
  root.innerHTML = `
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
                  `<button type="button" class="speed-btn" data-speed="${sp}" aria-pressed="${sp === initial.speed}">${sp}×</button>`,
              ).join('')}
            </div>
          </div>

          <div id="merge-bar" class="merge-bar" hidden>
            <button type="button" id="merge-toggle-btn" class="btn btn-secondary btn-sm"></button>
            <span id="merge-status" class="merge-status" aria-live="polite" hidden></span>
          </div>

          <div id="metrics-strip" class="metrics-strip" aria-live="polite"></div>
          <p id="symmetry-note" class="symmetry-note" aria-live="polite" hidden></p>
          <p id="ui-hover-hint" class="input-helper" style="text-align:center;margin:0;"></p>
        </section>

        <aside class="controls-panel" aria-label="Pattern controls">
          <div class="panel-section">
            <div class="mode-tabs" role="tablist" aria-label="Name mode">
              <button type="button" role="tab" id="tab-single" class="mode-tab" aria-selected="true" aria-controls="single-inputs" tabindex="0"></button>
              <button type="button" role="tab" id="tab-pair" class="mode-tab" aria-selected="false" aria-controls="pair-inputs" tabindex="-1"></button>
            </div>

            <div id="single-inputs" class="input-group" role="tabpanel" aria-labelledby="tab-single">
              <label for="name-input" id="ui-single-label" class="field-label"></label>
              <input
                id="name-input"
                class="text-input"
                type="text"
                autocomplete="off"
                spellcheck="false"
                aria-describedby="name-helper name-error"
              />
            </div>

            <div id="pair-inputs" class="input-group" role="tabpanel" aria-labelledby="tab-pair" hidden>
              <div class="pair-row">
                <div>
                  <label for="pair-a-input" id="ui-first-label" class="field-label"></label>
                  <input
                    id="pair-a-input"
                    class="text-input"
                    type="text"
                    placeholder="Ram"
                    autocomplete="off"
                    spellcheck="false"
                    aria-describedby="name-helper name-error"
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
                    placeholder="Sita"
                    autocomplete="off"
                    spellcheck="false"
                    aria-describedby="name-helper name-error"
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
                (sm) => `<button type="button" class="seg-btn seg-btn-compact" data-symmetry="${sm}" aria-pressed="${initial.symmetryMode === sm}"></button>`,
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
                (br) => `<button type="button" class="seg-btn seg-btn-compact" data-border="${br}" aria-pressed="${initial.border === br}"></button>`,
              ).join('')}
            </div>
          </div>

          <div class="panel-section">
            <span id="ui-section-theme" class="section-label"></span>
            <div class="theme-grid" role="group" aria-label="Colour theme">
              ${THEME_LIST.map(
                (t) => `
                  <button type="button" class="theme-swatch" data-theme="${t.id}" aria-label="${t.name}" aria-pressed="${initial.theme === t.id}" title="${t.name} — ${t.subtitle}">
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
                (ar) => `<button type="button" class="seg-btn seg-btn-compact" data-aspect="${ar}" aria-pressed="${initial.aspect === ar}"></button>`,
              ).join('')}
            </div>
            <label for="occasion-input" id="ui-occasion-label" class="field-label" style="margin-top:4px;"></label>
            <input
              id="occasion-input"
              class="text-input"
              type="text"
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

  const canvas = document.getElementById('kolam-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D Canvas context.');
  }

  return {
    canvasFrame: document.getElementById('canvas-frame') as HTMLDivElement,
    canvas,
    ctx,
    loopTooltip: document.getElementById('loop-tooltip') as HTMLDivElement,
    emptyOverlay: document.getElementById('empty-overlay') as HTMLDivElement,
    metricsStrip: document.getElementById('metrics-strip') as HTMLDivElement,
    symmetryNote: document.getElementById('symmetry-note') as HTMLParagraphElement,
    openHowBtn: document.getElementById('open-how-btn') as HTMLButtonElement,
    playPauseBtn: document.getElementById('play-pause-btn') as HTMLButtonElement,
    replayBtn: document.getElementById('replay-btn') as HTMLButtonElement,
    scrubSlider: document.getElementById('scrub-slider') as HTMLInputElement,
    progressLabel: document.getElementById('progress-label') as HTMLSpanElement,
    mergeBar: document.getElementById('merge-bar') as HTMLDivElement,
    mergeToggleBtn: document.getElementById('merge-toggle-btn') as HTMLButtonElement,
    mergeStatus: document.getElementById('merge-status') as HTMLSpanElement,
    tabSingle: document.getElementById('tab-single') as HTMLButtonElement,
    tabPair: document.getElementById('tab-pair') as HTMLButtonElement,
    singleInputs: document.getElementById('single-inputs') as HTMLDivElement,
    pairInputs: document.getElementById('pair-inputs') as HTMLDivElement,
    nameInput: document.getElementById('name-input') as HTMLInputElement,
    pairAInput: document.getElementById('pair-a-input') as HTMLInputElement,
    pairBInput: document.getElementById('pair-b-input') as HTMLInputElement,
    swapBtn: document.getElementById('swap-btn') as HTMLButtonElement,
    occasionInput: document.getElementById('occasion-input') as HTMLInputElement,
    errorBox: document.getElementById('name-error') as HTMLDivElement,
    errorText: document.getElementById('name-error-text') as HTMLSpanElement,
    stripJoinersBtn: document.getElementById('strip-joiners-btn') as HTMLButtonElement,
    sampleChips: document.getElementById('sample-chips') as HTMLDivElement,
    toggleOneLine: document.getElementById('toggle-oneline') as HTMLInputElement,
    toggleColorLoops: document.getElementById('toggle-colorloops') as HTMLInputElement,
    toggleDots: document.getElementById('toggle-dots') as HTMLInputElement,
    toggleMirrors: document.getElementById('toggle-mirrors') as HTMLInputElement,
    toggleCaption: document.getElementById('toggle-caption') as HTMLInputElement,
    copyLinkBtn: document.getElementById('copy-link-btn') as HTMLButtonElement,
    downloadSvgBtn: document.getElementById('download-svg-btn') as HTMLButtonElement,
    downloadAnimSvgBtn: document.getElementById('download-anim-svg-btn') as HTMLButtonElement,
    downloadPngBtn: document.getElementById('download-png-btn') as HTMLButtonElement,
    downloadWebmBtn: document.getElementById('download-webm-btn') as HTMLButtonElement,
    shareToast: document.getElementById('share-toast') as HTMLParagraphElement,
    langButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lang]')),
    speedButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('.speed-btn')),
    symButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-symmetry]')),
    borderButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-border]')),
    aspectButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-aspect]')),
    themeButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-theme]')),
  };
}
