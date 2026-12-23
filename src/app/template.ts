import {
  resolveV3Settings,
  type AnimationStyle,
  type AspectPreset,
  type BorderStyle,
  type CaptionPosition,
  type ExportScope,
  type MaterialId,
  type QualityPreset,
  type ShareState,
  type SoundPreset,
  type SurfaceId,
  type SymmetryMode,
  type ThemeId,
  type TypographyId,
} from '../core';
import {
  ANIMATION_STYLES,
  MATERIAL_LIST,
  SURFACE_LIST,
  THEME_LIST,
  type ResolutionPreset,
} from '../render';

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
export const ASPECT_OPTIONS: readonly AspectPreset[] = ['1:1', '4:5', '9:16', '16:9', 'a4', 'custom'];
export const QUALITY_OPTIONS: readonly QualityPreset[] = ['low', 'balanced', 'high', 'export'];
export const CAPTION_POS_OPTIONS: readonly CaptionPosition[] = ['bottom', 'top', 'none'];
export const TYPOGRAPHY_OPTIONS: readonly TypographyId[] = ['editorial', 'serif', 'sans'];
export const SOUND_OPTIONS: readonly SoundPreset[] = ['off', 'powder', 'chalk', 'paper', 'ambience'];
export const EXPORT_SCOPE_OPTIONS: readonly { id: ExportScope; label: string }[] = [
  { id: 'full', label: 'Full card' },
  { id: 'captioned', label: 'Artwork + caption' },
  { id: 'artwork', label: 'Artwork only' },
  { id: 'transparent', label: 'Transparent' },
];
export const RESOLUTION_OPTIONS: readonly { id: ResolutionPreset; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'hd', label: 'HD' },
  { id: 'print', label: 'Print 300 DPI' },
];

const THEME_SHORT_NAMES: Record<ThemeId, string> = {
  'rice-red': 'Rice / Red',
  'turmeric-kumkum': 'Turmeric',
  'indigo-ivory': 'Indigo',
  'forest-sandal': 'Forest',
  'slate-chalk': 'Slate',
};

export interface AppRefs {
  readonly workspaceMain: HTMLElement;
  readonly studioMount: HTMLDivElement;
  readonly decodeMount: HTMLDivElement;
  readonly learnMount: HTMLDivElement;
  readonly traditionsMount: HTMLDivElement;
  readonly collectionMount: HTMLDivElement;
  readonly navCreateBtn: HTMLButtonElement;
  readonly navStudioBtn: HTMLButtonElement;
  readonly navDecodeBtn: HTMLButtonElement;
  readonly navLearnBtn: HTMLButtonElement;
  readonly navTraditionsBtn: HTMLButtonElement;
  readonly navCollectionBtn: HTMLButtonElement;
  readonly presentBtn: HTMLButtonElement;
  readonly analysisDetails: HTMLDetailsElement;
  readonly analysisGrid: HTMLDivElement;
  readonly analysisTraces: HTMLDivElement;
  readonly toggleEmbedSpec: HTMLInputElement;
  readonly downloadSpecJsonBtn: HTMLButtonElement;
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
  readonly senderInput: HTMLInputElement;
  readonly messageInput: HTMLTextAreaElement;
  readonly customDimRow: HTMLDivElement;
  readonly customWidthInput: HTMLInputElement;
  readonly customHeightInput: HTMLInputElement;
  readonly particleDensitySlider: HTMLInputElement;
  readonly particleDensityLabel: HTMLSpanElement;
  readonly materialNote: HTMLParagraphElement;
  readonly soundVolumeSlider: HTMLInputElement;
  readonly exportScopeSelect: HTMLSelectElement;
  readonly exportResSelect: HTMLSelectElement;
  readonly errorBox: HTMLDivElement;
  readonly errorText: HTMLSpanElement;
  readonly stripJoinersBtn: HTMLButtonElement;
  readonly sampleChips: HTMLDivElement;
  readonly toggleOneLine: HTMLInputElement;
  readonly toggleColorLoops: HTMLInputElement;
  readonly toggleDots: HTMLInputElement;
  readonly toggleMirrors: HTMLInputElement;
  readonly toggleCaption: HTMLInputElement;
  readonly saveCollectionBtn: HTMLButtonElement;
  readonly copyLinkBtn: HTMLButtonElement;
  readonly copyPresentLinkBtn: HTMLButtonElement;
  readonly downloadSvgBtn: HTMLButtonElement;
  readonly downloadAnimSvgBtn: HTMLButtonElement;
  readonly downloadPngBtn: HTMLButtonElement;
  readonly downloadTransparentBtn: HTMLButtonElement;
  readonly downloadPdfBtn: HTMLButtonElement;
  readonly downloadWebmBtn: HTMLButtonElement;
  readonly shareToast: HTMLParagraphElement;
  readonly langButtons: HTMLButtonElement[];
  readonly speedButtons: HTMLButtonElement[];
  readonly symButtons: HTMLButtonElement[];
  readonly borderButtons: HTMLButtonElement[];
  readonly aspectButtons: HTMLButtonElement[];
  readonly themeButtons: HTMLButtonElement[];
  readonly materialButtons: HTMLButtonElement[];
  readonly surfaceButtons: HTMLButtonElement[];
  readonly qualityButtons: HTMLButtonElement[];
  readonly animStyleButtons: HTMLButtonElement[];
  readonly captionPosButtons: HTMLButtonElement[];
  readonly typographyButtons: HTMLButtonElement[];
  readonly soundButtons: HTMLButtonElement[];
}

export function createAppDom(root: HTMLElement, initial: ShareState): AppRefs {
  const v3 = resolveV3Settings(initial);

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
        <nav class="primary-nav" aria-label="Studio sections">
          <button type="button" id="nav-create" class="nav-pill is-active" aria-current="page">Create</button>
          <button type="button" id="nav-studio" class="nav-pill">Studio</button>
          <button type="button" id="nav-decode" class="nav-pill">Decode</button>
          <button type="button" id="nav-learn" class="nav-pill">Learn</button>
          <button type="button" id="nav-traditions" class="nav-pill">Traditions</button>
          <button type="button" id="nav-collection" class="nav-pill">Collection</button>
        </nav>
        <div class="header-actions">
          <div class="lang-toggle" role="group" aria-label="Interface language">
            <button type="button" class="lang-btn" data-lang="en" aria-pressed="true">EN</button>
            <button type="button" class="lang-btn" data-lang="kn" aria-pressed="false">ಕನ್ನಡ</button>
          </div>
          <button type="button" id="present-btn" class="btn btn-secondary btn-sm" disabled>Present</button>
          <button type="button" id="open-how-btn" class="btn btn-secondary btn-sm"></button>
        </div>
      </header>

      <main id="workspace-main" class="workspace">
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
          <details id="analysis-details" class="analysis-drawer">
            <summary class="section-summary">Mathematical Analysis &amp; Bit Trace</summary>
            <div id="analysis-grid" class="analysis-grid"></div>
            <p class="input-helper" style="margin:6px 0 4px;">Select any character below to highlight its mirror orbits on the canvas:</p>
            <div id="analysis-traces" class="chip-row"></div>
          </details>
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
                <input id="toggle-oneline" class="toggle-input" type="checkbox" aria-describedby="oneline-collision-note" />
              </label>
              <p id="oneline-collision-note" class="input-helper" style="margin:-4px 2px 4px;"></p>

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

          <details class="panel-section studio-details" open>
            <summary class="section-summary">Materials, Surface &amp; Animation</summary>
            <div class="details-body">
              <span class="field-label" style="font-size:0.8rem;">Drawing material</span>
              <div class="pill-grid" role="group" aria-label="Drawing material">
                ${MATERIAL_LIST.map(
                  (m) => `<button type="button" class="seg-btn seg-btn-compact" data-material="${m.id}" title="${m.description}" aria-pressed="${v3.material === m.id}">${m.shortName}</button>`,
                ).join('')}
              </div>

              <span class="field-label" style="font-size:0.8rem;">Surface texture</span>
              <div class="pill-grid pill-grid-surface" role="group" aria-label="Surface texture">
                ${SURFACE_LIST.map(
                  (s) => `<button type="button" class="seg-btn seg-btn-compact" data-surface="${s.id}" title="${s.description}" aria-pressed="${v3.surface === s.id}">${s.shortName}</button>`,
                ).join('')}
              </div>

              <div class="slider-row">
                <label for="particle-density-slider" class="field-label" style="font-size:0.79rem;">Texture density</label>
                <input id="particle-density-slider" class="scrub-slider" type="range" min="25" max="200" step="5" value="${Math.round(v3.particleDensity * 100)}" />
                <span id="particle-density-label" class="progress-label">${Math.round(v3.particleDensity * 100)}%</span>
              </div>

              <span class="field-label" style="font-size:0.8rem;">Render quality</span>
              <div class="segmented-4" role="group" aria-label="Render quality">
                ${QUALITY_OPTIONS.map(
                  (q) => `<button type="button" class="seg-btn seg-btn-compact" data-quality="${q}" aria-pressed="${v3.quality === q}">${q[0]!.toUpperCase()}${q.slice(1)}</button>`,
                ).join('')}
              </div>

              <span class="field-label" style="font-size:0.8rem;">Drawing tip style</span>
              <div class="pill-grid" role="group" aria-label="Animation style">
                ${ANIMATION_STYLES.map(
                  (a) => `<button type="button" class="seg-btn seg-btn-compact" data-animstyle="${a.id}" aria-pressed="${v3.animationStyle === a.id}">${a.shortName}</button>`,
                ).join('')}
              </div>

              <p id="material-note" class="input-helper"></p>
            </div>
          </details>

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

          <details class="panel-section studio-details">
            <summary class="section-summary" id="ui-section-framing">Keepsake Card &amp; Composition</summary>
            <div class="details-body">
              <div class="segmented-3" role="group" aria-label="Aspect ratio">
                ${ASPECT_OPTIONS.map(
                  (ar) => `<button type="button" class="seg-btn seg-btn-compact" data-aspect="${ar}" aria-pressed="${initial.aspect === ar}"></button>`,
                ).join('')}
              </div>

              <div id="custom-dim-row" class="custom-dim-row" hidden>
                <label class="field-label" style="font-size:0.78rem;">
                  Width (px)
                  <input id="custom-width-input" class="text-input text-input-sm" type="number" min="320" max="4000" value="${v3.customWidth}" />
                </label>
                <label class="field-label" style="font-size:0.78rem;">
                  Height (px)
                  <input id="custom-height-input" class="text-input text-input-sm" type="number" min="320" max="4000" value="${v3.customHeight}" />
                </label>
              </div>

              <label for="occasion-input" id="ui-occasion-label" class="field-label"></label>
              <input id="occasion-input" class="text-input" type="text" autocomplete="off" spellcheck="false" />

              <label for="sender-input" class="field-label">Optional sender (from)</label>
              <input id="sender-input" class="text-input" type="text" placeholder="e.g. With love, Ananya" autocomplete="off" spellcheck="false" />

              <label for="message-input" class="field-label">Optional message</label>
              <textarea id="message-input" class="text-input text-area" rows="2" placeholder="A short blessing, greeting, or note…"></textarea>

              <span class="field-label" style="font-size:0.8rem;">Caption placement</span>
              <div class="segmented-3" role="group" aria-label="Caption placement">
                ${CAPTION_POS_OPTIONS.map(
                  (cp) => `<button type="button" class="seg-btn seg-btn-compact" data-captionpos="${cp}" aria-pressed="${v3.captionPosition === cp}">${cp[0]!.toUpperCase()}${cp.slice(1)}</button>`,
                ).join('')}
              </div>

              <span class="field-label" style="font-size:0.8rem;">Typography</span>
              <div class="segmented-3" role="group" aria-label="Typography">
                ${TYPOGRAPHY_OPTIONS.map(
                  (ty) => `<button type="button" class="seg-btn seg-btn-compact" data-typography="${ty}" aria-pressed="${v3.typography === ty}">${ty[0]!.toUpperCase()}${ty.slice(1)}</button>`,
                ).join('')}
              </div>
            </div>
          </details>

          <details class="panel-section studio-details">
            <summary class="section-summary">Optional Sound (Muted by default)</summary>
            <div class="details-body">
              <div class="pill-grid" role="group" aria-label="Drawing sound preset">
                ${SOUND_OPTIONS.map(
                  (sp) => `<button type="button" class="seg-btn seg-btn-compact" data-sound="${sp}" aria-pressed="${v3.soundPreset === sp}">${sp === 'off' ? 'Muted' : sp[0]!.toUpperCase() + sp.slice(1)}</button>`,
                ).join('')}
              </div>
              <div class="slider-row">
                <label for="sound-volume-slider" class="field-label" style="font-size:0.79rem;">Volume</label>
                <input id="sound-volume-slider" class="scrub-slider" type="range" min="0" max="100" value="35" />
              </div>
              <p class="input-helper">Synthesized softly in your browser via Web Audio — zero external audio downloads, never autoplays.</p>
            </div>
          </details>

          <div class="panel-section">
            <span id="ui-section-share" class="section-label"></span>
            <label class="toggle-item" for="toggle-caption">
              <span class="toggle-copy">
                <span id="ui-caption-title" class="toggle-title"></span>
                <span id="ui-caption-desc" class="toggle-desc"></span>
              </span>
              <input id="toggle-caption" class="toggle-input" type="checkbox" />
            </label>

            <div class="export-select-row">
              <label class="field-label" style="font-size:0.78rem;">
                Export scope
                <select id="export-scope-select" class="text-input text-input-sm">
                  ${EXPORT_SCOPE_OPTIONS.map((o) => `<option value="${o.id}">${o.label}</option>`).join('')}
                </select>
              </label>
              <label class="field-label" style="font-size:0.78rem;">
                Resolution
                <select id="export-res-select" class="text-input text-input-sm">
                  ${RESOLUTION_OPTIONS.map((o) => `<option value="${o.id}">${o.label}</option>`).join('')}
                </select>
              </label>
            </div>

            <label class="toggle-item" for="toggle-embed-spec">
              <span class="toggle-copy">
                <span class="toggle-title">Embed portable spec in SVG</span>
                <span class="toggle-desc">Adds plaintext <code>&lt;metadata id="kw-spec"&gt;</code> for reliable decoding</span>
              </span>
              <input id="toggle-embed-spec" class="toggle-input" type="checkbox" />
            </label>

            <div class="export-actions">
              <button type="button" id="save-collection-btn" class="btn btn-secondary btn-full" disabled>Save to collection</button>
              <button type="button" id="download-spec-json-btn" class="btn btn-secondary btn-full" disabled>Export Spec JSON (kw-spec-v1)</button>
              <button type="button" id="copy-link-btn" class="btn btn-primary"></button>
              <button type="button" id="copy-present-link-btn" class="btn btn-secondary" disabled>Presentation link</button>
              <button type="button" id="download-svg-btn" class="btn btn-secondary" disabled></button>
              <button type="button" id="download-anim-svg-btn" class="btn btn-secondary" disabled></button>
              <button type="button" id="download-png-btn" class="btn btn-secondary" disabled></button>
              <button type="button" id="download-transparent-btn" class="btn btn-secondary" disabled>Transparent PNG</button>
              <button type="button" id="download-pdf-btn" class="btn btn-secondary" disabled>Print PDF</button>
              <button type="button" id="download-webm-btn" class="btn btn-secondary" disabled></button>
            </div>
            <p class="input-helper">SVG exports clean vector paths (ideal for editing/plotters); PNG &amp; PDF preserve full raster surface &amp; material textures. Share links are plaintext, not encrypted.</p>
            <p id="share-toast" class="share-toast" role="status" aria-live="polite"></p>
          </div>
        </aside>
      </main>

      <div id="studio-mount"></div>
      <div id="decode-mount"></div>
      <div id="learn-mount"></div>
      <div id="traditions-mount"></div>
      <div id="collection-mount"></div>

      <footer class="site-footer">
        <span id="ui-footer-note"></span>
        <span>Shortcuts: <kbd>Space</kbd> play/pause · <kbd>R</kbd> replay · <kbd>Esc</kbd> close overlay</span>
      </footer>
    </div>
  `;

  const canvas = document.getElementById('kolam-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D Canvas context.');
  }

  return {
    workspaceMain: document.getElementById('workspace-main') as HTMLElement,
    studioMount: document.getElementById('studio-mount') as HTMLDivElement,
    decodeMount: document.getElementById('decode-mount') as HTMLDivElement,
    learnMount: document.getElementById('learn-mount') as HTMLDivElement,
    traditionsMount: document.getElementById('traditions-mount') as HTMLDivElement,
    collectionMount: document.getElementById('collection-mount') as HTMLDivElement,
    navCreateBtn: document.getElementById('nav-create') as HTMLButtonElement,
    navStudioBtn: document.getElementById('nav-studio') as HTMLButtonElement,
    navDecodeBtn: document.getElementById('nav-decode') as HTMLButtonElement,
    navLearnBtn: document.getElementById('nav-learn') as HTMLButtonElement,
    navTraditionsBtn: document.getElementById('nav-traditions') as HTMLButtonElement,
    navCollectionBtn: document.getElementById('nav-collection') as HTMLButtonElement,
    presentBtn: document.getElementById('present-btn') as HTMLButtonElement,
    analysisDetails: document.getElementById('analysis-details') as HTMLDetailsElement,
    analysisGrid: document.getElementById('analysis-grid') as HTMLDivElement,
    analysisTraces: document.getElementById('analysis-traces') as HTMLDivElement,
    toggleEmbedSpec: document.getElementById('toggle-embed-spec') as HTMLInputElement,
    downloadSpecJsonBtn: document.getElementById('download-spec-json-btn') as HTMLButtonElement,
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
    senderInput: document.getElementById('sender-input') as HTMLInputElement,
    messageInput: document.getElementById('message-input') as HTMLTextAreaElement,
    customDimRow: document.getElementById('custom-dim-row') as HTMLDivElement,
    customWidthInput: document.getElementById('custom-width-input') as HTMLInputElement,
    customHeightInput: document.getElementById('custom-height-input') as HTMLInputElement,
    particleDensitySlider: document.getElementById('particle-density-slider') as HTMLInputElement,
    particleDensityLabel: document.getElementById('particle-density-label') as HTMLSpanElement,
    materialNote: document.getElementById('material-note') as HTMLParagraphElement,
    soundVolumeSlider: document.getElementById('sound-volume-slider') as HTMLInputElement,
    exportScopeSelect: document.getElementById('export-scope-select') as HTMLSelectElement,
    exportResSelect: document.getElementById('export-res-select') as HTMLSelectElement,
    errorBox: document.getElementById('name-error') as HTMLDivElement,
    errorText: document.getElementById('name-error-text') as HTMLSpanElement,
    stripJoinersBtn: document.getElementById('strip-joiners-btn') as HTMLButtonElement,
    sampleChips: document.getElementById('sample-chips') as HTMLDivElement,
    toggleOneLine: document.getElementById('toggle-oneline') as HTMLInputElement,
    toggleColorLoops: document.getElementById('toggle-colorloops') as HTMLInputElement,
    toggleDots: document.getElementById('toggle-dots') as HTMLInputElement,
    toggleMirrors: document.getElementById('toggle-mirrors') as HTMLInputElement,
    toggleCaption: document.getElementById('toggle-caption') as HTMLInputElement,
    saveCollectionBtn: document.getElementById('save-collection-btn') as HTMLButtonElement,
    copyLinkBtn: document.getElementById('copy-link-btn') as HTMLButtonElement,
    copyPresentLinkBtn: document.getElementById('copy-present-link-btn') as HTMLButtonElement,
    downloadSvgBtn: document.getElementById('download-svg-btn') as HTMLButtonElement,
    downloadAnimSvgBtn: document.getElementById('download-anim-svg-btn') as HTMLButtonElement,
    downloadPngBtn: document.getElementById('download-png-btn') as HTMLButtonElement,
    downloadTransparentBtn: document.getElementById('download-transparent-btn') as HTMLButtonElement,
    downloadPdfBtn: document.getElementById('download-pdf-btn') as HTMLButtonElement,
    downloadWebmBtn: document.getElementById('download-webm-btn') as HTMLButtonElement,
    shareToast: document.getElementById('share-toast') as HTMLParagraphElement,
    langButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lang]')),
    speedButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('.speed-btn')),
    symButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-symmetry]')),
    borderButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-border]')),
    aspectButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-aspect]')),
    themeButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-theme]')),
    materialButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-material]')),
    surfaceButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-surface]')),
    qualityButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-quality]')),
    animStyleButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-animstyle]')),
    captionPosButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-captionpos]')),
    typographyButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-typography]')),
    soundButtons: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-sound]')),
  };
}

export type { AnimationStyle, MaterialId, SurfaceId };
