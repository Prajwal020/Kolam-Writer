import {
  buildPatternGeometry,
  cloneGrid,
  createEmptyGrid,
  encodeName,
  evaluateChallenge,
  gcd,
  generateKolam,
  getMirror,
  MATH_CHALLENGES,
  setMirror,
  traceMirrorLoops,
  type Bit,
  type MirrorGrid,
} from '../core';
import { loopSegmentsToSvgPath } from '../render';

const CHALLENGES_KEY = 'kolam-writer-challenges-v1';

function loadSolvedIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(CHALLENGES_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveSolvedIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(CHALLENGES_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Private browsing or blocked storage — fail quietly.
  }
}

function renderMiniGridSvg(svg: SVGSVGElement, grid: MirrorGrid, useBezier = true, showHandles = false): void {
  const trace = traceMirrorLoops(grid);
  const geom = buildPatternGeometry(grid, trace);
  const ns = 'http://www.w3.org/2000/svg';
  const el = <K extends keyof SVGElementTagNameMap>(
    tag: K,
    attrs: Record<string, string | number>,
  ): SVGElementTagNameMap[K] => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  svg.setAttribute('viewBox', `-0.8 -0.8 ${geom.width + 1.6} ${geom.height + 1.6}`);
  svg.innerHTML = '';
  svg.append(el('rect', { x: 0, y: 0, width: geom.width, height: geom.height, rx: 0.3, fill: '#6c2019' }));
  for (const d of geom.dots) svg.append(el('circle', { cx: d.x, cy: d.y, r: 0.16, fill: '#f4c97a' }));
  const palette = ['#fff4df', '#ffd166', '#8be8cb', '#ffb3a7', '#a8d5ff'];
  for (const loop of geom.loops) {
    const col = palette[loop.id % palette.length]!;
    if (useBezier) {
      svg.append(el('path', { d: loopSegmentsToSvgPath(loop.segments, 1, 0, 0, true), fill: 'none', stroke: col, 'stroke-width': 0.15, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      if (showHandles) {
        for (const seg of loop.segments.slice(0, 6)) {
          svg.append(el('line', { x1: seg.p0.x, y1: seg.p0.y, x2: seg.c1.x, y2: seg.c1.y, stroke: 'rgba(126,240,214,0.65)', 'stroke-width': 0.04 }));
          svg.append(el('circle', { cx: seg.c1.x, cy: seg.c1.y, r: 0.08, fill: '#7ef0d6' }));
        }
      }
    } else {
      const pts = loop.segments.map((s) => `${s.p0.x.toFixed(2)},${s.p0.y.toFixed(2)}`).join(' ');
      svg.append(el('polygon', { points: pts, fill: 'none', stroke: col, 'stroke-width': 0.12 }));
    }
  }
}

export interface EducationCallbacks {
  readonly onOpenInStudio: (grid: MirrorGrid) => void;
  readonly onOpenInDecoder: (grid: MirrorGrid) => void;
}

export function createEducationView(callbacks: EducationCallbacks): HTMLElement {
  const section = document.createElement('section');
  section.className = 'learn-view';
  section.id = 'learn-panel';
  section.setAttribute('aria-label', 'Educational mathematics laboratory and challenges');
  section.hidden = true;

  section.innerHTML = `
    <div class="collection-header">
      <div>
        <h2 class="collection-title">Mathematical Laboratory</h2>
        <p class="collection-notice">
          Nine hands-on experiments connecting kolam-inspired mirror curves to binary encoding, group symmetry, graph cycles, Union-Find, number theory, and cubic Bézier geometry — all driven directly by the live engine.
        </p>
      </div>
    </div>

    <div class="learn-grid">
      <article class="learn-card">
        <h3>1. Binary Encoding</h3>
        <p>English letters map A–Z → 0–25 (5 bits); Indic code points subtract their Unicode block base (7 bits).</p>
        <label for="edu-bin-input" class="sr-only">Type a word to see binary encoding</label>
        <input id="edu-bin-input" class="text-input text-input-sm" type="text" value="ADA" />
        <div id="edu-bin-out" class="edu-readout"></div>
      </article>

      <article class="learn-card">
        <h3>2. Prefix-Free Codes</h3>
        <p>Variable tags never collide because no tag prefixes another, anchored in reverse from the center slot inward.</p>
        <div class="edu-code-table">
          <div><code>00</code> Single English (7-bit header)</div>
          <div><code>01</code> Single Kannada (7-bit header)</div>
          <div><code>10</code> Compact EN/KN pair (14-bit)</div>
          <div><code>1100</code> Devanagari · <code>1101</code> Tamil · <code>1110</code> Telugu</div>
          <div><code>1111</code> Extended 5-script pair (20-bit)</div>
        </div>
      </article>

      <article class="learn-card">
        <h3>3. Number Theory: gcd(m, n)</h3>
        <p>With zero internal mirrors on an m×n dot grid, diagonal bounces always form exactly <strong>gcd(m, n)</strong> closed loops.</p>
        <div class="custom-dim-row">
          <label class="field-label" style="font-size:0.78rem;">m: <span id="edu-m-val">4</span>
            <input id="edu-m-slider" type="range" min="1" max="10" value="4" class="scrub-slider" />
          </label>
          <label class="field-label" style="font-size:0.78rem;">n: <span id="edu-n-val">6</span>
            <input id="edu-n-slider" type="range" min="1" max="10" value="6" class="scrub-slider" />
          </label>
        </div>
        <svg id="edu-gcd-svg" class="edu-mini-svg"></svg>
        <p id="edu-gcd-out" class="edu-readout"></p>
      </article>

      <article class="learn-card">
        <h3>4. Mirror Curves &amp; Reflections</h3>
        <p>Every diagonal ray bounces off outer walls and internal mirrors (1), while crossing straight through 0s.</p>
        <svg id="edu-mirror-svg" class="edu-mini-svg"></svg>
        <div class="chip-row">
          <button type="button" id="edu-mirror-toggle" class="btn btn-secondary btn-sm">Toggle center mirror</button>
        </div>
        <p id="edu-mirror-out" class="edu-readout"></p>
      </article>

      <article class="learn-card">
        <h3>5. Symmetry &amp; Group Theory</h3>
        <p>One bit fills a whole orbit under D₂ (4-fold reflection), C₄ (90° spin), or D₄ (8-fold dihedral mandala).</p>
        <svg id="edu-sym-svg" class="edu-mini-svg"></svg>
        <div class="chip-row">
          <button type="button" class="chip-btn is-active" data-esym="d2">D₂ (4×)</button>
          <button type="button" class="chip-btn" data-esym="c4">C₄ (4×)</button>
          <button type="button" class="chip-btn" data-esym="d4">D₄ (8×)</button>
        </div>
      </article>

      <article class="learn-card">
        <h3>6. Graph Theory &amp; 7. Union-Find</h3>
        <p>Each closed loop is a cycle (connected component). Flipping a bridge between two different loops runs Union-Find to merge them.</p>
        <p id="edu-uf-out" class="edu-readout"></p>
        <div class="chip-row">
          <button type="button" id="edu-uf-step" class="btn btn-secondary btn-sm">Merge 1 bridge step</button>
          <button type="button" id="edu-uf-reset" class="btn btn-secondary btn-sm">Reset (4 loops)</button>
        </div>
        <svg id="edu-uf-svg" class="edu-mini-svg"></svg>
      </article>

      <article class="learn-card">
        <h3>8. Cubic Bézier Smoothing</h3>
        <p>Straight diagonal segments between edge midpoints become C¹-continuous rounded arcs using tangent-aligned control handles.</p>
        <svg id="edu-bez-svg" class="edu-mini-svg"></svg>
        <div class="chip-row">
          <button type="button" id="edu-bez-toggle" class="btn btn-secondary btn-sm" aria-pressed="true">Show control handles</button>
          <button type="button" id="edu-bez-mode" class="btn btn-secondary btn-sm" aria-pressed="true">Bezier vs polyline</button>
        </div>
      </article>

      <article class="learn-card">
        <h3>9. Determinism</h3>
        <p>No randomness enters base-grid generation: identical normalized input and version always yield the exact same bit vector and geometry.</p>
        <label for="edu-det-input" class="sr-only">Test determinism input</label>
        <input id="edu-det-input" class="text-input text-input-sm" type="text" value="KAVYA" />
        <button type="button" id="edu-det-btn" class="btn btn-secondary btn-sm">Run twice &amp; compare</button>
        <p id="edu-det-out" class="edu-readout"></p>
      </article>
    </div>

    <div class="collection-header" style="margin-top:8px;">
      <div>
        <h2 class="collection-title">Mathematical Challenges</h2>
        <p class="collection-notice">
          Optional self-paced puzzles verified by the live engine. Each badge states honestly whether a solution is <strong>proven optimal</strong> or accepts <strong>any valid</strong> construction. Progress stays locally in this browser.
        </p>
      </div>
    </div>
    <div id="edu-challenges-grid" class="learn-grid"></div>
  `;

  // 1. Binary encoding live experiment
  const binInput = section.querySelector<HTMLInputElement>('#edu-bin-input')!;
  const binOut = section.querySelector<HTMLDivElement>('#edu-bin-out')!;
  const updateBin = (): void => {
    const res = encodeName(binInput.value);
    binOut.textContent = res.ok
      ? `${res.encoded.script} · header=${res.encoded.headerBits.join('')} · payload=${res.encoded.payloadBits.join('')} (${res.encoded.bits.length} bits)`
      : res.error;
  };
  binInput.addEventListener('input', updateBin);
  updateBin();

  // 3. gcd(m, n)
  const mSlider = section.querySelector<HTMLInputElement>('#edu-m-slider')!;
  const nSlider = section.querySelector<HTMLInputElement>('#edu-n-slider')!;
  const mVal = section.querySelector<HTMLSpanElement>('#edu-m-val')!;
  const nVal = section.querySelector<HTMLSpanElement>('#edu-n-val')!;
  const gcdSvg = section.querySelector<SVGSVGElement>('#edu-gcd-svg')!;
  const gcdOut = section.querySelector<HTMLParagraphElement>('#edu-gcd-out')!;
  const updateGcd = (): void => {
    const m = Number(mSlider.value);
    const n = Number(nSlider.value);
    mVal.textContent = String(m);
    nVal.textContent = String(n);
    const g = createEmptyGrid(m, n);
    const tr = traceMirrorLoops(g);
    renderMiniGridSvg(gcdSvg, g, true, false);
    gcdOut.textContent = `gcd(${m}, ${n}) = ${gcd(m, n)} · traced loops = ${tr.loopCount}`;
  };
  mSlider.addEventListener('input', updateGcd);
  nSlider.addEventListener('input', updateGcd);
  updateGcd();

  // 4. Mirror bounce
  const mirrorGrid = createEmptyGrid(3, 3);
  const mirrorSvg = section.querySelector<SVGSVGElement>('#edu-mirror-svg')!;
  const mirrorOut = section.querySelector<HTMLParagraphElement>('#edu-mirror-out')!;
  const updateMirror = (): void => {
    const tr = traceMirrorLoops(mirrorGrid);
    renderMiniGridSvg(mirrorSvg, mirrorGrid, true, false);
    mirrorOut.textContent = `Center mirror = ${getMirror(mirrorGrid, { orientation: 'vertical', row: 1, col: 0 })} · loops = ${tr.loopCount}`;
  };
  section.querySelector('#edu-mirror-toggle')!.addEventListener('click', () => {
    const pos = { orientation: 'vertical' as const, row: 1, col: 0 };
    setMirror(mirrorGrid, pos, (getMirror(mirrorGrid, pos) === 1 ? 0 : 1) as Bit);
    updateMirror();
  });
  updateMirror();

  // 5. Symmetry demo
  const symSvg = section.querySelector<SVGSVGElement>('#edu-sym-svg')!;
  const drawSymDemo = (mode: 'd2' | 'c4' | 'd4'): void => {
    const g = createEmptyGrid(4, 4);
    if (mode === 'd2') {
      setMirror(g, { orientation: 'vertical', row: 0, col: 0 }, 1);
      setMirror(g, { orientation: 'vertical', row: 0, col: 2 }, 1);
      setMirror(g, { orientation: 'vertical', row: 3, col: 0 }, 1);
      setMirror(g, { orientation: 'vertical', row: 3, col: 2 }, 1);
    } else if (mode === 'c4') {
      setMirror(g, { orientation: 'vertical', row: 0, col: 0 }, 1);
      setMirror(g, { orientation: 'horizontal', row: 0, col: 3 }, 1);
      setMirror(g, { orientation: 'vertical', row: 3, col: 2 }, 1);
      setMirror(g, { orientation: 'horizontal', row: 2, col: 0 }, 1);
    } else {
      setMirror(g, { orientation: 'vertical', row: 0, col: 0 }, 1);
      setMirror(g, { orientation: 'vertical', row: 0, col: 2 }, 1);
      setMirror(g, { orientation: 'vertical', row: 3, col: 0 }, 1);
      setMirror(g, { orientation: 'vertical', row: 3, col: 2 }, 1);
      setMirror(g, { orientation: 'horizontal', row: 0, col: 0 }, 1);
      setMirror(g, { orientation: 'horizontal', row: 0, col: 3 }, 1);
      setMirror(g, { orientation: 'horizontal', row: 2, col: 0 }, 1);
      setMirror(g, { orientation: 'horizontal', row: 2, col: 3 }, 1);
    }
    renderMiniGridSvg(symSvg, g, true, false);
  };
  drawSymDemo('d2');
  section.querySelectorAll<HTMLButtonElement>('[data-esym]').forEach((btn) => {
    btn.addEventListener('click', () => {
      section.querySelectorAll('[data-esym]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      drawSymDemo(btn.dataset.esym as 'd2' | 'c4' | 'd4');
    });
  });

  // 6 & 7. Union-Find bridge stepper
  let ufGrid = createEmptyGrid(4, 4);
  const ufSvg = section.querySelector<SVGSVGElement>('#edu-uf-svg')!;
  const ufOut = section.querySelector<HTMLParagraphElement>('#edu-uf-out')!;
  const updateUf = (): void => {
    const tr = traceMirrorLoops(ufGrid);
    renderMiniGridSvg(ufSvg, ufGrid, true, false);
    ufOut.textContent = `Connected components (loops): ${tr.loopCount}`;
  };
  section.querySelector('#edu-uf-step')!.addEventListener('click', () => {
    const tr = traceMirrorLoops(ufGrid);
    if (tr.loopCount <= 1) return;
    for (let r = 0; r < ufGrid.rows; r++) {
      for (let c = 0; c < ufGrid.cols - 1; c++) {
        const pair = tr.siteLoops.vertical[r]![c]!;
        if (pair[0] !== pair[1]) {
          const p = { orientation: 'vertical' as const, row: r, col: c };
          setMirror(ufGrid, p, (getMirror(ufGrid, p) === 1 ? 0 : 1) as Bit);
          updateUf();
          return;
        }
      }
    }
  });
  section.querySelector('#edu-uf-reset')!.addEventListener('click', () => {
    ufGrid = createEmptyGrid(4, 4);
    updateUf();
  });
  updateUf();

  // 8. Bézier toggle
  let bezMode = true;
  let bezHandles = true;
  const bezSvg = section.querySelector<SVGSVGElement>('#edu-bez-svg')!;
  const bezGrid = createEmptyGrid(3, 3);
  setMirror(bezGrid, { orientation: 'vertical', row: 1, col: 0 }, 1);
  const drawBez = (): void => renderMiniGridSvg(bezSvg, bezGrid, bezMode, bezHandles);
  section.querySelector('#edu-bez-toggle')!.addEventListener('click', (e) => {
    bezHandles = !bezHandles;
    (e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed', String(bezHandles));
    drawBez();
  });
  section.querySelector('#edu-bez-mode')!.addEventListener('click', (e) => {
    bezMode = !bezMode;
    (e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed', String(bezMode));
    drawBez();
  });
  drawBez();

  // 9. Determinism checker
  const detInput = section.querySelector<HTMLInputElement>('#edu-det-input')!;
  const detOut = section.querySelector<HTMLParagraphElement>('#edu-det-out')!;
  section.querySelector('#edu-det-btn')!.addEventListener('click', () => {
    const a = generateKolam(detInput.value, { symmetryMode: 'd2' });
    const b = generateKolam(detInput.value, { symmetryMode: 'd2' });
    if (!a.ok || !b.ok) {
      detOut.textContent = !a.ok ? a.error : 'Invalid input';
      return;
    }
    const same =
      a.pattern.bits.join('') === b.pattern.bits.join('') &&
      JSON.stringify(a.pattern.grid) === JSON.stringify(b.pattern.grid);
    detOut.textContent = same
      ? `Identical across runs! (${a.pattern.rows}×${a.pattern.cols}, ${a.pattern.bits.length} bits, ${a.pattern.loopCount} loops)`
      : 'Mismatch detected!';
  });

  // Challenges grid
  const chGrid = section.querySelector<HTMLDivElement>('#edu-challenges-grid')!;
  const solved = loadSolvedIds();

  for (const ch of MATH_CHALLENGES) {
    const card = document.createElement('article');
    card.className = 'learn-card';
    const head = document.createElement('div');
    head.className = 'challenge-head';
    const title = document.createElement('h3');
    title.textContent = ch.title;
    const badge = document.createElement('span');
    badge.className = ch.optimality === 'proven-optimal' ? 'metric-chip is-highlight' : 'metric-chip';
    badge.textContent = ch.optimality === 'proven-optimal' ? 'Proven optimal' : 'Any valid';
    head.append(title, badge);

    const prompt = document.createElement('p');
    prompt.textContent = ch.prompt;

    const status = document.createElement('p');
    status.className = 'edu-readout';
    status.textContent = solved.has(ch.id) ? 'Completed locally.' : '';

    card.append(head, prompt);

    if (ch.kind === 'decode-name') {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'text-input text-input-sm';
      inp.placeholder = 'Enter decoded name…';
      inp.setAttribute('aria-label', `Decoded name guess for ${ch.title}`);
      const row = document.createElement('div');
      row.className = 'chip-row';
      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'btn btn-primary btn-sm';
      checkBtn.textContent = 'Check answer';
      checkBtn.addEventListener('click', () => {
        const res = evaluateChallenge(ch, { guessName: inp.value });
        status.textContent = res.feedback;
        if (res.solved) {
          solved.add(ch.id);
          saveSolvedIds(solved);
        }
      });
      const openDecBtn = document.createElement('button');
      openDecBtn.type = 'button';
      openDecBtn.className = 'btn btn-secondary btn-sm';
      openDecBtn.textContent = 'Inspect in Decode';
      openDecBtn.addEventListener('click', () => callbacks.onOpenInDecoder(ch.initialGrid()));
      row.append(checkBtn, openDecBtn);
      card.append(inp, row);
    } else {
      const miniGrid = cloneGrid(ch.initialGrid());
      const miniSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      miniSvg.classList.add('edu-mini-svg');
      renderMiniGridSvg(miniSvg, miniGrid, true, false);
      const row = document.createElement('div');
      row.className = 'chip-row';
      const openStudioBtn = document.createElement('button');
      openStudioBtn.type = 'button';
      openStudioBtn.className = 'btn btn-primary btn-sm';
      openStudioBtn.textContent = 'Open puzzle in Studio';
      openStudioBtn.addEventListener('click', () => callbacks.onOpenInStudio(ch.initialGrid()));
      const verifyHintBtn = document.createElement('button');
      verifyHintBtn.type = 'button';
      verifyHintBtn.className = 'btn btn-secondary btn-sm';
      verifyHintBtn.textContent = 'Verify initial state';
      verifyHintBtn.addEventListener('click', () => {
        const res = evaluateChallenge(ch, { grid: miniGrid, flipCount: 0 });
        status.textContent = res.feedback;
      });
      row.append(openStudioBtn, verifyHintBtn);
      card.append(miniSvg, row);
    }

    card.append(status);
    chGrid.append(card);
  }

  return section;
}
