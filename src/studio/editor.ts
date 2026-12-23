import {
  buildPatternGeometry,
  buildPatternSpec,
  cloneGrid,
  createEmptyGrid,
  getMirror,
  getModeCapacity,
  getOrbitsForMode,
  getSymmetryFlags,
  makeOneLine,
  setMirror,
  SPEC_SCHEMA_VERSION,
  traceMirrorLoops,
  type Bit,
  type MirrorGrid,
  type MirrorPosition,
  type SymmetryMode,
} from '../core';
import { loopSegmentsToSvgPath, makeSeed, mulberry32, triggerDownload } from '../render';

export type StudioConstraint = 'none' | 'h' | 'v' | 'rot180' | 'd2' | 'c4' | 'd4';

const CONSTRAINT_LABELS: Record<StudioConstraint, string> = {
  none: 'Direct',
  h: 'H-flip',
  v: 'V-flip',
  rot180: '180°',
  d2: 'D₂ (4-fold)',
  c4: 'C₄ (Spin)',
  d4: 'D₄ (8-fold)',
};

const PALETTE = [
  '#fff4df',
  '#ffd166',
  '#8be8cb',
  '#ffb3a7',
  '#a8d5ff',
  '#f7a8e1',
  '#c5f08f',
  '#ffbe76',
];

function posKey(p: MirrorPosition): string {
  return `${p.orientation}:${p.row}:${p.col}`;
}

function mirrorH(cols: number, p: MirrorPosition): MirrorPosition {
  return p.orientation === 'vertical'
    ? { orientation: 'vertical', row: p.row, col: cols - 2 - p.col }
    : { orientation: 'horizontal', row: p.row, col: cols - 1 - p.col };
}

function mirrorV(rows: number, p: MirrorPosition): MirrorPosition {
  return p.orientation === 'vertical'
    ? { orientation: 'vertical', row: rows - 1 - p.row, col: p.col }
    : { orientation: 'horizontal', row: rows - 2 - p.row, col: p.col };
}

function rot90(n: number, p: MirrorPosition): MirrorPosition {
  return p.orientation === 'vertical'
    ? { orientation: 'horizontal', row: p.col, col: n - 1 - p.row }
    : { orientation: 'vertical', row: p.col, col: n - 2 - p.row };
}

export function getConstraintOrbit(
  rows: number,
  cols: number,
  site: MirrorPosition,
  constraint: StudioConstraint,
): MirrorPosition[] {
  const seen = new Set<string>();
  const out: MirrorPosition[] = [];
  const add = (p: MirrorPosition): void => {
    const k = posKey(p);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(p);
    }
  };
  add(site);
  if (constraint === 'h') {
    add(mirrorH(cols, site));
  } else if (constraint === 'v') {
    add(mirrorV(rows, site));
  } else if (constraint === 'rot180') {
    add(mirrorV(rows, mirrorH(cols, site)));
  } else if (constraint === 'd2') {
    add(mirrorH(cols, site));
    add(mirrorV(rows, site));
    add(mirrorV(rows, mirrorH(cols, site)));
  } else if (constraint === 'c4' && rows === cols) {
    const r1 = rot90(rows, site);
    const r2 = rot90(rows, r1);
    const r3 = rot90(rows, r2);
    add(r1);
    add(r2);
    add(r3);
  } else if (constraint === 'd4' && rows === cols) {
    const r1 = rot90(rows, site);
    const r2 = rot90(rows, r1);
    const r3 = rot90(rows, r2);
    const m0 = mirrorH(rows, site);
    const m1 = rot90(rows, m0);
    const m2 = rot90(rows, m1);
    const m3 = rot90(rows, m2);
    [r1, r2, r3, m0, m1, m2, m3].forEach(add);
  }
  return out;
}

function achievedSymmetryText(grid: MirrorGrid): string {
  const f = getSymmetryFlags(grid);
  if (f.eightFold) return 'D₄ (8-fold)';
  if (f.rotational90) return 'C₄ (Spin)';
  if (f.horizontal && f.vertical && f.rotational180) return 'D₂ (4-fold)';
  const parts: string[] = [];
  if (f.horizontal) parts.push('H');
  if (f.vertical) parts.push('V');
  if (f.rotational180) parts.push('180°');
  return parts.length > 0 ? `2-fold (${parts.join(', ')})` : 'Asymmetric';
}

function greedyMinIndexOneLine(base: MirrorGrid): { flips: number; sym: string } {
  const g = cloneGrid(base);
  let trace = traceMirrorLoops(g);
  let flips = 0;
  while (trace.loopCount > 1) {
    let found: MirrorPosition | null = null;
    for (let r = 0; r < g.rows && !found; r++) {
      for (let c = 0; c < g.cols - 1 && !found; c++) {
        const pair = trace.siteLoops.vertical[r]![c]!;
        if (pair[0] !== pair[1]) found = { orientation: 'vertical', row: r, col: c };
      }
    }
    for (let r = 0; r < g.rows - 1 && !found; r++) {
      for (let c = 0; c < g.cols && !found; c++) {
        const pair = trace.siteLoops.horizontal[r]![c]!;
        if (pair[0] !== pair[1]) found = { orientation: 'horizontal', row: r, col: c };
      }
    }
    if (!found) break;
    setMirror(g, found, (getMirror(g, found) === 1 ? 0 : 1) as Bit);
    flips++;
    trace = traceMirrorLoops(g);
  }
  return { flips, sym: achievedSymmetryText(g) };
}

function centerFirstOneLine(base: MirrorGrid): { flips: number; sym: string } {
  const g = cloneGrid(base);
  let trace = traceMirrorLoops(g);
  let flips = 0;
  while (trace.loopCount > 1) {
    const bridges: MirrorPosition[] = [];
    for (let r = 0; r < g.rows; r++) {
      for (let c = 0; c < g.cols - 1; c++) {
        if (trace.siteLoops.vertical[r]![c]![0] !== trace.siteLoops.vertical[r]![c]![1]) {
          bridges.push({ orientation: 'vertical', row: r, col: c });
        }
      }
    }
    for (let r = 0; r < g.rows - 1; r++) {
      for (let c = 0; c < g.cols; c++) {
        if (trace.siteLoops.horizontal[r]![c]![0] !== trace.siteLoops.horizontal[r]![c]![1]) {
          bridges.push({ orientation: 'horizontal', row: r, col: c });
        }
      }
    }
    if (bridges.length === 0) break;
    const dist = (p: MirrorPosition): number => {
      const x = p.orientation === 'vertical' ? 2 * p.col + 2 : 2 * p.col + 1;
      const y = p.orientation === 'vertical' ? 2 * p.row + 1 : 2 * p.row + 2;
      return (x - g.cols) ** 2 + (y - g.rows) ** 2;
    };
    bridges.sort((a, b) => dist(a) - dist(b));
    const pick = bridges[0]!;
    setMirror(g, pick, (getMirror(g, pick) === 1 ? 0 : 1) as Bit);
    flips++;
    trace = traceMirrorLoops(g);
  }
  return { flips, sym: achievedSymmetryText(g) };
}

export interface StudioCallbacks {
  readonly onSendToDecoder: (grid: MirrorGrid, mode: SymmetryMode) => void;
  readonly onNotify: (msg: string) => void;
}

export interface StudioHandle {
  readonly element: HTMLElement;
  readonly loadGrid: (grid: MirrorGrid, constraint?: StudioConstraint) => void;
}

export function createStudioView(callbacks: StudioCallbacks): StudioHandle {
  const section = document.createElement('section');
  section.className = 'studio-view';
  section.id = 'studio-panel';
  section.setAttribute('aria-label', 'Interactive kolam drawing studio and loop-merging laboratory');
  section.hidden = true;

  section.innerHTML = `
    <div class="studio-layout">
      <div class="studio-stage-card">
        <div class="studio-stage-head">
          <div>
            <h2 class="collection-title">Manual Mirror Studio &amp; Merge Lab</h2>
            <p class="collection-notice">
              Click or tap any marker between dots to toggle a mirror bar (1) or crossing (0). Uses the exact mathematical loop tracer in real time.
            </p>
          </div>
          <div id="studio-readout" class="studio-readout" aria-live="polite"></div>
        </div>
        <div class="studio-board-wrap">
          <svg id="studio-svg" class="studio-svg" viewBox="0 0 100 100" role="group" aria-label="Interactive mirror curve grid editor"></svg>
        </div>
        <p id="studio-compat-note" class="symmetry-note"></p>
      </div>

      <aside class="controls-panel studio-sidebar" aria-label="Studio editor controls">
        <div class="panel-section">
          <span class="section-label">Grid Dimensions (2×2 to 12×12)</span>
          <div class="custom-dim-row">
            <label class="field-label" style="font-size:0.79rem;">Rows
              <input id="studio-rows" class="text-input text-input-sm" type="number" min="2" max="12" value="5" />
            </label>
            <label class="field-label" style="font-size:0.79rem;">Cols
              <input id="studio-cols" class="text-input text-input-sm" type="number" min="2" max="12" value="5" />
            </label>
          </div>
          <div class="export-actions">
            <button type="button" id="studio-apply-dims" class="btn btn-secondary btn-sm btn-full">Apply dimensions</button>
          </div>
        </div>

        <div class="panel-section">
          <span class="section-label">Symmetry-Aware Editing</span>
          <div id="studio-constraint-row" class="pill-grid" role="group" aria-label="Editing symmetry constraint"></div>
          <p id="studio-orbit-info" class="input-helper"></p>
        </div>

        <div class="panel-section">
          <span class="section-label">Display &amp; Construction</span>
          <div class="toggle-list">
            <label class="toggle-item" for="studio-guides">
              <span class="toggle-copy"><span class="toggle-title">Show construction guides</span><span class="toggle-desc">Show mirror bars &amp; subtle dashed symmetry axes</span></span>
              <input id="studio-guides" class="toggle-input" type="checkbox" checked />
            </label>
            <label class="toggle-item" for="studio-color-loops">
              <span class="toggle-copy"><span class="toggle-title">Color separate loops</span><span class="toggle-desc">Inspect connected components clearly</span></span>
              <input id="studio-color-loops" class="toggle-input" type="checkbox" checked />
            </label>
            <label class="toggle-item" for="studio-show-bridges">
              <span class="toggle-copy"><span class="toggle-title">Highlight merge bridges</span><span class="toggle-desc">Mark sites where two different loops meet</span></span>
              <input id="studio-show-bridges" class="toggle-input" type="checkbox" checked />
            </label>
          </div>
          <div id="studio-loop-chips" class="chip-row" aria-label="Select loop to highlight"></div>
        </div>

        <div class="panel-section">
          <span class="section-label">Seeded Random &amp; History</span>
          <div class="slider-row" style="grid-template-columns:1fr auto;">
            <label for="studio-seed" class="sr-only">Pattern seed</label>
            <input id="studio-seed" class="text-input text-input-sm" type="text" value="lotus-42" placeholder="Seed text…" />
            <button type="button" id="studio-seed-btn" class="btn btn-secondary btn-sm">Generate</button>
          </div>
          <div class="export-actions">
            <button type="button" id="studio-undo-btn" class="btn btn-secondary btn-sm" disabled>Undo</button>
            <button type="button" id="studio-redo-btn" class="btn btn-secondary btn-sm" disabled>Redo</button>
            <button type="button" id="studio-reset-btn" class="btn btn-secondary btn-sm">Clear grid</button>
            <button type="button" id="studio-auto-merge-btn" class="btn btn-primary btn-sm">Auto 1-line</button>
          </div>
        </div>

        <div class="panel-section">
          <span class="section-label">Loop-Merging Laboratory</span>
          <p class="input-helper">
            Each mirror site borders two curve edges. Flipping a <strong>bridge</strong> between two <em>different</em> loops merges their connected components (Union-Find drops loop count by 1). Guarantee: greedy acyclic flips always terminate at 1 loop. Symmetry preservation is a heuristic — not every base pattern has a D₂/D₄ one-line solution.
          </p>
          <div id="studio-strategy-compare" class="strategy-box"></div>
          <div id="studio-history-list" class="merge-history-list"></div>
        </div>

        <div class="panel-section">
          <span class="section-label">Export &amp; Decode</span>
          <div class="export-actions">
            <button type="button" id="studio-send-decode" class="btn btn-primary btn-sm btn-full">Send grid to Decoder</button>
            <button type="button" id="studio-export-svg" class="btn btn-secondary btn-sm">Export SVG</button>
            <button type="button" id="studio-export-json" class="btn btn-secondary btn-sm">Export Spec JSON</button>
          </div>
        </div>
      </aside>
    </div>
  `;

  const svgEl = section.querySelector<SVGSVGElement>('#studio-svg')!;
  const readoutEl = section.querySelector<HTMLDivElement>('#studio-readout')!;
  const compatNote = section.querySelector<HTMLParagraphElement>('#studio-compat-note')!;
  const rowsInput = section.querySelector<HTMLInputElement>('#studio-rows')!;
  const colsInput = section.querySelector<HTMLInputElement>('#studio-cols')!;
  const applyDimsBtn = section.querySelector<HTMLButtonElement>('#studio-apply-dims')!;
  const constraintRow = section.querySelector<HTMLDivElement>('#studio-constraint-row')!;
  const orbitInfoEl = section.querySelector<HTMLParagraphElement>('#studio-orbit-info')!;
  const guidesCb = section.querySelector<HTMLInputElement>('#studio-guides')!;
  const colorCb = section.querySelector<HTMLInputElement>('#studio-color-loops')!;
  const bridgesCb = section.querySelector<HTMLInputElement>('#studio-show-bridges')!;
  const loopChipsEl = section.querySelector<HTMLDivElement>('#studio-loop-chips')!;
  const seedInput = section.querySelector<HTMLInputElement>('#studio-seed')!;
  const seedBtn = section.querySelector<HTMLButtonElement>('#studio-seed-btn')!;
  const undoBtn = section.querySelector<HTMLButtonElement>('#studio-undo-btn')!;
  const redoBtn = section.querySelector<HTMLButtonElement>('#studio-redo-btn')!;
  const resetBtn = section.querySelector<HTMLButtonElement>('#studio-reset-btn')!;
  const autoMergeBtn = section.querySelector<HTMLButtonElement>('#studio-auto-merge-btn')!;
  const strategyEl = section.querySelector<HTMLDivElement>('#studio-strategy-compare')!;
  const historyEl = section.querySelector<HTMLDivElement>('#studio-history-list')!;
  const sendDecodeBtn = section.querySelector<HTMLButtonElement>('#studio-send-decode')!;
  const exportSvgBtn = section.querySelector<HTMLButtonElement>('#studio-export-svg')!;
  const exportJsonBtn = section.querySelector<HTMLButtonElement>('#studio-export-json')!;

  let grid: MirrorGrid = createEmptyGrid(5, 5);
  let constraint: StudioConstraint = 'd2';
  let undoStack: MirrorGrid[] = [];
  let redoStack: MirrorGrid[] = [];
  let mergeLog: { desc: string; before: MirrorGrid }[] = [];
  let highlightLoop: number | null = null;
  let lastEditOrbitSize = 0;

  // Build constraint buttons
  const constraintBtns = new Map<StudioConstraint, HTMLButtonElement>();
  (Object.keys(CONSTRAINT_LABELS) as StudioConstraint[]).forEach((key) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg-btn seg-btn-compact';
    b.textContent = CONSTRAINT_LABELS[key];
    b.addEventListener('click', () => {
      if ((key === 'c4' || key === 'd4') && grid.rows !== grid.cols) {
        callbacks.onNotify(`${key.toUpperCase()} requires a square grid (rows = cols).`);
        return;
      }
      constraint = key;
      render();
    });
    constraintBtns.set(key, b);
    constraintRow.append(b);
  });

  function pushUndo(prev: MirrorGrid): void {
    undoStack.push(cloneGrid(prev));
    if (undoStack.length > 60) undoStack.shift();
    redoStack = [];
  }

  function applyToggle(site: MirrorPosition): void {
    const orbit = getConstraintOrbit(grid.rows, grid.cols, site, constraint);
    const traceBefore = traceMirrorLoops(grid);
    const isBridge =
      orbit.length === 1 &&
      (site.orientation === 'vertical'
        ? traceBefore.siteLoops.vertical[site.row]![site.col]![0] !==
          traceBefore.siteLoops.vertical[site.row]![site.col]![1]
        : traceBefore.siteLoops.horizontal[site.row]![site.col]![0] !==
          traceBefore.siteLoops.horizontal[site.row]![site.col]![1]);

    const prev = cloneGrid(grid);
    pushUndo(prev);
    const nextVal: Bit = getMirror(grid, site) === 1 ? 0 : 1;
    for (const p of orbit) {
      setMirror(grid, p, nextVal);
    }
    lastEditOrbitSize = orbit.length;
    const traceAfter = traceMirrorLoops(grid);
    if (isBridge || traceAfter.loopCount !== traceBefore.loopCount) {
      mergeLog.unshift({
        desc: `${site.orientation[0]!.toUpperCase()}(${site.row},${site.col}) [×${orbit.length}] → ${traceBefore.loopCount}→${traceAfter.loopCount} loops`,
        before: prev,
      });
      if (mergeLog.length > 10) mergeLog.pop();
    }
    if (highlightLoop !== null && highlightLoop >= traceAfter.loopCount) {
      highlightLoop = null;
    }
    render();
  }

  function renderConstraintBar(): void {
    const isSquare = grid.rows === grid.cols;
    constraintBtns.forEach((btn, key) => {
      const squareOnly = key === 'c4' || key === 'd4';
      btn.disabled = squareOnly && !isSquare;
      const active = key === constraint;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    const modeForCount: SymmetryMode =
      constraint === 'd4' && isSquare
        ? 'd4'
        : constraint === 'c4' && isSquare
          ? 'c4'
          : constraint === 'd2'
            ? 'd2'
            : 'none';
    const indep =
      modeForCount === 'none'
        ? grid.rows * (grid.cols - 1) + (grid.rows - 1) * grid.cols
        : getOrbitsForMode(grid.rows, grid.cols, modeForCount).length;
    orbitInfoEl.textContent =
      `Selected: ${CONSTRAINT_LABELS[constraint]} · Achieved: ${achievedSymmetryText(grid)} · Editable slots: ${indep}` +
      (lastEditOrbitSize > 0 ? ` · Last orbit size: ${lastEditOrbitSize}` : '');

    if (!isSquare) {
      compatNote.textContent = `Rectangular ${grid.rows}×${grid.cols} grid: C₄ and D₄ require square grids. Encoding capacity checks use square grids (n×n).`;
    } else {
      const capD2 = getModeCapacity(grid.rows, 'd2');
      compatNote.textContent =
        grid.rows >= 3 && capD2 >= 7
          ? `Encoding-compatible square ${grid.rows}×${grid.cols} grid (D₂ capacity ${capD2} slots).`
          : `Square ${grid.rows}×${grid.cols} grid is great for learning, though too small for Kolam Writer name encoding (needs >= 7 slots).`;
    }
  }

  function render(): void {
    const trace = traceMirrorLoops(grid);
    const geom = buildPatternGeometry(grid, trace);
    const achieved = achievedSymmetryText(grid);
    const pad = 1.2;
    const vbW = geom.width + pad * 2;
    const vbH = geom.height + pad * 2;
    svgEl.setAttribute('viewBox', `${-pad} ${-pad} ${vbW} ${vbH}`);

    const ns = 'http://www.w3.org/2000/svg';
    const el = <K extends keyof SVGElementTagNameMap>(
      tag: K,
      attrs: Record<string, string | number>,
    ): SVGElementTagNameMap[K] => {
      const node = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
      return node;
    };

    svgEl.innerHTML = '';

    // Background box
    svgEl.append(el('rect', { x: 0, y: 0, width: geom.width, height: geom.height, rx: 0.4, fill: '#6c2019', stroke: '#dfb06c', 'stroke-width': 0.09 }));

    // Construction axes
    if (guidesCb.checked) {
      svgEl.append(el('line', { x1: geom.width / 2, y1: 0, x2: geom.width / 2, y2: geom.height, stroke: 'rgba(244,201,122,0.22)', 'stroke-width': 0.06, 'stroke-dasharray': '0.28 0.28' }));
      svgEl.append(el('line', { x1: 0, y1: geom.height / 2, x2: geom.width, y2: geom.height / 2, stroke: 'rgba(244,201,122,0.22)', 'stroke-width': 0.06, 'stroke-dasharray': '0.28 0.28' }));
    }

    // Pulli dots
    for (const d of geom.dots) {
      svgEl.append(el('circle', { cx: d.x, cy: d.y, r: 0.2, fill: '#f4c97a' }));
    }

    // Curve loops
    for (const loop of geom.loops) {
      const isHi = highlightLoop === loop.id;
      const dim = highlightLoop !== null && !isHi;
      const stroke = colorCb.checked ? PALETTE[loop.id % PALETTE.length]! : '#faf3e4';
      const pathD = loopSegmentsToSvgPath(loop.segments, 1, 0, 0, true);
      svgEl.append(
        el('path', {
          d: pathD,
          fill: 'none',
          stroke,
          'stroke-width': isHi ? 0.24 : 0.16,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          opacity: dim ? 0.22 : 1,
        }),
      );
    }

    // Interactive mirror & bridge markers
    const addSite = (site: MirrorPosition): void => {
      const active = getMirror(grid, site) === 1;
      const cx = site.orientation === 'vertical' ? 2 * site.col + 2 : 2 * site.col + 1;
      const cy = site.orientation === 'vertical' ? 2 * site.row + 1 : 2 * site.row + 2;
      const pair =
        site.orientation === 'vertical'
          ? trace.siteLoops.vertical[site.row]![site.col]!
          : trace.siteLoops.horizontal[site.row]![site.col]!;
      const isBridge = pair[0] !== pair[1];

      const g = el('g', {
        class: 'studio-site',
        role: 'button',
        tabindex: 0,
        'aria-label': `${site.orientation} mirror (${site.row}, ${site.col}), ${active ? 'on' : 'off'}${isBridge ? `, bridge between loops ${pair[0] + 1} and ${pair[1] + 1}` : ''}`,
      });
      g.append(el('circle', { cx, cy, r: 0.56, fill: 'transparent' }));

      if (guidesCb.checked && active) {
        g.append(
          site.orientation === 'vertical'
            ? el('line', { x1: cx, y1: cy - 0.58, x2: cx, y2: cy + 0.58, stroke: '#7ef0d6', 'stroke-width': 0.15, 'stroke-linecap': 'round' })
            : el('line', { x1: cx - 0.58, y1: cy, x2: cx + 0.58, y2: cy, stroke: '#7ef0d6', 'stroke-width': 0.15, 'stroke-linecap': 'round' }),
        );
      }

      if (bridgesCb.checked && isBridge) {
        g.append(el('circle', { cx, cy, r: 0.28, fill: 'rgba(126,240,214,0.28)', stroke: '#7ef0d6', 'stroke-width': 0.08 }));
      } else if (guidesCb.checked && !active) {
        g.append(el('circle', { cx, cy, r: 0.12, fill: 'rgba(255,248,236,0.32)' }));
      }

      const title = document.createElementNS(ns, 'title');
      title.textContent = isBridge
        ? `Bridge: loops ${pair[0] + 1} ↔ ${pair[1] + 1} (flip to merge)`
        : `${active ? 'Active mirror' : 'Crossing'} (${site.row},${site.col})`;
      g.append(title);

      g.addEventListener('click', () => applyToggle(site));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          applyToggle(site);
        }
      });
      svgEl.append(g);
    };

    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols - 1; c++) addSite({ orientation: 'vertical', row: r, col: c });
    }
    for (let r = 0; r < grid.rows - 1; r++) {
      for (let c = 0; c < grid.cols; c++) addSite({ orientation: 'horizontal', row: r, col: c });
    }

    // Readout & loop chips
    readoutEl.innerHTML = '';
    const mkPill = (label: string): HTMLSpanElement => {
      const s = document.createElement('span');
      s.className = 'metric-chip';
      s.textContent = label;
      return s;
    };
    readoutEl.append(
      mkPill(`${grid.rows}×${grid.cols}`),
      mkPill(`${trace.loopCount} ${trace.loopCount === 1 ? 'loop' : 'loops'}`),
      mkPill(achieved),
    );

    loopChipsEl.innerHTML = '';
    for (const loop of geom.loops.slice(0, 12)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = highlightLoop === loop.id ? 'chip-btn is-active' : 'chip-btn';
      btn.textContent = `L${loop.id + 1} (${loop.segments.length})`;
      btn.addEventListener('click', () => {
        highlightLoop = highlightLoop === loop.id ? null : loop.id;
        render();
      });
      loopChipsEl.append(btn);
    }

    // Undo/redo states
    undoBtn.disabled = undoStack.length === 0;
    redoBtn.disabled = redoStack.length === 0;
    autoMergeBtn.disabled = trace.loopCount <= 1;

    // Strategy comparison in Loop-Merging Lab
    strategyEl.innerHTML = '';
    if (trace.loopCount > 1 && grid.rows * grid.cols <= 100) {
      const symRes = makeOneLine(grid);
      const greedyRes = greedyMinIndexOneLine(grid);
      const centerRes = centerFirstOneLine(grid);
      const rows = [
        ['Symmetry-preserving', `${symRes.flips.length} flips`, achievedSymmetryText(symRes.grid)],
        ['Center-first greedy', `${centerRes.flips} flips`, centerRes.sym],
        ['Row-major greedy', `${greedyRes.flips} flips`, greedyRes.sym],
      ];
      for (const [name, fl, sy] of rows) {
        const line = document.createElement('div');
        line.className = 'strategy-row';
        const strong = document.createElement('strong');
        strong.textContent = name!;
        const val = document.createElement('span');
        val.textContent = `${fl} · ${sy}`;
        line.append(strong, val);
        strategyEl.append(line);
      }
    } else if (trace.loopCount === 1) {
      const p = document.createElement('p');
      p.className = 'input-helper';
      p.textContent = 'Already 1 continuous closed loop!';
      strategyEl.append(p);
    }

    // Merge history list with individual undo
    historyEl.innerHTML = '';
    for (const item of mergeLog.slice(0, 6)) {
      const row = document.createElement('div');
      row.className = 'merge-history-item';
      const label = document.createElement('span');
      label.textContent = item.desc;
      const rev = document.createElement('button');
      rev.type = 'button';
      rev.className = 'btn btn-secondary btn-sm';
      rev.textContent = 'Revert';
      rev.addEventListener('click', () => {
        pushUndo(grid);
        grid = cloneGrid(item.before);
        mergeLog = mergeLog.filter((m) => m !== item);
        render();
      });
      row.append(label, rev);
      historyEl.append(row);
    }

    renderConstraintBar();
  }

  applyDimsBtn.addEventListener('click', () => {
    const r = Math.max(2, Math.min(12, Math.round(Number(rowsInput.value) || 5)));
    const c = Math.max(2, Math.min(12, Math.round(Number(colsInput.value) || 5)));
    rowsInput.value = String(r);
    colsInput.value = String(c);
    pushUndo(grid);
    grid = createEmptyGrid(r, c);
    if ((constraint === 'c4' || constraint === 'd4') && r !== c) constraint = 'd2';
    mergeLog = [];
    highlightLoop = null;
    render();
  });

  guidesCb.addEventListener('change', render);
  colorCb.addEventListener('change', render);
  bridgesCb.addEventListener('change', render);

  seedBtn.addEventListener('click', () => {
    pushUndo(grid);
    const next = createEmptyGrid(grid.rows, grid.cols);
    const rand = mulberry32(makeSeed('studio-v3.1', seedInput.value || 'seed', grid.rows, grid.cols, constraint));
    const mode: SymmetryMode =
      constraint === 'd4' && grid.rows === grid.cols
        ? 'd4'
        : constraint === 'c4' && grid.rows === grid.cols
          ? 'c4'
          : constraint === 'd2'
            ? 'd2'
            : 'none';
    const orbits = getOrbitsForMode(grid.rows, grid.cols, mode);
    for (const o of orbits) {
      if (rand() < 0.42) {
        for (const p of getConstraintOrbit(grid.rows, grid.cols, o.positions[0]!, constraint)) {
          setMirror(next, p, 1);
        }
      }
    }
    grid = next;
    mergeLog = [];
    render();
  });

  undoBtn.addEventListener('click', () => {
    const prev = undoStack.pop();
    if (!prev) return;
    redoStack.push(cloneGrid(grid));
    grid = prev;
    render();
  });

  redoBtn.addEventListener('click', () => {
    const next = redoStack.pop();
    if (!next) return;
    undoStack.push(cloneGrid(grid));
    grid = next;
    render();
  });

  resetBtn.addEventListener('click', () => {
    pushUndo(grid);
    grid = createEmptyGrid(grid.rows, grid.cols);
    mergeLog = [];
    highlightLoop = null;
    render();
  });

  autoMergeBtn.addEventListener('click', () => {
    const prev = cloneGrid(grid);
    const res = makeOneLine(grid);
    if (res.flips.length === 0) return;
    pushUndo(prev);
    grid = res.grid;
    mergeLog.unshift({
      desc: `Auto 1-line: ${res.initialLoopCount}→1 loops (${res.flips.length} flips)`,
      before: prev,
    });
    render();
    callbacks.onNotify(`Merged ${res.initialLoopCount} loops into 1 (${res.flips.length} flips).`);
  });

  sendDecodeBtn.addEventListener('click', () => {
    const mode: SymmetryMode =
      constraint === 'd4' && grid.rows === grid.cols
        ? 'd4'
        : constraint === 'c4' && grid.rows === grid.cols
          ? 'c4'
          : constraint === 'd2'
            ? 'd2'
            : 'none';
    callbacks.onSendToDecoder(cloneGrid(grid), mode);
  });

  exportSvgBtn.addEventListener('click', () => {
    const trace = traceMirrorLoops(grid);
    const geom = buildPatternGeometry(grid, trace);
    const paths = geom.loops
      .map((l) => `<path d="${loopSegmentsToSvgPath(l.segments, 24, 24, 24, true)}" stroke="#faf3e4" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" />`)
      .join('\n  ');
    const dots = geom.dots
      .map((d) => `<circle cx="${(d.x * 24 + 24).toFixed(1)}" cy="${(d.y * 24 + 24).toFixed(1)}" r="4" fill="#f4c97a" />`)
      .join('\n  ');
    const w = geom.width * 24 + 48;
    const h = geom.height * 24 + 48;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n  <rect width="${w}" height="${h}" fill="#6c2019" />\n  ${dots}\n  ${paths}\n</svg>`;
    triggerDownload(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `kolam-studio-${grid.rows}x${grid.cols}.svg`);
    callbacks.onNotify('Studio SVG exported.');
  });

  exportJsonBtn.addEventListener('click', () => {
    const spec = {
      schemaVersion: SPEC_SCHEMA_VERSION,
      encodingVersion: 2,
      privacyNote: 'Plaintext geometric specification — not encrypted.',
      grid,
      scripts: [],
      symmetryMode:
        constraint === 'd4' || constraint === 'c4' || constraint === 'd2' ? constraint : 'none',
      oneLine: traceMirrorLoops(grid).loopCount === 1,
      flips: [],
    };
    const safe = JSON.stringify(spec, null, 2);
    triggerDownload(new Blob([safe], { type: 'application/json;charset=utf-8' }), `kolam-studio-${grid.rows}x${grid.cols}-spec.json`);
    callbacks.onNotify('Portable pattern JSON exported.');
  });

  // Expose helper to load an arbitrary grid (e.g. from Create or Challenges)
  function loadGrid(nextGrid: MirrorGrid, nextConstraint: StudioConstraint = 'd2'): void {
    pushUndo(grid);
    grid = cloneGrid(nextGrid);
    rowsInput.value = String(grid.rows);
    colsInput.value = String(grid.cols);
    constraint = (nextConstraint === 'c4' || nextConstraint === 'd4') && grid.rows !== grid.cols ? 'd2' : nextConstraint;
    mergeLog = [];
    highlightLoop = null;
    render();
  }

  // Silence unused import warning cleanly
  void buildPatternSpec;

  render();
  return { element: section, loadGrid };
}
