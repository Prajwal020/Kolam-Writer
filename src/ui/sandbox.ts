import {
  buildPatternGeometry,
  createEmptyGrid,
  gcd,
  getMirror,
  makeOneLine,
  setMirror,
  traceMirrorLoops,
  type MirrorGrid,
  type MirrorPosition,
} from '../core';
import { loopSegmentsToSvgPath } from '../render/bezier';

const SANDBOX_PRESETS: readonly { label: string; rows: number; cols: number }[] = [
  { label: '2×3', rows: 2, cols: 3 },
  { label: '3×3', rows: 3, cols: 3 },
  { label: '4×4', rows: 4, cols: 4 },
  { label: '4×6', rows: 4, cols: 6 },
];

const SANDBOX_COLORS = [
  '#fff4df',
  '#ffd166',
  '#8be8cb',
  '#ffb3a7',
  '#a8d5ff',
  '#f7a8e1',
  '#c5f08f',
  '#ffbe76',
];

export interface MirrorSandboxHandle {
  readonly element: HTMLElement;
}

/**
 * Interactive mini mirror-curve sandbox embedded in "How it works".
 * Click any gap between neighbouring dots to toggle a mirror (0 <-> 1) and watch
 * the closed loops and gcd(m, n) count update live.
 */
export function createMirrorSandbox(): MirrorSandboxHandle {
  let rows = 3;
  let cols = 3;
  let grid: MirrorGrid = createEmptyGrid(rows, cols);
  let lastFlippedKeys = new Set<string>();

  const root = document.createElement('section');
  root.className = 'sandbox';
  root.setAttribute('aria-label', 'Interactive mirror sandbox');

  const header = document.createElement('div');
  header.className = 'sandbox-header';

  const presetRow = document.createElement('div');
  presetRow.className = 'sandbox-presets';
  presetRow.setAttribute('role', 'group');
  presetRow.setAttribute('aria-label', 'Sandbox grid size');

  const readout = document.createElement('div');
  readout.className = 'sandbox-readout';
  readout.setAttribute('aria-live', 'polite');

  header.append(presetRow, readout);

  const stage = document.createElement('div');
  stage.className = 'sandbox-stage';

  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.classList.add('sandbox-svg');
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Clickable mirror curve grid');
  stage.append(svg);

  const actions = document.createElement('div');
  actions.className = 'sandbox-actions';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'btn btn-secondary btn-sm';
  clearBtn.textContent = 'Clear mirrors';

  const oneLineBtn = document.createElement('button');
  oneLineBtn.type = 'button';
  oneLineBtn.className = 'btn btn-primary btn-sm';
  oneLineBtn.textContent = 'Make one line';

  const hint = document.createElement('span');
  hint.className = 'sandbox-hint';
  hint.textContent = 'Click any gap between dots to place or remove a mirror.';

  actions.append(clearBtn, oneLineBtn, hint);
  root.append(header, stage, actions);

  const presetButtons = SANDBOX_PRESETS.map((preset) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      rows = preset.rows;
      cols = preset.cols;
      grid = createEmptyGrid(rows, cols);
      lastFlippedKeys = new Set();
      render();
    });
    presetRow.append(btn);
    return { preset, btn };
  });

  clearBtn.addEventListener('click', () => {
    grid = createEmptyGrid(rows, cols);
    lastFlippedKeys = new Set();
    render();
  });

  oneLineBtn.addEventListener('click', () => {
    const unified = makeOneLine(grid);
    grid = unified.grid;
    lastFlippedKeys = new Set(unified.flips.map((f) => `${f.orientation}:${f.row}:${f.col}`));
    render();
  });

  function toggleSite(pos: MirrorPosition): void {
    const curr = getMirror(grid, pos);
    setMirror(grid, pos, curr === 1 ? 0 : 1);
    lastFlippedKeys = new Set([`${pos.orientation}:${pos.row}:${pos.col}`]);
    render();
  }

  function render(): void {
    for (const { preset, btn } of presetButtons) {
      const active = preset.rows === rows && preset.cols === cols;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    const trace = traceMirrorLoops(grid);
    const geometry = buildPatternGeometry(grid, trace);
    const expectedEmpty = gcd(rows, cols);
    const isEmpty = geometry.mirrors.every((m) => !m.active);

    readout.innerHTML = '';
    const loopPill = document.createElement('span');
    loopPill.className = 'pill-stat';
    loopPill.textContent = `${trace.loopCount} ${trace.loopCount === 1 ? 'loop' : 'loops'}`;
    const gcdPill = document.createElement('span');
    gcdPill.className = 'pill-stat is-muted';
    gcdPill.textContent = isEmpty
      ? `No mirrors: gcd(${rows}, ${cols}) = ${expectedEmpty}`
      : `Empty rule: gcd(${rows}, ${cols}) = ${expectedEmpty}`;
    readout.append(loopPill, gcdPill);

    oneLineBtn.disabled = trace.loopCount <= 1;

    const scale = 34;
    const pad = 18;
    const vbW = geometry.width * scale + pad * 2;
    const vbH = geometry.height * scale + pad * 2;
    svg.setAttribute('viewBox', `0 0 ${vbW} ${vbH}`);
    svg.innerHTML = '';

    // Curve loops
    const curvesGroup = document.createElementNS(svgNs, 'g');
    curvesGroup.setAttribute('fill', 'none');
    curvesGroup.setAttribute('stroke-linecap', 'round');
    curvesGroup.setAttribute('stroke-linejoin', 'round');
    for (const loop of geometry.loops) {
      const path = document.createElementNS(svgNs, 'path');
      path.setAttribute('d', loopSegmentsToSvgPath(loop.segments, scale, pad, pad, true));
      path.setAttribute('stroke', SANDBOX_COLORS[loop.id % SANDBOX_COLORS.length]!);
      path.setAttribute('stroke-width', '4.2');
      curvesGroup.append(path);
    }
    svg.append(curvesGroup);

    // Pulli dots
    const dotsGroup = document.createElementNS(svgNs, 'g');
    dotsGroup.setAttribute('fill', '#f4c97a');
    for (const dot of geometry.dots) {
      const circle = document.createElementNS(svgNs, 'circle');
      circle.setAttribute('cx', String(pad + dot.x * scale));
      circle.setAttribute('cy', String(pad + dot.y * scale));
      circle.setAttribute('r', '4');
      dotsGroup.append(circle);
    }
    svg.append(dotsGroup);

    // Interactive mirror toggle slots
    const mirrorsGroup = document.createElementNS(svgNs, 'g');
    for (const m of geometry.mirrors) {
      const pos: MirrorPosition = { orientation: m.orientation, row: m.row, col: m.col };
      const key = `${m.orientation}:${m.row}:${m.col}`;
      const cx = pad + ((m.x1 + m.x2) / 2) * scale;
      const cy = pad + ((m.y1 + m.y2) / 2) * scale;

      const g = document.createElementNS(svgNs, 'g');
      g.classList.add('sandbox-mirror-hit');
      g.setAttribute('role', 'button');
      g.setAttribute('tabindex', '0');
      g.setAttribute(
        'aria-label',
        `${m.orientation} site row ${m.row + 1} col ${m.col + 1}, ${m.active ? 'mirror active' : 'crossing open'}`,
      );
      g.setAttribute('aria-pressed', String(m.active));

      const hit = document.createElementNS(svgNs, 'circle');
      hit.setAttribute('cx', String(cx));
      hit.setAttribute('cy', String(cy));
      hit.setAttribute('r', '14');
      hit.setAttribute('fill', 'transparent');
      g.append(hit);

      if (m.active) {
        const line = document.createElementNS(svgNs, 'line');
        line.setAttribute('x1', String(pad + m.x1 * scale));
        line.setAttribute('y1', String(pad + m.y1 * scale));
        line.setAttribute('x2', String(pad + m.x2 * scale));
        line.setAttribute('y2', String(pad + m.y2 * scale));
        line.setAttribute('stroke', lastFlippedKeys.has(key) ? '#7ef0d6' : '#f4c97a');
        line.setAttribute('stroke-width', lastFlippedKeys.has(key) ? '4' : '3');
        line.setAttribute('stroke-linecap', 'round');
        g.append(line);
      } else {
        const marker = document.createElementNS(svgNs, 'circle');
        marker.setAttribute('cx', String(cx));
        marker.setAttribute('cy', String(cy));
        marker.setAttribute('r', lastFlippedKeys.has(key) ? '4.5' : '3');
        marker.setAttribute(
          'fill',
          lastFlippedKeys.has(key) ? 'rgba(126, 240, 214, 0.9)' : 'rgba(255, 255, 255, 0.25)',
        );
        g.append(marker);
      }

      const handleToggle = () => toggleSite(pos);
      g.addEventListener('click', handleToggle);
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleToggle();
        }
      });

      mirrorsGroup.append(g);
    }
    svg.append(mirrorsGroup);
  }

  render();
  return { element: root };
}
