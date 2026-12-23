import {
  encodeShareHash,
  resolveV3Settings,
  type KolamPattern,
  type ShareState,
  type SoundPreset,
} from '../core';
import type { SoundController } from '../app/audio';
import { durationMsForPattern, prefersReducedMotion } from '../app/state';
import { drawKolamToCanvas, resolveAspectDimensions } from '../render';

export interface PresentationHandle {
  readonly open: (pattern: KolamPattern, share: ShareState, returnFocus?: HTMLElement | null) => void;
  readonly close: () => void;
  readonly isOpen: () => boolean;
  readonly destroy: () => void;
}

export function createPresentationMode(
  sound: SoundController,
  onExitToEditor: () => void,
  onNotify: (msg: string) => void,
): PresentationHandle {
  const overlay = document.createElement('div');
  overlay.className = 'present-overlay';
  overlay.id = 'presentation-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Presentation mode');
  overlay.hidden = true;

  overlay.innerHTML = `
    <div class="present-backdrop">
      <div class="present-stage">
        <canvas id="present-canvas" class="present-canvas" role="img" aria-label="Full-screen kolam presentation"></canvas>
      </div>
      <div class="present-caption">
        <p id="present-occasion" class="present-occasion" hidden></p>
        <h2 id="present-name" class="present-name"></h2>
        <p id="present-message" class="present-message" hidden></p>
        <p id="present-sender" class="present-sender" hidden></p>
      </div>
      <div class="present-controls" role="toolbar" aria-label="Presentation controls">
        <button type="button" id="present-replay-btn" class="btn btn-secondary btn-sm">Replay</button>
        <button type="button" id="present-share-btn" class="btn btn-secondary btn-sm">Copy presentation link</button>
        <button type="button" id="present-sound-btn" class="btn btn-secondary btn-sm" aria-pressed="false">Sound: Off</button>
        <button type="button" id="present-fullscreen-btn" class="btn btn-secondary btn-sm" hidden>Full screen</button>
        <button type="button" id="present-exit-btn" class="btn btn-primary btn-sm">Exit to editor</button>
      </div>
      <p id="present-toast" class="present-toast" role="status" aria-live="polite"></p>
    </div>
  `;
  document.body.append(overlay);

  const canvas = overlay.querySelector<HTMLCanvasElement>('#present-canvas')!;
  const ctx = canvas.getContext('2d')!;
  const occasionEl = overlay.querySelector<HTMLParagraphElement>('#present-occasion')!;
  const nameEl = overlay.querySelector<HTMLHeadingElement>('#present-name')!;
  const messageEl = overlay.querySelector<HTMLParagraphElement>('#present-message')!;
  const senderEl = overlay.querySelector<HTMLParagraphElement>('#present-sender')!;
  const replayBtn = overlay.querySelector<HTMLButtonElement>('#present-replay-btn')!;
  const shareBtn = overlay.querySelector<HTMLButtonElement>('#present-share-btn')!;
  const soundBtn = overlay.querySelector<HTMLButtonElement>('#present-sound-btn')!;
  const fullBtn = overlay.querySelector<HTMLButtonElement>('#present-fullscreen-btn')!;
  const exitBtn = overlay.querySelector<HTMLButtonElement>('#present-exit-btn')!;
  const toastEl = overlay.querySelector<HTMLParagraphElement>('#present-toast')!;
  let presentToastTimer: number | null = null;

  function showLocalToast(msg: string): void {
    toastEl.textContent = msg;
    if (presentToastTimer !== null) window.clearTimeout(presentToastTimer);
    presentToastTimer = window.setTimeout(() => {
      toastEl.textContent = '';
      presentToastTimer = null;
    }, 2800);
    onNotify(msg);
  }

  if (typeof overlay.requestFullscreen === 'function') {
    fullBtn.hidden = false;
  }

  let activePattern: KolamPattern | null = null;
  let activeShare: ShareState | null = null;
  let lastFocus: HTMLElement | null = null;
  let rafId: number | null = null;
  let runToken = 0;
  let progress = 0;
  let soundOn = false;

  function stopAnim(): void {
    runToken++;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    sound.setPlaying(false);
  }

  function drawFrame(): void {
    if (!activePattern || !activeShare) return;
    const v3 = resolveV3Settings(activeShare);
    const dims = resolveAspectDimensions(activeShare.aspect, v3.customWidth, v3.customHeight);
    const stageRect = canvas.parentElement?.getBoundingClientRect();
    const maxW = Math.max(260, Math.round((stageRect?.width ?? 640) * Math.min(window.devicePixelRatio || 1, 2)));
    const maxH = Math.max(260, Math.round((stageRect?.height ?? 520) * Math.min(window.devicePixelRatio || 1, 2)));
    const scale = Math.min(maxW / dims.logicalWidth, maxH / dims.logicalHeight);
    const w = Math.max(240, Math.round(dims.logicalWidth * scale));
    const h = Math.max(240, Math.round(dims.logicalHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    drawKolamToCanvas(
      ctx,
      activePattern,
      {
        border: activeShare.border,
        theme: activeShare.theme,
        aspect: activeShare.aspect,
        occasion: activeShare.occasion,
        colorLoops: activeShare.colorLoops,
        showDots: activeShare.showDots,
        showMirrors: false,
        showCaption: false,
        material: v3.material,
        surface: v3.surface,
        particleDensity: v3.particleDensity,
        quality: v3.quality,
        animationStyle: v3.animationStyle,
        customWidth: v3.customWidth,
        customHeight: v3.customHeight,
      },
      progress,
      w,
      h,
    );
  }

  function startReveal(): void {
    stopAnim();
    if (!activePattern || !activeShare) return;
    if (prefersReducedMotion()) {
      progress = 1;
      drawFrame();
      return;
    }
    progress = 0;
    const token = runToken;
    const totalMs = durationMsForPattern(activePattern) / Math.max(0.5, activeShare.speed);
    const startTime = performance.now();
    sound.setPlaying(soundOn, activeShare.speed);

    const step = (now: number) => {
      if (token !== runToken) return;
      const elapsed = now - startTime;
      progress = Math.min(1, elapsed / totalMs);
      drawFrame();
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = null;
        sound.setPlaying(false);
      }
    };
    drawFrame();
    rafId = requestAnimationFrame(step);
  }

  function open(pattern: KolamPattern, share: ShareState, returnFocus?: HTMLElement | null): void {
    activePattern = pattern;
    activeShare = share;
    lastFocus = returnFocus ?? (document.activeElement as HTMLElement | null);
    const v3 = resolveV3Settings(share);

    // Sound is always muted by default upon entering presentation mode (no autoplay).
    soundOn = false;
    soundBtn.textContent = 'Sound: Off';
    soundBtn.setAttribute('aria-pressed', 'false');
    sound.setPreset('off');

    nameEl.textContent = pattern.normalizedName;
    if (share.occasion.trim()) {
      occasionEl.textContent = share.occasion.trim();
      occasionEl.hidden = false;
    } else {
      occasionEl.hidden = true;
    }
    if (v3.message.trim()) {
      messageEl.textContent = v3.message.trim();
      messageEl.hidden = false;
    } else {
      messageEl.hidden = true;
    }
    if (v3.sender.trim()) {
      senderEl.textContent = `— ${v3.sender.trim()}`;
      senderEl.hidden = false;
    } else {
      senderEl.hidden = true;
    }

    overlay.hidden = false;
    document.body.classList.add('drawer-open');
    startReveal();
    exitBtn.focus();
  }

  function close(): void {
    if (overlay.hidden) return;
    stopAnim();
    if (document.fullscreenElement === overlay) {
      document.exitFullscreen().catch(() => {});
    }
    soundOn = false;
    sound.setPreset('off');
    overlay.hidden = true;
    document.body.classList.remove('drawer-open');
    if (lastFocus) {
      lastFocus.focus();
      lastFocus = null;
    }
    onExitToEditor();
  }

  replayBtn.addEventListener('click', () => startReveal());

  shareBtn.addEventListener('click', async () => {
    if (!activeShare) return;
    const hash = encodeShareHash({ ...activeShare, presentMode: true });
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#${hash}`;
    try {
      await navigator.clipboard.writeText(url);
      showLocalToast('Presentation link copied!');
    } catch {
      window.history.replaceState(null, '', `#${hash}`);
      showLocalToast('Copy failed — presentation link placed in address bar.');
    }
  });

  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    if (!activeShare) return;
    const v3 = resolveV3Settings(activeShare);
    const chosen: SoundPreset = v3.soundPreset !== 'off' ? v3.soundPreset : 'ambience';
    if (soundOn) {
      sound.setPreset(chosen);
      sound.setPlaying(progress < 1 || chosen === 'ambience', activeShare.speed);
      soundBtn.textContent = `Sound: ${chosen}`;
    } else {
      sound.setPreset('off');
      soundBtn.textContent = 'Sound: Off';
    }
  });

  fullBtn.addEventListener('click', () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      overlay.requestFullscreen().catch(() => {
        showLocalToast('Full-screen mode is not available in this browser view.');
      });
    }
  });

  exitBtn.addEventListener('click', close);

  overlay.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      startReveal();
    }
  });

  const onResize = (): void => {
    if (!overlay.hidden) drawFrame();
  };
  window.addEventListener('resize', onResize);

  function destroy(): void {
    stopAnim();
    window.removeEventListener('resize', onResize);
    overlay.remove();
  }

  return {
    open,
    close,
    isOpen: () => !overlay.hidden,
    destroy,
  };
}
