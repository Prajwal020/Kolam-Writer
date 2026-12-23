import { generateKolam, type KolamPattern, type UiLang } from '../core';
import { getUiStrings } from './i18n';
import { createMirrorSandbox } from './sandbox';

export interface HowItWorksHandle {
  readonly open: (pattern: KolamPattern | null, lang: UiLang, opener?: HTMLElement | null) => void;
  readonly close: () => void;
  readonly isOpen: () => boolean;
}

function escapeTextNode(text: string): Text {
  return document.createTextNode(text);
}

/**
 * Accessible "How it works" drawer showing a live step-by-step encoding breakdown
 * for the active name (or "ADA" fallback) plus an interactive mirror-curve sandbox.
 */
export function createHowItWorksDrawer(): HowItWorksHandle {
  let openerEl: HTMLElement | null = null;
  let openState = false;

  const backdrop = document.createElement('div');
  backdrop.className = 'drawer-backdrop';
  backdrop.hidden = true;

  const dialog = document.createElement('div');
  dialog.className = 'drawer-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'how-title');
  dialog.tabIndex = -1;

  const topBar = document.createElement('div');
  topBar.className = 'drawer-topbar';

  const headingWrap = document.createElement('div');
  const title = document.createElement('h2');
  title.id = 'how-title';
  title.textContent = 'How Kolam Writer Works';
  const disclaimer = document.createElement('p');
  disclaimer.className = 'drawer-disclaimer';
  headingWrap.append(title, disclaimer);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-secondary btn-icon';
  closeBtn.setAttribute('aria-label', 'Close How it works');
  closeBtn.innerHTML = '<span aria-hidden="true">&times;</span>';

  topBar.append(headingWrap, closeBtn);

  const body = document.createElement('div');
  body.className = 'drawer-body';

  const dynamicSection = document.createElement('div');
  dynamicSection.className = 'how-steps';

  const sandboxTitle = document.createElement('h3');
  sandboxTitle.className = 'sandbox-heading';
  const sandbox = createMirrorSandbox();

  body.append(dynamicSection, sandboxTitle, sandbox.element);
  dialog.append(topBar, body);
  backdrop.append(dialog);
  document.body.append(backdrop);

  function renderBreakdown(pattern: KolamPattern | null, lang: UiLang): void {
    const t = getUiStrings(lang);
    title.textContent = t.howTitle;
    disclaimer.textContent = t.howDisclaimer;
    sandboxTitle.textContent = t.sandboxHeading;

    const fallback = generateKolam('ADA');
    const active = pattern ?? (fallback.ok ? fallback.pattern : null);
    if (!active) return;

    dynamicSection.innerHTML = '';

    // Step 1: Encoding
    const step1 = document.createElement('article');
    step1.className = 'how-step';
    const s1h = document.createElement('h3');
    s1h.textContent = pattern
      ? `1. Encode "${active.normalizedName}" into bits`
      : '1. Encode a name into bits (example: "ADA")';
    const s1p = document.createElement('p');
    s1p.textContent =
      'English A–Z uses 5 bits per letter (space = 26). Kannada (U+0C80), Devanagari (U+0900), Tamil (U+0B80), and Telugu (U+0C00) are NFC normalised and encoded as 7 bits per code point offset from their block start (space = 127). Prefix-free headers anchor at the innermost orbits so distinct inputs never collide.';

    const bitStrip = document.createElement('div');
    bitStrip.className = 'bit-strip';
    const fields = active.encodedPair ? active.encodedPair.fields : active.encoded.fields;
    for (const field of fields) {
      const chip = document.createElement('div');
      const isHeader =
        field.label === 'Script' ||
        field.label === 'Length' ||
        field.label === 'Mode' ||
        field.label === 'Name 1' ||
        field.label === 'Name 2';
      chip.className = isHeader ? 'bit-chip is-header' : 'bit-chip';

      const lbl = document.createElement('span');
      lbl.className = 'bit-chip-label';
      lbl.append(escapeTextNode(field.label));

      const val = document.createElement('code');
      val.className = 'bit-chip-bits';
      val.textContent = field.bits.join('');

      chip.title = field.description;
      chip.append(lbl, val);
      bitStrip.append(chip);
    }

    const totalLine = document.createElement('p');
    totalLine.className = 'how-meta';
    totalLine.textContent = `${active.payloadBits.length} payload bits + ${active.headerBits.length} header bits = ${active.bits.length} total bits.`;
    step1.append(s1h, s1p, bitStrip, totalLine);

    // Step 2: Concentric orbit placement
    const step2 = document.createElement('article');
    step2.className = 'how-step';
    const s2h = document.createElement('h3');
    s2h.textContent = `2. Place mirrors on a ${active.rows}×${active.cols} dot grid (${active.symmetryMode.toUpperCase()})`;
    const s2p = document.createElement('p');
    if (active.symmetryMode === 'd4') {
      s2p.textContent =
        `8-fold mandala (D₄) mode groups mirror sites into 8-way rotated & reflected orbits (${active.capacity} orbits). Payload bits fill outward-to-inward; header bits anchor at the innermost ${active.headerOrbitCount} orbits.`;
    } else if (active.symmetryMode === 'c4') {
      s2p.textContent =
        `Rotational (C₄) mode maps each bit to a 90° pinwheel of 4 mirrored positions (${active.capacity} orbits), giving four-fold rotational symmetry.`;
    } else if (active.symmetryMode === 'd2') {
      s2p.textContent =
        `Four-fold reflection (D₂) mode picks the smallest square grid with enough mirrored orbits (${active.capacity} available). Payload bits fill from the outer ring inward so similar names diverge right from their silhouette; header bits anchor at the innermost ${active.headerOrbitCount} orbits.`;
    } else {
      s2p.textContent =
        `Direct mode maps each bit to a single mirror site (${active.capacity} available), ordered concentrically from outside inward with header bits anchored at the center.`;
    }
    step2.append(s2h, s2p);

    // Step 3: Diagonal ray tracing
    const step3 = document.createElement('article');
    step3.className = 'how-step';
    const s3h = document.createElement('h3');
    s3h.textContent = '3. Trace diagonal loops';
    const s3p = document.createElement('p');
    s3p.textContent =
      `Every curve travels diagonally at 45°, bouncing off the outer border and mirrors (1) while crossing straight through open gaps (0). All ${active.trace.totalSegments} segments partition into closed loops. With no internal mirrors, an m×n grid always yields exactly gcd(m, n) loops. Here, the base grid formed ${active.baseLoopCount} ${active.baseLoopCount === 1 ? 'loop' : 'loops'}.`;
    step3.append(s3h, s3p);

    // Step 4: One-line unification
    const step4 = document.createElement('article');
    step4.className = 'how-step';
    const s4h = document.createElement('h3');
    s4h.textContent = '4. Stitch loops into one line (optional)';
    const s4p = document.createElement('p');
    const collisionCaveat =
      ' Limitation: because bridge flips can merge nearby base grids onto the same 1-loop pattern, one-line mode can give two different names the same final pattern (352 of 702 one- and two-letter English names collide; e.g., BQ & BR). Default multi-loop mode avoids collisions.';
    if (active.oneLine) {
      const steps = new Set(active.flips.map((f) => f.stepIndex)).size;
      const fourFoldSteps = new Set(
        active.flips.filter((f) => f.stepSymmetry === 'four-fold').map((f) => f.stepIndex),
      ).size;
      s4p.textContent =
        (active.flips.length === 0
          ? 'This pattern was already a single continuous loop — zero flips needed!'
          : `One-line mode flipped ${active.flips.length} bridge ${active.flips.length === 1 ? 'position' : 'positions'} across ${steps} ${steps === 1 ? 'step' : 'steps'} (${fourFoldSteps} four-fold symmetric) to merge ${active.baseLoopCount} loops into 1. Use "Watch loops merge" below the canvas to step through each flip live!`) +
        collisionCaveat;
    } else {
      s4p.textContent =
        'Toggle "One-line mode" to flip positions where two different loops meet (preferring symmetric mirrored groups first, then center-axis sites) until one continuous closed loop remains.' +
        collisionCaveat;
    }
    step4.append(s4h, s4p);

    dynamicSection.append(step1, step2, step3, step4);
  }

  function open(pattern: KolamPattern | null, lang: UiLang, opener?: HTMLElement | null): void {
    openerEl = opener ?? null;
    openState = true;
    renderBreakdown(pattern, lang);
    backdrop.hidden = false;
    document.body.classList.add('drawer-open');
    closeBtn.focus();
  }

  function close(): void {
    if (!openState) return;
    openState = false;
    backdrop.hidden = true;
    document.body.classList.remove('drawer-open');
    openerEl?.focus();
    openerEl = null;
  }

  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  return {
    open,
    close,
    isOpen: () => openState,
  };
}
