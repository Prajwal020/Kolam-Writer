import {
  decodeKolamGrid,
  decodeShareHash,
  extractSpecFromSvg,
  generateCombinedKolam,
  generateKolam,
  parsePatternSpec,
  type DecodeGridResult,
  type MirrorFlip,
  type MirrorGrid,
  type SymmetryMode,
} from '../core';

export interface DecodeViewCallbacks {
  readonly getActivePattern: () => {
    grid: MirrorGrid;
    baseGrid: MirrorGrid;
    symmetryMode: SymmetryMode;
    oneLine: boolean;
    flips: readonly MirrorFlip[];
  } | null;
  readonly onNotify: (msg: string) => void;
}

export interface DecodeViewHandle {
  readonly element: HTMLElement;
  readonly inspectGrid: (grid: MirrorGrid, mode: SymmetryMode, flips?: readonly MirrorFlip[]) => void;
}

export function createDecodeView(callbacks: DecodeViewCallbacks): DecodeViewHandle {
  const section = document.createElement('section');
  section.className = 'decode-view';
  section.id = 'decode-panel';
  section.setAttribute('aria-label', 'Kolam Writer pattern decoder');
  section.hidden = true;

  section.innerHTML = `
    <div class="collection-header">
      <div>
        <h2 class="collection-title">Kolam Decoder</h2>
        <p class="collection-notice">
          Reconstructs encoded names from valid Kolam Writer mirror grids, portable JSON specs, compatible share links, or SVGs containing embedded <code>&lt;metadata id="kw-spec"&gt;</code>. <strong>Honest scope:</strong> arbitrary photographs or unrelated traditional kolam art cannot be decoded into names. One-line patterns require their base grid or flip history.
        </p>
      </div>
      <div class="lang-toggle" role="group" aria-label="Explanation depth">
        <button type="button" id="decode-mode-beginner" class="lang-btn is-active" aria-pressed="true">Beginner</button>
        <button type="button" id="decode-mode-advanced" class="lang-btn" aria-pressed="false">Advanced math</button>
      </div>
    </div>

    <div class="decode-grid">
      <div class="controls-panel">
        <div class="panel-section">
          <span class="section-label">Input Sources</span>
          <button type="button" id="decode-load-active" class="btn btn-primary btn-sm">Load current pattern from Create</button>
          <label for="decode-input" class="field-label">Paste share link (#hash), portable spec JSON, or SVG text</label>
          <textarea id="decode-input" class="text-input text-area" rows="5" placeholder="#n=KAVYA or {&quot;schemaVersion&quot;:&quot;kw-spec-v1&quot;,...}"></textarea>
          <div class="export-actions">
            <button type="button" id="decode-run-btn" class="btn btn-secondary btn-sm">Decode input</button>
            <label class="btn btn-secondary btn-sm collection-import-label">
              Import JSON / SVG
              <input id="decode-file-input" type="file" accept=".json,.svg,application/json,image/svg+xml" class="sr-only" />
            </label>
          </div>
          <label class="field-label" style="font-size:0.79rem;">Symmetry hint (used for raw grids)
            <select id="decode-sym-select" class="text-input text-input-sm">
              <option value="d2">D₂ (4-fold reflection)</option>
              <option value="c4">C₄ (4-fold rotational)</option>
              <option value="d4">D₄ (8-fold mandala)</option>
              <option value="none">Direct (no symmetry)</option>
            </select>
          </label>
        </div>
        <div class="panel-section">
          <span class="section-label">Try a Sample</span>
          <div class="chip-row">
            <button type="button" class="chip-btn" data-dsample="ADA">ADA (D₂)</button>
            <button type="button" class="chip-btn" data-dsample="ಕನ್ನಡ">ಕನ್ನಡ (D₂)</button>
            <button type="button" class="chip-btn" data-dsample="RAM+SITA">RAM + SITA (D₄)</button>
          </div>
        </div>
      </div>

      <div class="controls-panel" id="decode-result-panel">
        <span class="section-label">7-Step Decoding Trace</span>
        <div id="decode-summary" class="decode-summary">
          <p class="input-helper">Load a pattern, paste a share link/JSON spec, or pick a sample to trace every decoding step.</p>
        </div>
        <ol id="decode-steps" class="decode-steps"></ol>
      </div>
    </div>
  `;

  const beginnerBtn = section.querySelector<HTMLButtonElement>('#decode-mode-beginner')!;
  const advancedBtn = section.querySelector<HTMLButtonElement>('#decode-mode-advanced')!;
  const loadActiveBtn = section.querySelector<HTMLButtonElement>('#decode-load-active')!;
  const inputArea = section.querySelector<HTMLTextAreaElement>('#decode-input')!;
  const runBtn = section.querySelector<HTMLButtonElement>('#decode-run-btn')!;
  const fileInput = section.querySelector<HTMLInputElement>('#decode-file-input')!;
  const symSelect = section.querySelector<HTMLSelectElement>('#decode-sym-select')!;
  const summaryEl = section.querySelector<HTMLDivElement>('#decode-summary')!;
  const stepsEl = section.querySelector<HTMLOListElement>('#decode-steps')!;

  let advancedMode = false;
  let lastResult: DecodeGridResult | null = null;

  function renderResult(res: DecodeGridResult): void {
    lastResult = res;
    summaryEl.innerHTML = '';
    stepsEl.innerHTML = '';

    const box = document.createElement('div');
    if (res.ok) {
      box.className = 'decode-banner is-ok';
      const title = document.createElement('strong');
      title.textContent = `Decoded: ${res.normalizedName}`;
      const meta = document.createElement('span');
      meta.textContent = `Valid Kolam Writer v${res.encodingVersion} · ${res.scriptLabel} · ${res.headerBits.length} header + ${res.payloadBits.length} payload + ${res.paddingBits.length} zero-pad / ${res.capacity} slots${res.usedFlipsToInvert > 0 ? ` · inverted ${res.usedFlipsToInvert} one-line flips` : ''}`;
      box.append(title, meta);
    } else {
      box.className = 'decode-banner is-err';
      const title = document.createElement('strong');
      title.textContent = `Cannot decode (${res.code})`;
      const err = document.createElement('span');
      err.textContent = res.error;
      const hint = document.createElement('em');
      hint.textContent = res.hint;
      box.append(title, err, hint);
    }
    summaryEl.append(box);

    for (const st of res.steps) {
      const li = document.createElement('li');
      li.className = st.ok ? 'decode-step is-ok' : 'decode-step is-err';
      const head = document.createElement('strong');
      head.textContent = `${st.step}. ${st.title}`;
      const body = document.createElement('p');
      body.textContent = advancedMode ? st.advanced : st.beginner;
      li.append(head, body);
      stepsEl.append(li);
    }
  }

  function inspectGrid(grid: MirrorGrid, mode: SymmetryMode, flips?: readonly MirrorFlip[]): void {
    symSelect.value = mode;
    const res = decodeKolamGrid(grid, mode, flips);
    renderResult(res);
  }

  function decodeFromText(raw: string): void {
    const text = raw.trim();
    if (!text) {
      callbacks.onNotify('Paste a share link, JSON spec, or SVG metadata first.');
      return;
    }

    // 1. Embedded SVG metadata
    if (text.startsWith('<svg') || text.includes('<metadata id="kw-spec"')) {
      const ext = extractSpecFromSvg(text);
      if (!ext.ok) {
        renderResult({
          ok: false,
          code: 'UNKNOWN_TAG',
          error: ext.error,
          hint: 'Export SVG with "Embed portable spec metadata" enabled, or paste a JSON spec.',
          steps: [],
        });
        return;
      }
      const sp = ext.spec;
      if (sp.baseGrid) {
        inspectGrid(sp.baseGrid, sp.symmetryMode);
      } else {
        inspectGrid(sp.grid, sp.symmetryMode, sp.oneLine ? sp.flips : undefined);
      }
      return;
    }

    // 2. Portable JSON pattern spec
    if (text.startsWith('{')) {
      const parsed = parsePatternSpec(text);
      if (!parsed.ok) {
        renderResult({
          ok: false,
          code: 'UNKNOWN_TAG',
          error: parsed.error,
          hint: 'Expected a valid kw-spec-v1 JSON object.',
          steps: [],
        });
        return;
      }
      const sp = parsed.spec;
      if (sp.baseGrid) {
        inspectGrid(sp.baseGrid, sp.symmetryMode);
      } else {
        inspectGrid(sp.grid, sp.symmetryMode, sp.oneLine ? sp.flips : undefined);
      }
      return;
    }

    // 3. Compatible URL or #hash share link
    const hashIdx = text.indexOf('#');
    const hashPart = hashIdx >= 0 ? text.slice(hashIdx) : text;
    if (hashPart.includes('n=') || hashPart.includes('b=')) {
      const st = decodeShareHash(hashPart);
      const gen = st.combineMode
        ? generateCombinedKolam(st.name, st.partnerName, {
            symmetryMode: st.symmetryMode,
            oneLine: st.oneLine,
          })
        : generateKolam(st.name, { symmetryMode: st.symmetryMode, oneLine: st.oneLine });
      if (!gen.ok) {
        renderResult({
          ok: false,
          code: 'UNKNOWN_TAG',
          error: gen.error,
          hint: 'Check that the shared link contains valid supported characters.',
          steps: [],
        });
        return;
      }
      inspectGrid(gen.pattern.grid, gen.pattern.symmetryMode, gen.pattern.flips);
      return;
    }

    renderResult({
      ok: false,
      code: 'UNKNOWN_TAG',
      error: 'Unrecognized decoder input format.',
      hint: 'Use a Kolam Writer share URL (#n=...), kw-spec-v1 JSON file, SVG with kw-spec metadata, or load a grid from Create/Studio.',
      steps: [],
    });
  }

  beginnerBtn.addEventListener('click', () => {
    advancedMode = false;
    beginnerBtn.classList.add('is-active');
    beginnerBtn.setAttribute('aria-pressed', 'true');
    advancedBtn.classList.remove('is-active');
    advancedBtn.setAttribute('aria-pressed', 'false');
    if (lastResult) renderResult(lastResult);
  });

  advancedBtn.addEventListener('click', () => {
    advancedMode = true;
    advancedBtn.classList.add('is-active');
    advancedBtn.setAttribute('aria-pressed', 'true');
    beginnerBtn.classList.remove('is-active');
    beginnerBtn.setAttribute('aria-pressed', 'false');
    if (lastResult) renderResult(lastResult);
  });

  loadActiveBtn.addEventListener('click', () => {
    const active = callbacks.getActivePattern();
    if (!active) {
      callbacks.onNotify('Generate a pattern in Create first.');
      return;
    }
    inspectGrid(active.grid, active.symmetryMode, active.oneLine ? active.flips : undefined);
  });

  runBtn.addEventListener('click', () => decodeFromText(inputArea.value));

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      inputArea.value = text.slice(0, 12000);
      decodeFromText(text);
    } catch {
      callbacks.onNotify('Could not read the selected file.');
    }
  });

  section.querySelectorAll<HTMLButtonElement>('[data-dsample]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tag = btn.dataset.dsample!;
      if (tag === 'RAM+SITA') {
        const res = generateCombinedKolam('RAM', 'SITA', { symmetryMode: 'd4' });
        if (res.ok) inspectGrid(res.pattern.baseGrid, 'd4');
      } else {
        const res = generateKolam(tag, { symmetryMode: 'd2' });
        if (res.ok) inspectGrid(res.pattern.baseGrid, 'd2');
      }
    });
  });

  return { element: section, inspectGrid };
}
