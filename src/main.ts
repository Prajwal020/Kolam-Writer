import { supportsWebmExport } from './render';
import { createAnimator } from './app/animator';
import { createSoundController } from './app/audio';
import { createCanvasView } from './app/canvasInteraction';
import { bindAppControls } from './app/controls';
import { createAppState } from './app/state';
import { createAppDom } from './app/template';
import { createCollectionView } from './collection/view';
import { createPresentationMode } from './presentation/presenter';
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

  const presenter = createPresentationMode(
    sound,
    () => {
      if (state.share.presentMode) {
        state.share = { ...state.share, presentMode: false };
      }
    },
    (msg) => notifyFn(msg),
  );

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
    collection,
    canRecordWebm: supportsWebmExport(),
  });
  notifyFn = controls.showToast;
  openShareFn = controls.openFromShare;

  canvasView.bindInteractions();
  controls.syncControls();
  controls.regenerate(!state.share.presentMode);
  if (state.share.presentMode && state.currentPattern) {
    presenter.open(state.currentPattern, state.share);
  }
  registerServiceWorker();
}

mountApp();
