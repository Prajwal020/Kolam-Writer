import { generateKolam, type KolamPattern } from '../core';
import { createMirrorSandbox } from './sandbox';

export interface HowItWorksHandle {
  readonly open: (pattern: KolamPattern | null, opener?: HTMLElement | null) => void;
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
  disclaimer.textContent =
    'Patterns are kolam-inspired algorithmic mirror curves — inspired by South Indian dot-and-loop aesthetics without claiming to follow every traditional rule.';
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
  sandboxTitle.textContent = 'Try it yourself: mini mirror sandbox';
  const sandbox = createMirrorSandbox();

  body.append(dynamicSection, sandboxTitle, sandbox.element);
  dialog.append(topBar, body);
  backdrop.append(dialog);
  document.body.append(backdrop);

  function renderBreakdown(pattern: KolamPattern | null): void {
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
      'English letters A–Z map to 5 bits each (0–25; space = 26). Kannada text is NFC normalised and encoded as 7 bits per code point offset from U+0C80 (space = 127). The header stores mode and length so distinct inputs never collide.';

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

    // Step 2: Concentric D2 orbit placement
    const step2 = document.createElement('article');
    step2.className = 'how-step';
    const s2h = document.createElement('h3');
    s2h.textContent = `2. Place mirrors on a ${active.rows}×${active.cols} dot grid`;
    const s2p = document.createElement('p');
    if (active.symmetric) {
      s2p.textContent =
        `Symmetric mode picks the smallest square grid with enough four-fold (D₂) mirrored orbits (${active.capacity} orbits available). Payload bits fill from the outer ring inward so similar names diverge right from their outer silhouette; header bits sit at the innermost ${active.headerOrbitCount} orbits. A 1 places a mirror, and a 0 lets the line cross.`;
    } else {
      s2p.textContent =
        `Direct mode maps each bit to a single mirror site (${active.capacity} sites available), ordered concentrically from outside inward with header bits tucked at the center.`;
    }
    step2.append(s2h, s2p);

    // Step 3: Diagonal ray tracing
    const step3 = document.createElement('article');
    step3.className = 'how-step';
    const s3h = document.createElement('h3');
    s3h.textContent = '3. Trace diagonal loops';
    const s3p = document.createElement('p');
    s3p.textContent =
      `A single continuous rule drives every curve: travel diagonally at 45°, bounce off the outer border and every mirror (1), and pass straight through crossings (0). All ${active.trace.totalSegments} diagonal segments partition cleanly into closed loops. With no internal mirrors, an m×n grid always forms exactly gcd(m, n) loops. Here, the base grid formed ${active.baseLoopCount} ${active.baseLoopCount === 1 ? 'loop' : 'loops'}.`;
    step3.append(s3h, s3p);

    // Step 4: One-line unification
    const step4 = document.createElement('article');
    step4.className = 'how-step';
    const s4h = document.createElement('h3');
    s4h.textContent = '4. Stitch loops into one line (optional)';
    const s4p = document.createElement('p');
    if (active.oneLine) {
      const steps = new Set(active.flips.map((f) => f.stepIndex)).size;
      const fourFoldSteps = new Set(
        active.flips.filter((f) => f.stepSymmetry === 'four-fold').map((f) => f.stepIndex),
      ).size;
      s4p.textContent =
        active.flips.length === 0
          ? 'This pattern was already a single continuous loop — zero flips needed!'
          : `One-line mode flipped ${active.flips.length} bridge ${active.flips.length === 1 ? 'position' : 'positions'} across ${steps} ${steps === 1 ? 'step' : 'steps'} (${fourFoldSteps} four-fold symmetric) to merge ${active.baseLoopCount} loops into 1. Turn on "Show mirrors & flips" to see them highlighted in cyan/teal.`;
    } else {
      s4p.textContent =
        'Toggle "One-line mode" to flip positions where two different loops meet (preferring symmetric mirrored groups first, then center-axis sites) until one continuous closed loop remains.';
    }
    step4.append(s4h, s4p);

    dynamicSection.append(step1, step2, step3, step4);
  }

  function open(pattern: KolamPattern | null, opener?: HTMLElement | null): void {
    openerEl = opener ?? null;
    openState = true;
    renderBreakdown(pattern);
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
