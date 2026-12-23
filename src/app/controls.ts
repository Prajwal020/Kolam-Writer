import {
  analyzePattern,
  buildPatternSpec,
  clamp,
  decodeShareHash,
  encodeShareHash,
  generateCombinedKolam,
  generateKolam,
  MAX_CUSTOM_DIM,
  MIN_CUSTOM_DIM,
  resolveV3Settings,
  stripZeroWidthJoiners,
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
  type UiLang,
} from '../core';
import {
  downloadAnimatedSvg,
  downloadPdf,
  downloadPng,
  downloadSvg,
  downloadWebm,
  getMaterial,
  makeExportFilename,
  triggerDownload,
  type ResolutionPreset,
} from '../render';
import { saveCreation } from '../collection/storage';
import type { CollectionViewHandle } from '../collection/view';
import type { DecodeViewHandle } from '../decode/view';
import type { PresentationHandle } from '../presentation/presenter';
import type { StudioHandle } from '../studio/editor';
import type { HowItWorksHandle } from '../ui/howItWorks';
import { getUiStrings } from '../ui/i18n';
import type { Animator } from './animator';
import type { SoundController } from './audio';
import type { CanvasView } from './canvasInteraction';
import {
  applyThemeToRoot,
  createHashSyncer,
  prefersReducedMotion,
  type AppState,
} from './state';
import { PAIR_SAMPLES, SINGLE_SAMPLES, type AppRefs } from './template';

export type ActiveView = 'create' | 'studio' | 'decode' | 'learn' | 'traditions' | 'collection';

export interface ControlsDeps {
  readonly state: AppState;
  readonly refs: AppRefs;
  readonly canvasView: CanvasView;
  readonly animator: Animator;
  readonly drawer: HowItWorksHandle;
  readonly sound: SoundController;
  readonly presenter: PresentationHandle;
  readonly studio: StudioHandle;
  readonly decoder: DecodeViewHandle;
  readonly learnEl: HTMLElement;
  readonly traditionsEl: HTMLElement;
  readonly collection: CollectionViewHandle;
  readonly canRecordWebm: boolean;
}

export function bindAppControls(deps: ControlsDeps): {
  readonly syncControls: () => void;
  readonly regenerate: (shouldAnimate: boolean) => void;
  readonly showToast: (msg: string, durationMs?: number) => void;
  readonly openFromShare: (next: ShareState, openPresent: boolean) => void;
  readonly setActiveView: (view: ActiveView) => void;
} {
  const {
    state,
    refs,
    canvasView,
    animator,
    drawer,
    sound,
    presenter,
    studio,
    decoder,
    learnEl,
    traditionsEl,
    collection,
    canRecordWebm,
  } = deps;
  const scheduleHashSync = createHashSyncer();
  let toastTimer: number | null = null;
  let activeView: ActiveView = 'create';
  let activeTraceIdx: number | null = null;

  function setActiveView(view: ActiveView): void {
    activeView = view;
    const map: Record<ActiveView, [HTMLElement, HTMLButtonElement]> = {
      create: [refs.workspaceMain, refs.navCreateBtn],
      studio: [studio.element, refs.navStudioBtn],
      decode: [decoder.element, refs.navDecodeBtn],
      learn: [learnEl, refs.navLearnBtn],
      traditions: [traditionsEl, refs.navTraditionsBtn],
      collection: [collection.element, refs.navCollectionBtn],
    };
    (Object.keys(map) as ActiveView[]).forEach((key) => {
      const [panel, btn] = map[key];
      const on = key === view;
      panel.hidden = !on;
      btn.classList.toggle('is-active', on);
      if (on) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    if (view === 'create') {
      canvasView.renderFrame();
    } else if (view === 'collection') {
      collection.refresh();
    }
  }

  function renderAnalysisDashboard(): void {
    refs.analysisGrid.innerHTML = '';
    refs.analysisTraces.innerHTML = '';
    activeTraceIdx = null;
    state.highlightedPositions = null;

    const pattern = state.currentPattern;
    if (!pattern) return;
    const report = analyzePattern(pattern);
    const items: [string, string][] = [
      ['Grid', `${report.rows}×${report.cols} (${report.dotCount} dots)`],
      ['Internal sites', `${report.availableSites}`],
      ['Active mirrors', `${report.activeMirrors} (${report.mirrorDensityPct}%)`],
      ['Orbits', `${report.independentOrbits}`],
      ['Header bits', `${report.headerLength}`],
      ['Payload bits', `${report.payloadLength}`],
      ['Capacity', `${report.capacity} (${report.utilizationPct}% used)`],
      ['Loops', `${report.baseLoopCount} → ${report.loopCount}`],
      ['Loop lengths', report.loopLengths.slice(0, 8).join(', ') + (report.loopLengths.length > 8 ? '…' : '')],
      ['Curve length', `${report.totalCurveLength} u`],
      ['Requested', report.requestedSymmetry],
      ['Achieved', report.achievedSymmetry],
      ['Bridge flips', `${report.flipCount}`],
    ];
    for (const [k, v] of items) {
      const cell = document.createElement('div');
      cell.className = 'analysis-cell';
      const lbl = document.createElement('span');
      lbl.textContent = k;
      const val = document.createElement('strong');
      val.textContent = v;
      cell.append(lbl, val);
      refs.analysisGrid.append(cell);
    }
    report.charTraces.forEach((tr, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.title = `${tr.label} (${tr.codePointHex}) → ${tr.offsetValue} → ${tr.bits} → orbits [${tr.orbitIds.join(',')}]`;
      btn.textContent = `${tr.label}: ${tr.bits}`;
      btn.addEventListener('click', () => {
        if (activeTraceIdx === idx) {
          activeTraceIdx = null;
          state.highlightedPositions = null;
        } else {
          activeTraceIdx = idx;
          state.highlightedPositions = tr.positions;
          if (!state.share.showMirrors) {
            state.share = { ...state.share, showMirrors: true };
            refs.toggleMirrors.checked = true;
          }
        }
        refs.analysisTraces.querySelectorAll('button').forEach((b, j) => {
          b.classList.toggle('is-active', j === activeTraceIdx);
        });
        canvasView.renderFrame();
      });
      refs.analysisTraces.append(btn);
    });
  }

  function updateMaterialNote(): void {
    const v3 = resolveV3Settings(state.share);
    const mat = getMaterial(v3.material);
    refs.materialNote.textContent =
      mat.svgFidelity === 'exact'
        ? `${mat.description}`
        : `${mat.description} Raster texture appears in Canvas/PNG/PDF; SVG exports crisp vector lines.`;
  }

  function setText(id: string, text: string): void {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function showToast(msg: string, durationMs = 2800): void {
    refs.shareToast.textContent = msg;
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      refs.shareToast.textContent = '';
      toastTimer = null;
    }, durationMs);
  }

  function applyLanguage(lang: UiLang): void {
    const t = getUiStrings(lang);
    document.documentElement.lang = lang;
    setText('ui-app-title', t.appTitle);
    setText('ui-app-subtitle', t.appSubtitle);
    refs.openHowBtn.textContent = t.howItWorks;
    setText('ui-empty-title', t.emptyTitle);
    setText('ui-empty-text', t.emptyText);
    refs.replayBtn.textContent = t.replay;
    refs.replayBtn.setAttribute('aria-label', t.replay);
    refs.tabSingle.textContent = t.singleTab;
    refs.tabPair.textContent = t.pairTab;
    setText('ui-single-label', t.singleLabel);
    refs.nameInput.placeholder = t.singlePlaceholder;
    setText('ui-first-label', t.firstNameLabel);
    setText('ui-second-label', t.secondNameLabel);
    setText('ui-pair-helper', t.pairHelper);
    setText('name-helper', t.inputHelper);
    refs.stripJoinersBtn.textContent = t.stripJoiners;
    setText('ui-section-pattern', t.sectionPattern);
    setText('ui-sym-label', t.symmetryLabel);
    setText('ui-oneline-title', t.oneLineTitle);
    setText('ui-oneline-desc', t.oneLineDesc);
    setText('oneline-collision-note', t.oneLineCollisionNote);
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
    refs.occasionInput.placeholder = t.occasionPlaceholder;
    setText('ui-section-share', t.sectionShare);
    setText('ui-caption-title', t.captionTitle);
    setText('ui-caption-desc', t.captionDesc);
    refs.copyLinkBtn.textContent = t.copyLink;
    refs.downloadSvgBtn.textContent = t.downloadSvg;
    refs.downloadAnimSvgBtn.textContent = t.downloadAnimSvg;
    refs.downloadPngBtn.textContent = t.downloadPng;
    refs.downloadWebmBtn.textContent = t.downloadWebm;
    setText('ui-footer-note', t.footerNote);
    setText('ui-hover-hint', t.hoverTipHint);
    refs.mergeToggleBtn.textContent = state.mergeMode ? t.stopMerge : t.watchMerge;

    for (const b of refs.symButtons) {
      b.textContent = t.symmetryOptions[b.dataset.symmetry as SymmetryMode];
    }
    for (const b of refs.borderButtons) {
      b.textContent = t.borders[b.dataset.border as BorderStyle];
    }
    for (const b of refs.aspectButtons) {
      b.textContent = t.aspectOptions[b.dataset.aspect as AspectPreset];
    }
    for (const b of refs.langButtons) {
      const active = b.dataset.lang === lang;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    }
  }

  function renderSampleChips(): void {
    refs.sampleChips.innerHTML = '';
    if (state.share.combineMode) {
      for (const [a, b] of PAIR_SAMPLES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn';
        btn.textContent = `${a} + ${b}`;
        btn.addEventListener('click', () => {
          state.share = { ...state.share, name: a, partnerName: b, combineMode: true };
          refs.pairAInput.value = a;
          refs.pairBInput.value = b;
          regenerate(true);
        });
        refs.sampleChips.append(btn);
      }
    } else {
      for (const sample of SINGLE_SAMPLES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn';
        btn.textContent = sample;
        btn.addEventListener('click', () => {
          state.share = { ...state.share, name: sample };
          refs.nameInput.value = sample;
          regenerate(true);
        });
        refs.sampleChips.append(btn);
      }
    }
  }

  function syncControls(): void {
    const v3 = resolveV3Settings(state.share);
    applyThemeToRoot(state.share.theme);
    applyLanguage(state.share.lang);

    refs.tabSingle.classList.toggle('is-active', !state.share.combineMode);
    refs.tabSingle.setAttribute('aria-selected', String(!state.share.combineMode));
    refs.tabSingle.tabIndex = state.share.combineMode ? -1 : 0;
    refs.tabPair.classList.toggle('is-active', state.share.combineMode);
    refs.tabPair.setAttribute('aria-selected', String(state.share.combineMode));
    refs.tabPair.tabIndex = state.share.combineMode ? 0 : -1;
    refs.singleInputs.hidden = state.share.combineMode;
    refs.pairInputs.hidden = !state.share.combineMode;

    refs.nameInput.value = state.share.name;
    refs.pairAInput.value = state.share.name;
    refs.pairBInput.value = state.share.partnerName;
    refs.occasionInput.value = state.share.occasion;
    refs.senderInput.value = v3.sender;
    refs.messageInput.value = v3.message;
    refs.customDimRow.hidden = state.share.aspect !== 'custom';
    refs.customWidthInput.value = String(v3.customWidth);
    refs.customHeightInput.value = String(v3.customHeight);
    refs.particleDensitySlider.value = String(Math.round(v3.particleDensity * 100));
    refs.particleDensityLabel.textContent = `${Math.round(v3.particleDensity * 100)}%`;

    refs.toggleOneLine.checked = state.share.oneLine;
    refs.toggleColorLoops.checked = state.share.colorLoops;
    refs.toggleDots.checked = state.share.showDots;
    refs.toggleMirrors.checked = state.share.showMirrors;
    refs.toggleCaption.checked = state.share.showCaption;

    for (const btn of refs.speedButtons) {
      const active = Number(btn.dataset.speed) === state.share.speed;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.symButtons) {
      const active = btn.dataset.symmetry === state.share.symmetryMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.borderButtons) {
      const active = btn.dataset.border === state.share.border;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.aspectButtons) {
      const active = btn.dataset.aspect === state.share.aspect;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.themeButtons) {
      const active = btn.dataset.theme === state.share.theme;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.materialButtons) {
      const active = btn.dataset.material === v3.material;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.surfaceButtons) {
      const active = btn.dataset.surface === v3.surface;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.qualityButtons) {
      const active = btn.dataset.quality === v3.quality;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.animStyleButtons) {
      const active = btn.dataset.animstyle === v3.animationStyle;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.captionPosButtons) {
      const active = btn.dataset.captionpos === v3.captionPosition;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.typographyButtons) {
      const active = btn.dataset.typography === v3.typography;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    for (const btn of refs.soundButtons) {
      const active = btn.dataset.sound === v3.soundPreset;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    updateMaterialNote();
    renderSampleChips();
    canvasView.syncAspectClass();
  }

  function updateMetricsAndErrors(): void {
    const setInvalid = (el: HTMLInputElement, invalid: boolean): void => {
      el.classList.toggle('is-invalid', invalid);
      if (invalid) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    };

    if (state.currentError) {
      refs.errorBox.hidden = false;
      refs.errorText.textContent = state.currentError.message;
      refs.stripJoinersBtn.hidden = !state.currentError.hasJoiner;
      setInvalid(refs.nameInput, !state.share.combineMode);
      const pairAMissing = state.share.combineMode && state.share.name.trim().length === 0;
      const pairBMissing = state.share.combineMode && state.share.partnerName.trim().length === 0;
      if (state.share.combineMode && (pairAMissing || pairBMissing)) {
        setInvalid(refs.pairAInput, pairAMissing);
        setInvalid(refs.pairBInput, pairBMissing);
      } else {
        setInvalid(refs.pairAInput, state.share.combineMode);
        setInvalid(refs.pairBInput, state.share.combineMode);
      }
    } else {
      refs.errorBox.hidden = true;
      refs.errorText.textContent = '';
      refs.stripJoinersBtn.hidden = true;
      setInvalid(refs.nameInput, false);
      setInvalid(refs.pairAInput, false);
      setInvalid(refs.pairBInput, false);
    }

    const pattern = state.currentPattern;
    const hasPattern = pattern !== null;
    refs.emptyOverlay.hidden = hasPattern;
    refs.playPauseBtn.disabled = !hasPattern;
    refs.replayBtn.disabled = !hasPattern;
    refs.scrubSlider.disabled = !hasPattern;
    refs.downloadSvgBtn.disabled = !hasPattern;
    refs.downloadAnimSvgBtn.disabled = !hasPattern;
    refs.downloadPngBtn.disabled = !hasPattern;
    refs.downloadTransparentBtn.disabled = !hasPattern;
    refs.downloadPdfBtn.disabled = !hasPattern;
    refs.saveCollectionBtn.disabled = !hasPattern;
    refs.downloadSpecJsonBtn.disabled = !hasPattern;
    refs.copyPresentLinkBtn.disabled = !hasPattern;
    refs.presentBtn.disabled = !hasPattern;
    refs.downloadWebmBtn.disabled = !hasPattern || !canRecordWebm;
    renderAnalysisDashboard();
    if (!canRecordWebm) {
      refs.downloadWebmBtn.title = 'WebM recording requires MediaRecorder & canvas.captureStream support.';
    }

    refs.mergeBar.hidden = !(pattern && pattern.oneLine && pattern.flips.length > 0);
    refs.metricsStrip.innerHTML = '';
    refs.symmetryNote.hidden = true;
    refs.symmetryNote.textContent = '';
    if (!pattern) return;

    const makeChip = (label: string, value: string, highlight = false) => {
      const span = document.createElement('span');
      span.className = highlight ? 'metric-chip is-highlight' : 'metric-chip';
      if (label) {
        span.append(document.createTextNode(`${label}: `));
        const strong = document.createElement('strong');
        strong.textContent = value;
        span.append(strong);
      } else {
        span.textContent = value;
      }
      return span;
    };

    const modeLabel = (mode: SymmetryMode): string =>
      mode === 'd4'
        ? '8-fold (D₄)'
        : mode === 'c4'
          ? 'Spin (C₄)'
          : mode === 'd2'
            ? '4-fold (D₂)'
            : 'Asymmetric';

    const achievedLabel = pattern.symmetryFlags.eightFold
      ? '8-fold (D₄)'
      : pattern.symmetryFlags.rotational90
        ? 'Spin (C₄)'
        : pattern.isFourFoldSymmetric
          ? '4-fold (D₂)'
          : pattern.symmetryFlags.horizontal ||
              pattern.symmetryFlags.vertical ||
              pattern.symmetryFlags.rotational180
            ? '2-fold'
            : 'Asymmetric';

    const requestedLabel = modeLabel(pattern.symmetryMode);

    refs.metricsStrip.append(makeChip('Grid', `${pattern.rows}×${pattern.cols}`));
    refs.metricsStrip.append(makeChip('Bits', `${pattern.bits.length}/${pattern.capacity}`));
    if (pattern.oneLine && pattern.flips.length > 0) {
      refs.metricsStrip.append(makeChip('Loops', `${pattern.baseLoopCount} → 1 (${pattern.flips.length} flips)`));
    } else {
      refs.metricsStrip.append(makeChip('Loops', `${pattern.loopCount}`));
    }
    refs.metricsStrip.append(makeChip('Symmetry', achievedLabel));
    if (pattern.isCombined) {
      refs.metricsStrip.append(makeChip('', 'A + B = B + A', true));
    }

    // Explicitly explain whenever one-line unification had to give up requested symmetry.
    if (pattern.oneLine && pattern.flips.length > 0 && achievedLabel !== requestedLabel) {
      const steps = new Set(pattern.flips.map((f) => f.stepIndex)).size;
      const fourFoldSteps = new Set(
        pattern.flips.filter((f) => f.stepSymmetry === 'four-fold').map((f) => f.stepIndex),
      ).size;
      refs.symmetryNote.textContent =
        `Requested ${requestedLabel}, achieved ${achievedLabel}: one-line mode flipped ${pattern.flips.length} bridge ${pattern.flips.length === 1 ? 'site' : 'sites'} across ${steps} ${steps === 1 ? 'step' : 'steps'}` +
        (fourFoldSteps > 0 ? ` (${fourFoldSteps} four-fold symmetric)` : '') +
        ` to connect ${pattern.baseLoopCount} loops into 1.`;
      refs.symmetryNote.hidden = false;
    }
  }

  function regenerate(shouldAnimate: boolean): void {
    state.hoveredLoopId = null;
    state.lockedLoopId = null;
    state.mergeMode = false;
    state.mergeTimeline = [];

    const { name: rawA, partnerName: rawB, combineMode, symmetryMode, oneLine } = state.share;
    const isEmpty = combineMode
      ? rawA.trim().length === 0 && rawB.trim().length === 0
      : rawA.trim().length === 0;

    if (isEmpty) {
      state.currentPattern = null;
      state.currentError = null;
      state.progress = 0;
      state.isPlaying = false;
      updateMetricsAndErrors();
      canvasView.renderFrame();
      if (!prefersReducedMotion()) animator.start(false);
      scheduleHashSync(state.share);
      return;
    }

    const result = combineMode
      ? generateCombinedKolam(rawA, rawB, { symmetryMode, oneLine })
      : generateKolam(rawA, { symmetryMode, oneLine });

    if (!result.ok) {
      state.currentPattern = null;
      if (combineMode && result.code === 'EMPTY') {
        state.currentError = {
          message: 'Enter both names to generate combined kolam-inspired name art.',
          hasJoiner: false,
        };
      } else {
        const hasJoiner =
          result.code === 'INVALID_CHARS' &&
          (result.invalidChars?.some((c) => c === '\u200c' || c === '\u200d') ?? false);
        state.currentError = { message: result.error, hasJoiner };
      }
      state.isPlaying = false;
      animator.stop();
      state.progress = 0;
      updateMetricsAndErrors();
      canvasView.renderFrame();
      scheduleHashSync(state.share);
      return;
    }

    state.currentPattern = result.pattern;
    state.currentError = null;
    updateMetricsAndErrors();
    scheduleHashSync(state.share);

    if (shouldAnimate && !prefersReducedMotion()) {
      animator.start(true);
    } else {
      state.isPlaying = false;
      animator.stop();
      state.progress = 1;
      canvasView.renderFrame();
    }
  }

  function switchCombineMode(combineMode: boolean): void {
    if (state.share.combineMode === combineMode) return;
    state.share = { ...state.share, combineMode };
    syncControls();
    regenerate(true);
  }

  // Wire event listeners
  refs.navCreateBtn.addEventListener('click', () => setActiveView('create'));
  refs.navStudioBtn.addEventListener('click', () => setActiveView('studio'));
  refs.navDecodeBtn.addEventListener('click', () => setActiveView('decode'));
  refs.navLearnBtn.addEventListener('click', () => setActiveView('learn'));
  refs.navTraditionsBtn.addEventListener('click', () => setActiveView('traditions'));
  refs.navCollectionBtn.addEventListener('click', () => setActiveView('collection'));

  refs.presentBtn.addEventListener('click', () => {
    if (!state.currentPattern) return;
    animator.stop();
    state.isPlaying = false;
    state.progress = 1;
    canvasView.renderFrame();
    presenter.open(state.currentPattern, { ...state.share, presentMode: true }, refs.presentBtn);
  });

  refs.openHowBtn.addEventListener('click', () =>
    drawer.open(state.currentPattern, state.share.lang, refs.openHowBtn),
  );

  for (const btn of refs.langButtons) {
    btn.addEventListener('click', () => {
      state.share = { ...state.share, lang: btn.dataset.lang as UiLang };
      applyLanguage(state.share.lang);
      canvasView.renderFrame();
      scheduleHashSync(state.share);
    });
  }

  refs.playPauseBtn.addEventListener('click', () => animator.togglePlayPause());
  refs.replayBtn.addEventListener('click', () => animator.replay());
  refs.mergeToggleBtn.addEventListener('click', () => {
    if (state.mergeMode) animator.stopMergeVisualizer();
    else animator.startMergeVisualizer();
  });
  refs.scrubSlider.addEventListener('input', () =>
    animator.scrubTo(Number(refs.scrubSlider.value) / 1000),
  );

  for (const btn of refs.speedButtons) {
    btn.addEventListener('click', () => {
      const next = Number(btn.dataset.speed);
      state.share = { ...state.share, speed: next };
      for (const b of refs.speedButtons) {
        const active = Number(b.dataset.speed) === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      scheduleHashSync(state.share);
    });
  }

  refs.tabSingle.addEventListener('click', () => switchCombineMode(false));
  refs.tabPair.addEventListener('click', () => switchCombineMode(true));
  refs.tabSingle.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      switchCombineMode(true);
      refs.tabPair.focus();
    }
  });
  refs.tabPair.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      switchCombineMode(false);
      refs.tabSingle.focus();
    }
  });

  refs.nameInput.addEventListener('input', () => {
    state.share = { ...state.share, name: refs.nameInput.value };
    regenerate(false);
  });
  refs.nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && state.currentPattern) {
      e.preventDefault();
      animator.start(true);
    }
  });
  refs.pairAInput.addEventListener('input', () => {
    state.share = { ...state.share, name: refs.pairAInput.value };
    regenerate(false);
  });
  refs.pairBInput.addEventListener('input', () => {
    state.share = { ...state.share, partnerName: refs.pairBInput.value };
    regenerate(false);
  });
  refs.occasionInput.addEventListener('input', () => {
    state.share = { ...state.share, occasion: refs.occasionInput.value };
    canvasView.renderFrame();
    scheduleHashSync(state.share);
  });

  refs.senderInput.addEventListener('input', () => {
    state.share = { ...state.share, sender: refs.senderInput.value };
    canvasView.renderFrame();
    scheduleHashSync(state.share);
  });

  refs.messageInput.addEventListener('input', () => {
    state.share = { ...state.share, message: refs.messageInput.value };
    canvasView.renderFrame();
    scheduleHashSync(state.share);
  });

  const applyCustomDims = (): void => {
    const cw = clamp(Math.round(Number(refs.customWidthInput.value) || 1200), MIN_CUSTOM_DIM, MAX_CUSTOM_DIM);
    const ch = clamp(Math.round(Number(refs.customHeightInput.value) || 1200), MIN_CUSTOM_DIM, MAX_CUSTOM_DIM);
    state.share = { ...state.share, customWidth: cw, customHeight: ch };
    canvasView.renderFrame();
    scheduleHashSync(state.share);
  };
  refs.customWidthInput.addEventListener('change', applyCustomDims);
  refs.customHeightInput.addEventListener('change', applyCustomDims);

  for (const btn of refs.materialButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.material as MaterialId;
      state.share = { ...state.share, material: next };
      for (const b of refs.materialButtons) {
        const active = b.dataset.material === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      updateMaterialNote();
      canvasView.renderFrame();
      scheduleHashSync(state.share);
    });
  }

  for (const btn of refs.surfaceButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.surface as SurfaceId;
      state.share = { ...state.share, surface: next };
      for (const b of refs.surfaceButtons) {
        const active = b.dataset.surface === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      canvasView.renderFrame();
      scheduleHashSync(state.share);
    });
  }

  refs.particleDensitySlider.addEventListener('input', () => {
    const val = Math.round(Number(refs.particleDensitySlider.value));
    refs.particleDensityLabel.textContent = `${val}%`;
    state.share = { ...state.share, particleDensity: val / 100 };
    canvasView.renderFrame();
    scheduleHashSync(state.share);
  });

  for (const btn of refs.qualityButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.quality as QualityPreset;
      state.share = { ...state.share, quality: next };
      for (const b of refs.qualityButtons) {
        const active = b.dataset.quality === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      canvasView.renderFrame();
      scheduleHashSync(state.share);
    });
  }

  for (const btn of refs.animStyleButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.animstyle as AnimationStyle;
      state.share = { ...state.share, animationStyle: next };
      for (const b of refs.animStyleButtons) {
        const active = b.dataset.animstyle === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      scheduleHashSync(state.share);
      if (state.currentPattern && !prefersReducedMotion()) animator.replay();
    });
  }

  for (const btn of refs.captionPosButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.captionpos as CaptionPosition;
      const showCaption = next !== 'none';
      state.share = { ...state.share, captionPosition: next, showCaption };
      refs.toggleCaption.checked = showCaption;
      for (const b of refs.captionPosButtons) {
        const active = b.dataset.captionpos === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      canvasView.renderFrame();
      scheduleHashSync(state.share);
    });
  }

  for (const btn of refs.typographyButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.typography as TypographyId;
      state.share = { ...state.share, typography: next };
      for (const b of refs.typographyButtons) {
        const active = b.dataset.typography === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      canvasView.renderFrame();
      scheduleHashSync(state.share);
    });
  }

  for (const btn of refs.soundButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.sound as SoundPreset;
      state.share = { ...state.share, soundPreset: next };
      sound.setPreset(next);
      sound.setPlaying(state.isPlaying, state.share.speed);
      for (const b of refs.soundButtons) {
        const active = b.dataset.sound === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      scheduleHashSync(state.share);
    });
  }

  refs.soundVolumeSlider.addEventListener('input', () => {
    sound.setVolume(Number(refs.soundVolumeSlider.value) / 100);
  });

  refs.swapBtn.addEventListener('click', () => {
    const a = state.share.name;
    const b = state.share.partnerName;
    state.share = { ...state.share, name: b, partnerName: a };
    refs.pairAInput.value = b;
    refs.pairBInput.value = a;
    regenerate(false);
    if (state.currentPattern) {
      showToast(getUiStrings(state.share.lang).swappedMsg);
    }
  });

  refs.stripJoinersBtn.addEventListener('click', () => {
    state.share = {
      ...state.share,
      name: stripZeroWidthJoiners(state.share.name),
      partnerName: stripZeroWidthJoiners(state.share.partnerName),
    };
    refs.nameInput.value = state.share.name;
    refs.pairAInput.value = state.share.name;
    refs.pairBInput.value = state.share.partnerName;
    regenerate(true);
  });

  for (const btn of refs.symButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.symmetry as SymmetryMode;
      state.share = { ...state.share, symmetryMode: next, symmetric: next !== 'none' };
      for (const b of refs.symButtons) {
        const active = b.dataset.symmetry === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      regenerate(true);
    });
  }

  refs.toggleOneLine.addEventListener('change', () => {
    state.share = { ...state.share, oneLine: refs.toggleOneLine.checked };
    regenerate(true);
  });
  refs.toggleColorLoops.addEventListener('change', () => {
    state.share = { ...state.share, colorLoops: refs.toggleColorLoops.checked };
    canvasView.renderFrame();
    scheduleHashSync(state.share);
  });
  refs.toggleDots.addEventListener('change', () => {
    state.share = { ...state.share, showDots: refs.toggleDots.checked };
    canvasView.renderFrame();
    scheduleHashSync(state.share);
  });
  refs.toggleMirrors.addEventListener('change', () => {
    state.share = { ...state.share, showMirrors: refs.toggleMirrors.checked };
    canvasView.renderFrame();
    scheduleHashSync(state.share);
  });
  refs.toggleCaption.addEventListener('change', () => {
    state.share = { ...state.share, showCaption: refs.toggleCaption.checked };
    canvasView.renderFrame();
    scheduleHashSync(state.share);
  });

  for (const btn of refs.borderButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.border as BorderStyle;
      state.share = { ...state.share, border: next };
      for (const b of refs.borderButtons) {
        const active = b.dataset.border === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      canvasView.renderFrame();
      scheduleHashSync(state.share);
    });
  }

  for (const btn of refs.aspectButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.aspect as AspectPreset;
      state.share = { ...state.share, aspect: next };
      refs.customDimRow.hidden = next !== 'custom';
      for (const b of refs.aspectButtons) {
        const active = b.dataset.aspect === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      canvasView.renderFrame();
      scheduleHashSync(state.share);
    });
  }

  for (const btn of refs.themeButtons) {
    btn.addEventListener('click', () => {
      const next = btn.dataset.theme as ThemeId;
      state.share = { ...state.share, theme: next };
      applyThemeToRoot(next);
      for (const b of refs.themeButtons) {
        const active = b.dataset.theme === next;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      }
      canvasView.renderFrame();
      scheduleHashSync(state.share);
    });
  }

  refs.copyLinkBtn.addEventListener('click', async () => {
    const hash = encodeShareHash(state.share);
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}${hash ? `#${hash}` : ''}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(getUiStrings(state.share.lang).linkCopied);
    } catch {
      window.history.replaceState(null, '', hash ? `#${hash}` : window.location.pathname + window.location.search);
      showToast('Copy failed — link updated in the address bar.');
    }
  });

  refs.saveCollectionBtn.addEventListener('click', () => {
    if (!state.currentPattern) return;
    const saved = saveCreation(state.share);
    if (saved.ok) {
      showToast(`Saved "${saved.data.title}" to Collection.`);
      collection.refresh();
    } else {
      showToast(saved.error, 4500);
    }
  });

  refs.copyPresentLinkBtn.addEventListener('click', async () => {
    const hash = encodeShareHash({ ...state.share, presentMode: true });
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#${hash}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Presentation link copied!');
    } catch {
      window.history.replaceState(null, '', `#${hash}`);
      showToast('Copy failed — presentation link updated in address bar.');
    }
  });

  const getExportOpts = (): { scope: ExportScope; resolution: ResolutionPreset } => ({
    scope: (refs.exportScopeSelect.value as ExportScope) || 'full',
    resolution: (refs.exportResSelect.value as ResolutionPreset) || 'standard',
  });

  refs.downloadSpecJsonBtn.addEventListener('click', () => {
    if (!state.currentPattern) return;
    const spec = buildPatternSpec(state.currentPattern, state.share);
    triggerDownload(
      new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json;charset=utf-8' }),
      makeExportFilename(state.currentPattern, 'json', 'spec'),
    );
    showToast('Portable spec JSON exported.');
  });

  refs.downloadSvgBtn.addEventListener('click', () => {
    if (!state.currentPattern) return;
    const opts = getExportOpts();
    downloadSvg(state.currentPattern, canvasView.getRenderSettings({ highlightedLoopId: null, highlightedPositions: null }), {
      ...opts,
      ...(refs.toggleEmbedSpec.checked
        ? { embedSpec: buildPatternSpec(state.currentPattern, state.share) }
        : {}),
    });
    showToast(refs.toggleEmbedSpec.checked ? 'SVG with portable spec downloaded.' : 'SVG downloaded.');
  });

  refs.downloadAnimSvgBtn.addEventListener('click', () => {
    if (!state.currentPattern) return;
    downloadAnimatedSvg(
      state.currentPattern,
      canvasView.getRenderSettings({ highlightedLoopId: null }),
      state.share.speed,
      getExportOpts(),
    );
    showToast('Animated SVG downloaded.');
  });

  refs.downloadPngBtn.addEventListener('click', async () => {
    if (!state.currentPattern) return;
    refs.downloadPngBtn.disabled = true;
    try {
      const dims = await downloadPng(
        state.currentPattern,
        canvasView.getRenderSettings({ highlightedLoopId: null }),
        getExportOpts(),
      );
      showToast(`PNG downloaded (${dims.width}×${dims.height}).`);
    } catch {
      showToast('PNG export failed in this browser.');
    } finally {
      refs.downloadPngBtn.disabled = !state.currentPattern;
    }
  });

  refs.downloadTransparentBtn.addEventListener('click', async () => {
    if (!state.currentPattern) return;
    refs.downloadTransparentBtn.disabled = true;
    try {
      const dims = await downloadPng(
        state.currentPattern,
        canvasView.getRenderSettings({ highlightedLoopId: null }),
        { scope: 'transparent', resolution: getExportOpts().resolution },
      );
      showToast(`Transparent PNG downloaded (${dims.width}×${dims.height}).`);
    } catch {
      showToast('Transparent PNG export failed.');
    } finally {
      refs.downloadTransparentBtn.disabled = !state.currentPattern;
    }
  });

  refs.downloadPdfBtn.addEventListener('click', async () => {
    if (!state.currentPattern) return;
    refs.downloadPdfBtn.disabled = true;
    try {
      const dims = await downloadPdf(
        state.currentPattern,
        canvasView.getRenderSettings({ highlightedLoopId: null }),
        { scope: getExportOpts().scope, resolution: 'print' },
      );
      showToast(`Print PDF downloaded (${dims.width}×${dims.height} px).`);
    } catch {
      showToast('PDF export failed in this browser.');
    } finally {
      refs.downloadPdfBtn.disabled = !state.currentPattern;
    }
  });

  refs.downloadWebmBtn.addEventListener('click', async () => {
    if (!state.currentPattern || !canRecordWebm) return;
    const t = getUiStrings(state.share.lang);
    refs.downloadWebmBtn.disabled = true;
    try {
      await downloadWebm(
        state.currentPattern,
        canvasView.getRenderSettings({ highlightedLoopId: null }),
        state.share.speed,
        (frac) => {
          refs.downloadWebmBtn.textContent = `${Math.round(frac * 100)}%…`;
        },
      );
      showToast('WebM video downloaded.');
    } catch {
      showToast('WebM export unavailable here — try Animated SVG instead.', 5500);
    } finally {
      refs.downloadWebmBtn.textContent = t.downloadWebm;
      refs.downloadWebmBtn.disabled = !state.currentPattern || !canRecordWebm;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (drawer.isOpen() || presenter.isOpen() || activeView !== 'create') return;
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName;
    if (
      target?.isContentEditable ||
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      tag === 'BUTTON'
    ) {
      return;
    }
    if (e.key === ' ' && state.currentPattern) {
      e.preventDefault();
      animator.togglePlayPause();
    } else if ((e.key === 'r' || e.key === 'R') && state.currentPattern) {
      e.preventDefault();
      animator.replay();
    }
  });

  function openFromShare(next: ShareState, openPresent: boolean): void {
    state.share = { ...next, presentMode: openPresent };
    setActiveView('create');
    syncControls();
    regenerate(!openPresent);
    if (openPresent && state.currentPattern) {
      state.progress = 1;
      canvasView.renderFrame();
      presenter.open(state.currentPattern, state.share);
    }
  }

  window.addEventListener('hashchange', () => {
    const next = decodeShareHash(window.location.hash);
    if (presenter.isOpen() && !next.presentMode) presenter.close();
    openFromShare(next, Boolean(next.presentMode));
  });

  return { syncControls, regenerate, showToast, openFromShare, setActiveView };
}
