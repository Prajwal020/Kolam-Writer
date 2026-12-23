import type { SoundPreset } from '../core';

export interface SoundController {
  readonly setPreset: (preset: SoundPreset) => void;
  readonly setVolume: (volume: number) => void;
  readonly setPlaying: (active: boolean, speed?: number) => void;
  readonly isSupported: () => boolean;
  readonly destroy: () => void;
}

/**
 * Pure Web Audio API procedural sound synthesizer — zero external audio files.
 * Always muted by default (`preset = 'off'`); AudioContext is lazily created only
 * when the user explicitly selects a sound preset (honoring browser autoplay policies).
 */
export function createSoundController(): SoundController {
  let ctx: AudioContext | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let activeNodes: { stop: () => void } | null = null;
  let preset: SoundPreset = 'off';
  let volume = 0.35;
  let playing = false;
  let speed = 1;

  function isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      (typeof window.AudioContext === 'function' ||
        typeof (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext === 'function')
    );
  }

  function ensureContext(): AudioContext | null {
    if (!isSupported()) return null;
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      try {
        ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        // Autoplay restriction — wait for next user gesture cleanly.
      });
    }
    if (!noiseBuffer && ctx) {
      const sampleRate = ctx.sampleRate;
      const len = sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, sampleRate);
      const data = buffer.getChannelData(0);
      // Deterministic PRNG white noise softened with gentle pink-ish smoothing
      let seed = 0x1234abcd;
      let prev = 0;
      for (let i = 0; i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const white = (seed / 0xffffffff) * 2 - 1;
        prev = prev * 0.62 + white * 0.38;
        data[i] = prev;
      }
      noiseBuffer = buffer;
    }
    return ctx;
  }

  function stopNodes(): void {
    if (activeNodes) {
      try {
        activeNodes.stop();
      } catch {
        // Ignore already-stopped nodes.
      }
      activeNodes = null;
    }
  }

  function startSound(): void {
    stopNodes();
    if (preset === 'off' || volume <= 0.001) return;
    // Drawing foley plays only while drawing; ambience plays gently while active or requested.
    if (!playing && preset !== 'ambience') return;

    const ac = ensureContext();
    if (!ac) return;

    const masterGain = ac.createGain();
    const targetLevel =
      preset === 'ambience'
        ? volume * 0.14
        : preset === 'chalk'
          ? volume * 0.16
          : volume * 0.22;
    masterGain.gain.setValueAtTime(0.0001, ac.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, targetLevel), ac.currentTime + 0.18);
    masterGain.connect(ac.destination);

    if (preset === 'ambience') {
      const oscA = ac.createOscillator();
      const oscB = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.value = 174.61; // F3 calm tanpura-like drone
      oscB.frequency.value = 261.63; // C4 fifth
      const gB = ac.createGain();
      gB.gain.value = 0.28;
      oscA.connect(filter);
      oscB.connect(gB);
      gB.connect(filter);
      filter.connect(masterGain);
      oscA.start();
      oscB.start();
      activeNodes = {
        stop: () => {
          masterGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.08);
          setTimeout(() => {
            try {
              oscA.stop();
              oscB.stop();
              masterGain.disconnect();
            } catch {
              // Ignore teardown races
            }
          }, 260);
        },
      };
      return;
    }

    if (!noiseBuffer) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    src.playbackRate.value = Math.max(0.65, Math.min(1.6, 0.85 + speed * 0.2));

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    if (preset === 'chalk') {
      filter.frequency.value = 2400;
      filter.Q.value = 1.9;
    } else if (preset === 'paper') {
      filter.frequency.value = 980;
      filter.Q.value = 1.4;
    } else {
      // 'powder': soft sifting rice flour / sand whisper
      filter.frequency.value = 1480;
      filter.Q.value = 0.9;
    }

    src.connect(filter);
    filter.connect(masterGain);
    src.start();
    activeNodes = {
      stop: () => {
        masterGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.06);
        setTimeout(() => {
          try {
            src.stop();
            masterGain.disconnect();
          } catch {
            // Ignore teardown races
          }
        }, 200);
      },
    };
  }

  function setPreset(next: SoundPreset): void {
    preset = next;
    if (preset === 'off') {
      stopNodes();
    } else {
      startSound();
    }
  }

  function setVolume(next: number): void {
    volume = Math.max(0, Math.min(1, next));
    if (activeNodes && preset !== 'off') {
      startSound();
    }
  }

  function setPlaying(active: boolean, nextSpeed = 1): void {
    playing = active;
    speed = nextSpeed;
    if (preset === 'off') return;
    if (preset === 'ambience') {
      if (!activeNodes) startSound();
      return;
    }
    if (active) startSound();
    else stopNodes();
  }

  function handleVisibility(): void {
    if (typeof document !== 'undefined' && document.hidden) {
      stopNodes();
    } else if (preset === 'ambience' || (playing && preset !== 'off')) {
      startSound();
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }

  function destroy(): void {
    stopNodes();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
    if (ctx) {
      ctx.close().catch(() => {
        // Ignore close errors
      });
      ctx = null;
    }
  }

  return { setPreset, setVolume, setPlaying, isSupported, destroy };
}
