import { generateCombinedKolam, generateKolam, type ShareState } from '../core';
import { drawKolamToCanvas, getMaterial, getSurface, triggerDownload } from '../render';
import {
  deleteCreation,
  duplicateCreation,
  exportCollectionJson,
  importCollectionJson,
  loadCollection,
  renameCreation,
  toggleFavoriteCreation,
  type SavedCreation,
} from './storage';

export interface CollectionViewCallbacks {
  readonly onOpen: (state: ShareState) => void;
  readonly onPresent: (state: ShareState) => void;
  readonly onNotify: (message: string) => void;
}

export interface CollectionViewHandle {
  readonly element: HTMLElement;
  readonly refresh: () => void;
}

export function createCollectionView(callbacks: CollectionViewCallbacks): CollectionViewHandle {
  const section = document.createElement('section');
  section.className = 'collection-view';
  section.id = 'collection-panel';
  section.setAttribute('aria-label', 'Local artistic collection');
  section.hidden = true;

  section.innerHTML = `
    <div class="collection-header">
      <div>
        <h2 class="collection-title">Your Collection</h2>
        <p class="collection-notice">
          Stored privately inside this browser using compact versioned creation specs (no account or cloud upload). Clearing browser site data will remove saved items — export a JSON backup anytime.
        </p>
      </div>
      <div class="collection-toolbar">
        <label for="collection-search" class="sr-only">Filter saved creations</label>
        <input id="collection-search" class="text-input collection-search" type="text" placeholder="Search saved…" autocomplete="off" />
        <button type="button" id="collection-fav-filter" class="btn btn-secondary btn-sm" aria-pressed="false">★ Favourites</button>
        <button type="button" id="collection-export-btn" class="btn btn-secondary btn-sm">Export JSON</button>
        <label class="btn btn-secondary btn-sm collection-import-label">
          Import JSON
          <input id="collection-import-input" type="file" accept="application/json,.json" class="sr-only" />
        </label>
      </div>
    </div>
    <p id="collection-warning" class="symmetry-note" hidden></p>
    <div id="collection-grid" class="collection-grid"></div>
    <div id="collection-empty" class="collection-empty" hidden>
      <p class="collection-empty-title">No saved creations yet</p>
      <p>Create kolam-inspired name art in <strong>Create</strong> and choose <strong>Save to collection</strong> to keep it here.</p>
    </div>
  `;

  const searchInput = section.querySelector<HTMLInputElement>('#collection-search')!;
  const favBtn = section.querySelector<HTMLButtonElement>('#collection-fav-filter')!;
  const exportBtn = section.querySelector<HTMLButtonElement>('#collection-export-btn')!;
  const importInput = section.querySelector<HTMLInputElement>('#collection-import-input')!;
  const warningEl = section.querySelector<HTMLParagraphElement>('#collection-warning')!;
  const gridEl = section.querySelector<HTMLDivElement>('#collection-grid')!;
  const emptyEl = section.querySelector<HTMLDivElement>('#collection-empty')!;

  let onlyFavorites = false;

  function renderThumbnail(canvas: HTMLCanvasElement, state: ShareState): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const res = state.combineMode
      ? generateCombinedKolam(state.name, state.partnerName, {
          symmetryMode: state.symmetryMode,
          oneLine: state.oneLine,
        })
      : generateKolam(state.name, {
          symmetryMode: state.symmetryMode,
          oneLine: state.oneLine,
        });
    if (!res.ok) return;
    drawKolamToCanvas(
      ctx,
      res.pattern,
      {
        border: state.border,
        theme: state.theme,
        aspect: '1:1',
        colorLoops: state.colorLoops,
        showDots: state.showDots,
        showMirrors: false,
        showCaption: false,
        material: state.material,
        surface: state.surface,
        particleDensity: 0.6,
        quality: 'low',
      },
      1,
      canvas.width,
      canvas.height,
    );
  }

  function makeCard(item: SavedCreation): HTMLElement {
    const card = document.createElement('article');
    card.className = 'collection-card';

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'collection-thumb-wrap';
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 240;
    canvas.className = 'collection-thumb';
    canvas.setAttribute('aria-label', `Preview of ${item.title}`);
    thumbWrap.append(canvas);
    renderThumbnail(canvas, item.state);

    const body = document.createElement('div');
    body.className = 'collection-card-body';

    const titleRow = document.createElement('div');
    titleRow.className = 'collection-card-title-row';
    const titleEl = document.createElement('h3');
    titleEl.className = 'collection-card-title';
    titleEl.textContent = item.title;

    const favToggle = document.createElement('button');
    favToggle.type = 'button';
    favToggle.className = item.favorite ? 'icon-star is-fav' : 'icon-star';
    favToggle.setAttribute('aria-label', item.favorite ? 'Remove from favourites' : 'Mark as favourite');
    favToggle.setAttribute('aria-pressed', String(item.favorite));
    favToggle.textContent = item.favorite ? '★' : '☆';
    favToggle.addEventListener('click', () => {
      const res = toggleFavoriteCreation(item.id);
      if (!res.ok) callbacks.onNotify(res.error);
      refresh();
    });
    titleRow.append(titleEl, favToggle);

    const meta = document.createElement('p');
    meta.className = 'collection-card-meta';
    const mat = getMaterial(item.state.material).shortName;
    const surf = getSurface(item.state.surface).shortName;
    meta.textContent = `${mat} · ${surf} · ${item.state.oneLine ? '1-line' : item.state.symmetryMode.toUpperCase()}`;

    const actions = document.createElement('div');
    actions.className = 'collection-card-actions';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'btn btn-primary btn-sm';
    openBtn.textContent = 'Open';
    openBtn.addEventListener('click', () => callbacks.onOpen(item.state));

    const presentBtn = document.createElement('button');
    presentBtn.type = 'button';
    presentBtn.className = 'btn btn-secondary btn-sm';
    presentBtn.textContent = 'Present';
    presentBtn.addEventListener('click', () => callbacks.onPresent(item.state));

    const renameBtn = document.createElement('button');
    renameBtn.type = 'button';
    renameBtn.className = 'btn btn-secondary btn-sm';
    renameBtn.textContent = 'Rename';
    renameBtn.addEventListener('click', () => {
      const input = window.prompt('Rename creation:', item.title);
      if (input === null) return;
      const res = renameCreation(item.id, input);
      if (!res.ok) callbacks.onNotify(res.error);
      else callbacks.onNotify('Renamed creation.');
      refresh();
    });

    const dupBtn = document.createElement('button');
    dupBtn.type = 'button';
    dupBtn.className = 'btn btn-secondary btn-sm';
    dupBtn.textContent = 'Duplicate';
    dupBtn.addEventListener('click', () => {
      const res = duplicateCreation(item.id);
      if (!res.ok) callbacks.onNotify(res.error);
      else callbacks.onNotify('Duplicated creation.');
      refresh();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-secondary btn-sm';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => {
      const res = deleteCreation(item.id);
      if (!res.ok) callbacks.onNotify(res.error);
      else callbacks.onNotify('Deleted from collection.');
      refresh();
    });

    actions.append(openBtn, presentBtn, renameBtn, dupBtn, delBtn);
    body.append(titleRow, meta, actions);
    card.append(thumbWrap, body);
    return card;
  }

  function refresh(): void {
    const { items, warning } = loadCollection();
    if (warning) {
      warningEl.textContent = warning;
      warningEl.hidden = false;
    } else {
      warningEl.hidden = true;
    }

    const q = searchInput.value.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (onlyFavorites && !item.favorite) return false;
      if (q && !item.title.toLowerCase().includes(q) && !item.state.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    gridEl.innerHTML = '';
    for (const item of filtered) {
      gridEl.append(makeCard(item));
    }

    const hasAny = filtered.length > 0;
    gridEl.hidden = !hasAny;
    emptyEl.hidden = hasAny;
    exportBtn.disabled = items.length === 0;
  }

  searchInput.addEventListener('input', refresh);
  favBtn.addEventListener('click', () => {
    onlyFavorites = !onlyFavorites;
    favBtn.classList.toggle('is-active', onlyFavorites);
    favBtn.setAttribute('aria-pressed', String(onlyFavorites));
    refresh();
  });

  exportBtn.addEventListener('click', () => {
    const { items } = loadCollection();
    if (items.length === 0) return;
    const json = exportCollectionJson(items);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerDownload(blob, 'kolam-writer-collection.json');
    callbacks.onNotify(`Exported ${items.length} ${items.length === 1 ? 'creation' : 'creations'} to JSON.`);
  });

  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    importInput.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importCollectionJson(text);
      if (!res.ok) callbacks.onNotify(res.error);
      else callbacks.onNotify(`Imported ${res.data.added} ${res.data.added === 1 ? 'creation' : 'creations'}.`);
      refresh();
    } catch {
      callbacks.onNotify('Failed to read the selected JSON file.');
    }
  });

  return { element: section, refresh };
}
