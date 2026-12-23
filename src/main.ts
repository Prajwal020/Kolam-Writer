import { supportsWebmExport } from './render';
import { createAnimator } from './app/animator';
import { createSoundController } from './app/audio';
import { createCanvasView } from './app/canvasInteraction';
import { bindAppControls, type ActiveView } from './app/controls';
import { createAppState } from './app/state';
import { createAppDom } from './app/template';
import { createCollectionView } from './collection/view';
import { createDecodeView } from './decode/view';
import { createEducationView } from './education/view';
import { createPresentationMode } from './presentation/presenter';
import { createStudioView } from './studio/editor';
import { createTraditionsView } from './traditions/view';
import { createHowItWorksDrawer } from './ui/howItWorks';
import './styles.css';

function registerServiceWorker(): void {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Offline cache is a progressive enhancement; fail silently if blocked.
      });
    });
  }
}

function mountApp(): void {
  const root = document.getElementById('app');
  if (!root) return;

  const state = createAppState(window.location.hash);
  const refs = createAppDom(root, state.share);
  const drawer = createHowItWorksDrawer();
  const sound = createSoundController();
  const canvasView = createCanvasView(refs, state);
  const animator = createAnimator(state, canvasView.renderFrame, (playing) => {
    sound.setPlaying(playing, state.share.speed);
  });

  let notifyFn: (msg: string, ms?: number) => void = () => {};
  let openShareFn: (next: typeof state.share, present: boolean) => void = () => {};
  let setViewFn: (view: ActiveView) => void = () => {};

  const presenter = createPresentationMode(
    sound,
    () => {
      if (state.share.presentMode) {
        state.share = { ...state.share, presentMode: false };
      }
    },
    (msg) => notifyFn(msg),
  );

  const decoder = createDecodeView({
    getActivePattern: () =>
      state.currentPattern
        ? {
            grid: state.currentPattern.grid,
            baseGrid: state.currentPattern.baseGrid,
            symmetryMode: state.currentPattern.symmetryMode,
            oneLine: state.currentPattern.oneLine,
            flips: state.currentPattern.flips,
          }
        : null,
    onNotify: (msg) => notifyFn(msg),
  });
  refs.decodeMount.append(decoder.element);

  const studio = createStudioView({
    onSendToDecoder: (grid, mode) => {
      decoder.inspectGrid(grid, mode);
      setViewFn('decode');
    },
    onNotify: (msg) => notifyFn(msg),
  });
  refs.studioMount.append(studio.element);

  const learnEl = createEducationView({
    onOpenInStudio: (grid) => {
      studio.loadGrid(grid, 'none');
      setViewFn('studio');
    },
    onOpenInDecoder: (grid) => {
      decoder.inspectGrid(grid, 'd2');
      setViewFn('decode');
    },
  });
  refs.learnMount.append(learnEl);

  const traditionsEl = createTraditionsView({
    onOpenPreset: (presetState) => openShareFn(presetState, false),
    onNotify: (msg) => notifyFn(msg),
  });
  refs.traditionsMount.append(traditionsEl);

  const collection = createCollectionView({
    onOpen: (savedState) => openShareFn(savedState, false),
    onPresent: (savedState) => openShareFn(savedState, true),
    onNotify: (msg) => notifyFn(msg),
  });
  refs.collectionMount.append(collection.element);

  const controls = bindAppControls({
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
    canRecordWebm: supportsWebmExport(),
  });
  notifyFn = controls.showToast;
  openShareFn = controls.openFromShare;
  setViewFn = controls.setActiveView;

  canvasView.bindInteractions();
  controls.syncControls();
  controls.regenerate(!state.share.presentMode);
  if (state.share.presentMode && state.currentPattern) {
    presenter.open(state.currentPattern, state.share);
  }
  registerServiceWorker();
}

mountApp();
