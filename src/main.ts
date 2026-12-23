import { supportsWebmExport } from './render';
import { createAnimator } from './app/animator';
import { createCanvasView } from './app/canvasInteraction';
import { bindAppControls } from './app/controls';
import { createAppState } from './app/state';
import { createAppDom } from './app/template';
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
  const canvasView = createCanvasView(refs, state);
  const animator = createAnimator(state, canvasView.renderFrame);
  const controls = bindAppControls({
    state,
    refs,
    canvasView,
    animator,
    drawer,
    canRecordWebm: supportsWebmExport(),
  });

  canvasView.bindInteractions();
  controls.syncControls();
  controls.regenerate(true);
  registerServiceWorker();
}

mountApp();
