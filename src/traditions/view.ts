import {
  buildDiamondIduPulliGrid,
  buildNerPulliGrid,
  buildRadialRingGrid,
  buildStaggeredHexGrid,
  decodeShareHash,
  generateDiamondIduPulli,
  generateKarnatakaRangoli,
  generateKeralaPookalam,
  generateMugguStar,
  generateSikkuInterpretation,
  INSPIRATION_COLLECTIONS,
  KNOWLEDGE_LIBRARY,
  MOTIF_LIBRARY,
  REGIONAL_TRADITIONS,
  type ShareState,
  type TraditionalDotGrid,
  type TraditionalPattern,
  type TraditionFamilyId,
} from '../core';
import { triggerDownload } from '../render';
import {
  buildPrintableGuideSvg,
  computePrintLayout,
  fromMillimetres,
  printSpacingLabel,
  type LengthUnit,
  type PaperSize,
  type PrintGuideOptions,
  type PrintSheetMode,
} from './printGuide';

function renderTraditionalSvg(
  svg: SVGSVGElement,
  pattern: TraditionalPattern,
  stepLimit: number | null,
  showGuides: boolean,
): void {
  const ns = 'http://www.w3.org/2000/svg';
  const el = <K extends keyof SVGElementTagNameMap>(
    tag: K,
    attrs: Record<string, string | number>,
  ): SVGElementTagNameMap[K] => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  const g = pattern.dotGrid;
  const pad = 1.2;
  svg.setAttribute('viewBox', `${-pad} ${-pad} ${g.width + pad * 2} ${g.height + pad * 2}`);
  svg.innerHTML = '';
  svg.append(el('rect', { x: -pad, y: -pad, width: g.width + pad * 2, height: g.height + pad * 2, rx: 0.6, fill: pattern.bgColor }));

  if (showGuides) {
    svg.append(el('line', { x1: g.width / 2, y1: 0, x2: g.width / 2, y2: g.height, stroke: 'rgba(255,248,236,0.2)', 'stroke-width': 0.06, 'stroke-dasharray': '0.28 0.28' }));
    svg.append(el('line', { x1: 0, y1: g.height / 2, x2: g.width, y2: g.height / 2, stroke: 'rgba(255,248,236,0.2)', 'stroke-width': 0.06, 'stroke-dasharray': '0.28 0.28' }));
  }

  for (const d of g.dots) {
    svg.append(el('circle', { cx: d.x, cy: d.y, r: 0.22, fill: pattern.dotColor }));
  }

  if (stepLimit === null) {
    for (const p of pattern.primitives) {
      if (p.kind === 'path' && p.d) {
        svg.append(el('path', { d: p.d, fill: p.fill ?? 'none', stroke: p.stroke ?? '#faf3e4', 'stroke-width': p.strokeWidth ?? 0.16, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      } else if (p.kind === 'circle' && p.cx !== undefined && p.cy !== undefined && p.r !== undefined) {
        svg.append(el('circle', { cx: p.cx, cy: p.cy, r: p.r, fill: p.fill ?? 'none', stroke: p.stroke ?? '#faf3e4', 'stroke-width': p.strokeWidth ?? 0.14 }));
      } else if (p.kind === 'polygon' && p.points) {
        svg.append(el('polygon', { points: p.points, fill: p.fill ?? 'none', stroke: p.stroke ?? '#faf3e4', 'stroke-width': p.strokeWidth ?? 0.15, 'stroke-linejoin': 'round' }));
      }
    }
    return;
  }

  const maxIdx = Math.min(stepLimit, pattern.tutorialSteps.length);
  for (let i = 0; i < maxIdx; i++) {
    const isLatest = i === maxIdx - 1;
    svg.append(
      el('path', {
        d: pattern.tutorialSteps[i]!,
        fill: 'none',
        stroke: isLatest ? '#7ef0d6' : '#faf3e4',
        'stroke-width': isLatest ? 0.28 : 0.18,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      }),
    );
  }
}

function renderDotGridPreview(svg: SVGSVGElement, grid: TraditionalDotGrid): void {
  const ns = 'http://www.w3.org/2000/svg';
  svg.setAttribute('viewBox', `-0.8 -0.8 ${grid.width + 1.6} ${grid.height + 1.6}`);
  svg.innerHTML = '';
  const bg = document.createElementNS(ns, 'rect');
  bg.setAttribute('x', '-0.8');
  bg.setAttribute('y', '-0.8');
  bg.setAttribute('width', String(grid.width + 1.6));
  bg.setAttribute('height', String(grid.height + 1.6));
  bg.setAttribute('rx', '0.5');
  bg.setAttribute('fill', '#6c2019');
  svg.append(bg);
  for (const d of grid.dots) {
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', String(d.x));
    c.setAttribute('cy', String(d.y));
    c.setAttribute('r', '0.26');
    c.setAttribute('fill', '#f4c97a');
    svg.append(c);
  }
}

function buildPatternForFamily(family: TraditionFamilyId, param: number): TraditionalPattern {
  switch (family) {
    case 'tamil-sikku':
      return generateSikkuInterpretation(param, true);
    case 'diamond-idu-pulli':
      return generateDiamondIduPulli(param % 2 === 0 ? param + 1 : param);
    case 'andhra-muggu':
      return generateMugguStar(param % 2 === 0 ? param + 1 : param);
    case 'karnataka-rangoli':
      return generateKarnatakaRangoli(Math.max(6, Math.min(12, param + 3)));
    case 'kerala-pookalam':
      return generateKeralaPookalam(Math.max(3, Math.min(5, param - 1)));
  }
}

export interface TraditionsCallbacks {
  readonly onOpenPreset: (state: ShareState) => void;
  readonly onNotify: (msg: string) => void;
}

export function createTraditionsView(callbacks: TraditionsCallbacks): HTMLElement {
  const section = document.createElement('section');
  section.className = 'traditions-view';
  section.id = 'traditions-panel';
  section.setAttribute('aria-label', 'Cultural heritage, regional traditions, tutorials, and printable drawing guides');
  section.hidden = true;

  section.innerHTML = `
    <div class="collection-header">
      <div>
        <h2 class="collection-title">Regional Traditions &amp; Heritage</h2>
        <p class="collection-notice">
          Separate from Name Art encoding. Each generator below is labeled honestly as an <strong>algorithmic interpretation</strong> grounded in cited research — no direct practitioner consultation is claimed, and distinct regional practices (powder kolams, muggulu, rangoli, and floral pookalam) are kept mathematically distinct.
        </p>
      </div>
    </div>

    <div class="trad-family-bar" id="trad-family-bar" role="group" aria-label="Choose regional pattern family"></div>

    <div class="studio-layout">
      <div class="studio-stage-card">
        <div class="studio-stage-head">
          <div>
            <h3 id="trad-active-title" class="trad-card-title"></h3>
            <p id="trad-auth-badge" class="metric-chip is-highlight"></p>
          </div>
          <label class="field-label" style="font-size:0.79rem;">Complexity
            <input id="trad-param-slider" type="range" min="3" max="7" value="5" class="scrub-slider" style="width:120px;" />
          </label>
        </div>

        <div class="studio-board-wrap">
          <svg id="trad-svg" class="studio-svg" role="img" aria-label="Traditional pattern interpretation preview"></svg>
        </div>

        <div class="playback-bar" style="max-width:none;">
          <button type="button" id="trad-tut-prev" class="btn btn-secondary btn-sm">Prev</button>
          <button type="button" id="trad-tut-play" class="btn btn-primary btn-sm">Step Tutorial</button>
          <button type="button" id="trad-tut-next" class="btn btn-secondary btn-sm">Next</button>
          <button type="button" id="trad-tut-full" class="btn btn-secondary btn-sm">Full</button>
        </div>
        <p id="trad-tut-status" class="input-helper" aria-live="polite"></p>
        <p class="input-helper">Note: Step order shows our algorithmic path traversal for practice — not a claim of one universal hand-drawing sequence.</p>
      </div>

      <aside class="controls-panel" aria-label="Tradition validation and print guide">
        <div class="panel-section">
          <span class="section-label">About This Tradition</span>
          <p id="trad-summary" class="input-helper" style="color:var(--ui-text);"></p>
          <p id="trad-construction" class="input-helper"></p>
          <label class="toggle-item" for="trad-guides">
            <span class="toggle-copy"><span class="toggle-title">Show construction axes</span></span>
            <input id="trad-guides" class="toggle-input" type="checkbox" checked />
          </label>
        </div>

        <div class="panel-section">
          <span class="section-label">Formal Constraint Checks</span>
          <ul id="trad-checks" class="trad-checks-list"></ul>
        </div>

        <div class="panel-section">
          <span class="section-label">Sources &amp; Citations</span>
          <ul id="trad-citations" class="trad-citations-list"></ul>
        </div>

        <div class="panel-section">
          <span class="section-label">Printable Real-World Drawing Guide</span>
          <div class="custom-dim-row">
            <label class="field-label" style="font-size:0.78rem;">Paper
              <select id="print-paper" class="text-input text-input-sm">
                <option value="a4">A4 (210×297 mm)</option>
                <option value="letter">US Letter (8.5×11 in)</option>
              </select>
            </label>
            <label class="field-label" style="font-size:0.78rem;">Sheet mode
              <select id="print-mode" class="text-input text-input-sm">
                <option value="reference">Pattern reference</option>
                <option value="dots-only">Dot grid only</option>
                <option value="monochrome">Monochrome line</option>
              </select>
            </label>
          </div>
          <div class="custom-dim-row">
            <label class="field-label" style="font-size:0.78rem;"><span id="print-spacing-label">Dot spacing</span>
              <input id="print-spacing" class="text-input text-input-sm" type="number" step="any" min="0" required value="18" aria-describedby="print-conversion" />
            </label>
            <label class="field-label" style="font-size:0.78rem;">Unit
              <select id="print-unit" class="text-input text-input-sm">
                <option value="mm">mm</option>
                <option value="cm">cm</option>
                <option value="in">inches</option>
              </select>
            </label>
          </div>
          <p id="print-conversion" class="input-helper" role="status"></p>
          <button type="button" id="print-download-svg" class="btn btn-primary btn-sm">Download Printable SVG Sheet</button>
          <p class="input-helper">Includes a 50 mm calibration bar. Scaled for hand drawing on paper — CNC/embroidery tolerances are not guaranteed.</p>
        </div>
      </aside>
    </div>

    <div class="collection-header">
      <div>
        <h3 class="trad-subhead">Traditional Dot-Grid Families</h3>
        <p class="collection-notice">Explore straight, diamond staggered, triangular offset, and radial polar dot scaffolds independently.</p>
      </div>
    </div>
    <div id="trad-dotgrids" class="four-grid"></div>

    <div class="collection-header">
      <div>
        <h3 class="trad-subhead">Attributed Ornamental Motif Library</h3>
        <p class="collection-notice">Reusable decorative vector elements distinct from mathematically generated kolam structures and sacred ritual diagrams.</p>
      </div>
    </div>
    <div id="trad-motifs" class="motif-grid"></div>

    <div class="collection-header">
      <div>
        <h3 class="trad-subhead">Cultural Knowledge Library &amp; Language Scope</h3>
        <p class="collection-notice">Concise cited notes. UI localization currently covers verified English &amp; Kannada; encoding supports 5 scripts separately from UI translation.</p>
      </div>
    </div>
    <div id="trad-knowledge" class="four-grid"></div>

    <div class="collection-header">
      <div>
        <h3 class="trad-subhead">Curated Inspiration Collections</h3>
        <p class="collection-notice">Contemporary inspired compositions you can open straight inside Create — clearly distinguished from documented traditional forms.</p>
      </div>
    </div>
    <div id="trad-collections" class="four-grid"></div>
  `;

  const familyBar = section.querySelector<HTMLDivElement>('#trad-family-bar')!;
  const titleEl = section.querySelector<HTMLHeadingElement>('#trad-active-title')!;
  const badgeEl = section.querySelector<HTMLParagraphElement>('#trad-auth-badge')!;
  const sliderEl = section.querySelector<HTMLInputElement>('#trad-param-slider')!;
  const svgEl = section.querySelector<SVGSVGElement>('#trad-svg')!;
  const guidesCb = section.querySelector<HTMLInputElement>('#trad-guides')!;
  const summaryEl = section.querySelector<HTMLParagraphElement>('#trad-summary')!;
  const constructionEl = section.querySelector<HTMLParagraphElement>('#trad-construction')!;
  const checksEl = section.querySelector<HTMLUListElement>('#trad-checks')!;
  const citationsEl = section.querySelector<HTMLUListElement>('#trad-citations')!;
  const tutPrev = section.querySelector<HTMLButtonElement>('#trad-tut-prev')!;
  const tutPlay = section.querySelector<HTMLButtonElement>('#trad-tut-play')!;
  const tutNext = section.querySelector<HTMLButtonElement>('#trad-tut-next')!;
  const tutFull = section.querySelector<HTMLButtonElement>('#trad-tut-full')!;
  const tutStatus = section.querySelector<HTMLParagraphElement>('#trad-tut-status')!;
  const paperSel = section.querySelector<HTMLSelectElement>('#print-paper')!;
  const modeSel = section.querySelector<HTMLSelectElement>('#print-mode')!;
  const spacingInp = section.querySelector<HTMLInputElement>('#print-spacing')!;
  const spacingLabel = section.querySelector<HTMLSpanElement>('#print-spacing-label')!;
  const unitSel = section.querySelector<HTMLSelectElement>('#print-unit')!;
  const convEl = section.querySelector<HTMLParagraphElement>('#print-conversion')!;
  const printBtn = section.querySelector<HTMLButtonElement>('#print-download-svg')!;

  let activeFamily: TraditionFamilyId = 'tamil-sikku';
  let activePattern: TraditionalPattern = buildPatternForFamily(activeFamily, 5);
  let stepLimit: number | null = null;
  let tutTimer: number | null = null;

  function stopTutorial(): void {
    if (tutTimer !== null) {
      window.clearInterval(tutTimer);
      tutTimer = null;
    }
    tutPlay.textContent = 'Step Tutorial';
  }

  function printOptions(): PrintGuideOptions {
    return {
      paper: paperSel.value as PaperSize,
      spacingValue: spacingInp.valueAsNumber,
      unit: unitSel.value as LengthUnit,
      mode: modeSel.value as PrintSheetMode,
    };
  }

  function updateConversion(): void {
    const opts = printOptions();
    const valid = Number.isFinite(opts.spacingValue) && opts.spacingValue > 0;
    printBtn.disabled = !valid;
    spacingLabel.textContent = printSpacingLabel(activePattern);
    if (!valid) {
      convEl.textContent = 'Enter a spacing greater than zero.';
      return;
    }
    const layout = computePrintLayout(activePattern, opts);
    const mm = layout.effectiveSpacingMm;
    const message = `Printed spacing ≈ ${mm.toFixed(2)} mm · ${fromMillimetres(mm, 'cm').toFixed(2)} cm · ${fromMillimetres(mm, 'in').toFixed(2)} in.` +
      (layout.limited ? ' Spacing is limited to 5–40 mm before fitting.' : '') +
      (layout.scaledToFit ? ' Reduced to fit the paper.' : '');
    if (convEl.textContent !== message) convEl.textContent = message;
  }

  function renderActive(): void {
    const info = REGIONAL_TRADITIONS.find((t) => t.id === activeFamily)!;
    activePattern = buildPatternForFamily(activeFamily, Number(sliderEl.value));
    updateConversion();
    titleEl.textContent = activePattern.title;
    badgeEl.textContent = info.authenticityLabel;
    summaryEl.textContent = info.summary;
    constructionEl.textContent = info.constructionNote;

    checksEl.innerHTML = '';
    for (const c of activePattern.checks) {
      const li = document.createElement('li');
      li.className = c.passed ? 'trad-check is-pass' : 'trad-check is-warn';
      const strong = document.createElement('strong');
      strong.textContent = `${c.passed ? 'PASS' : 'INFO'} · ${c.label}: `;
      li.append(strong, document.createTextNode(c.detail));
      checksEl.append(li);
    }

    citationsEl.innerHTML = '';
    for (const cit of info.citations) {
      const li = document.createElement('li');
      li.textContent = cit;
      citationsEl.append(li);
    }

    familyBar.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      const on = b.dataset.trad === activeFamily;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });

    renderTraditionalSvg(svgEl, activePattern, stepLimit, guidesCb.checked);
    tutStatus.textContent =
      stepLimit === null
        ? `Showing complete pattern (${activePattern.tutorialSteps.length} construction steps available).`
        : `Tutorial step ${stepLimit} of ${activePattern.tutorialSteps.length} (active segment highlighted in teal).`;
  }

  for (const t of REGIONAL_TRADITIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.trad = t.id;
    btn.className = 'seg-btn seg-btn-compact';
    btn.textContent = t.shortLabel;
    btn.addEventListener('click', () => {
      stopTutorial();
      activeFamily = t.id;
      stepLimit = null;
      renderActive();
    });
    familyBar.append(btn);
  }

  sliderEl.addEventListener('input', () => {
    stopTutorial();
    stepLimit = null;
    renderActive();
  });
  guidesCb.addEventListener('change', renderActive);

  tutPrev.addEventListener('click', () => {
    stopTutorial();
    const cur = stepLimit ?? activePattern.tutorialSteps.length;
    stepLimit = Math.max(0, cur - 1);
    renderActive();
  });
  tutNext.addEventListener('click', () => {
    stopTutorial();
    const cur = stepLimit ?? 0;
    stepLimit = Math.min(activePattern.tutorialSteps.length, cur + 1);
    renderActive();
  });
  tutFull.addEventListener('click', () => {
    stopTutorial();
    stepLimit = null;
    renderActive();
  });
  tutPlay.addEventListener('click', () => {
    if (tutTimer !== null) {
      stopTutorial();
      return;
    }
    stepLimit = 0;
    tutPlay.textContent = 'Pause Tutorial';
    renderActive();
    tutTimer = window.setInterval(() => {
      const next = (stepLimit ?? 0) + 1;
      if (next > activePattern.tutorialSteps.length) {
        stopTutorial();
        stepLimit = null;
        renderActive();
        return;
      }
      stepLimit = next;
      renderActive();
    }, 320);
  });

  spacingInp.addEventListener('input', updateConversion);
  unitSel.addEventListener('change', updateConversion);
  paperSel.addEventListener('change', updateConversion);
  printBtn.addEventListener('click', () => {
    const svg = buildPrintableGuideSvg(activePattern, printOptions());
    triggerDownload(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      `kolam-guide-${activePattern.family}-${paperSel.value}.svg`,
    );
    callbacks.onNotify('Printable drawing guide SVG downloaded.');
  });

  // Dot-grid gallery
  const dotGridWrap = section.querySelector<HTMLDivElement>('#trad-dotgrids')!;
  const gridSamples: TraditionalDotGrid[] = [
    buildNerPulliGrid(5, 5),
    buildDiamondIduPulliGrid(5),
    buildStaggeredHexGrid(5, 5),
    buildRadialRingGrid(3, 8),
  ];
  for (const g of gridSamples) {
    const card = document.createElement('article');
    card.className = 'learn-card';
    const h = document.createElement('h4');
    h.textContent = g.label;
    h.style.margin = '0';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('edu-mini-svg');
    renderDotGridPreview(svg, g);
    const p = document.createElement('p');
    p.textContent = g.note;
    card.append(h, svg, p);
    dotGridWrap.append(card);
  }

  // Motif library
  const motifWrap = section.querySelector<HTMLDivElement>('#trad-motifs')!;
  for (const m of MOTIF_LIBRARY) {
    const card = document.createElement('article');
    card.className = 'motif-card';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', m.viewBox);
    svg.classList.add('motif-svg');
    svg.innerHTML = m.svgBody;
    const h = document.createElement('strong');
    h.textContent = m.name;
    const attr = document.createElement('p');
    attr.className = 'input-helper';
    attr.textContent = `${m.category} · ${m.attribution}`;
    card.append(svg, h, attr);
    motifWrap.append(card);
  }

  // Knowledge library
  const knowWrap = section.querySelector<HTMLDivElement>('#trad-knowledge')!;
  for (const art of KNOWLEDGE_LIBRARY) {
    const card = document.createElement('article');
    card.className = 'learn-card';
    const h = document.createElement('h4');
    h.style.margin = '0';
    h.textContent = art.title;
    const p = document.createElement('p');
    p.textContent = art.body;
    const cite = document.createElement('p');
    cite.className = 'edu-readout';
    cite.textContent = `Source: ${art.citations}`;
    card.append(h, p, cite);
    knowWrap.append(card);
  }

  // Curated collections
  const colWrap = section.querySelector<HTMLDivElement>('#trad-collections')!;
  for (const col of INSPIRATION_COLLECTIONS) {
    const card = document.createElement('article');
    card.className = 'learn-card';
    const h = document.createElement('h4');
    h.style.margin = '0';
    h.textContent = col.title;
    const badge = document.createElement('span');
    badge.className = 'metric-chip';
    badge.textContent = col.label;
    const p = document.createElement('p');
    p.textContent = col.context;
    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'btn btn-secondary btn-sm';
    openBtn.textContent = 'Open in Create';
    openBtn.addEventListener('click', () => callbacks.onOpenPreset(decodeShareHash(col.hash)));
    card.append(h, badge, p, openBtn);
    colWrap.append(card);
  }

  renderActive();
  return section;
}
