import {
  decodeShareHash,
  encodeShareHash,
  truncateGraphemes,
  type ShareState,
} from '../core';

export const COLLECTION_STORAGE_KEY = 'kolam-writer-collection-v1';
export const COLLECTION_SCHEMA_VERSION = 1;
export const MAX_COLLECTION_ITEMS = 120;
export const MAX_IMPORT_BYTES = 512_000;

export interface SavedCreation {
  readonly id: string;
  readonly title: string;
  readonly favorite: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly state: ShareState;
}

export interface CollectionSnapshot {
  readonly schemaVersion: number;
  readonly items: readonly SavedCreation[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export type CollectionResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string };

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function makeId(): string {
  const rand = Math.floor(Math.random() * 0xfffff).toString(36);
  return `kw-${Date.now().toString(36)}-${rand}`;
}

export function deriveCreationTitle(state: ShareState): string {
  const base = state.combineMode
    ? [state.name.trim(), state.partnerName.trim()].filter(Boolean).join(' + ')
    : state.name.trim();
  const title = base || 'Untitled Kolam';
  return truncateGraphemes(title, 60);
}

/**
 * Normalize & validate an untrusted ShareState payload by round-tripping through the
 * strict share-hash decoder, preventing unexpected keys or oversized strings.
 */
function sanitizeShareState(raw: unknown): ShareState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  try {
    const candidate: ShareState = {
      name: typeof obj.name === 'string' ? obj.name : '',
      partnerName: typeof obj.partnerName === 'string' ? obj.partnerName : '',
      combineMode: Boolean(obj.combineMode),
      symmetric: typeof obj.symmetric === 'boolean' ? obj.symmetric : true,
      symmetryMode: typeof obj.symmetryMode === 'string' ? (obj.symmetryMode as ShareState['symmetryMode']) : 'd2',
      oneLine: Boolean(obj.oneLine),
      border: typeof obj.border === 'string' ? (obj.border as ShareState['border']) : 'lotus',
      theme: typeof obj.theme === 'string' ? (obj.theme as ShareState['theme']) : 'rice-red',
      aspect: typeof obj.aspect === 'string' ? (obj.aspect as ShareState['aspect']) : '1:1',
      occasion: typeof obj.occasion === 'string' ? obj.occasion : '',
      lang: obj.lang === 'kn' ? 'kn' : 'en',
      colorLoops: Boolean(obj.colorLoops),
      showDots: typeof obj.showDots === 'boolean' ? obj.showDots : true,
      showMirrors: Boolean(obj.showMirrors),
      showCaption: typeof obj.showCaption === 'boolean' ? obj.showCaption : true,
      speed: typeof obj.speed === 'number' ? obj.speed : 1,
      material: typeof obj.material === 'string' ? (obj.material as ShareState['material']) : undefined,
      surface: typeof obj.surface === 'string' ? (obj.surface as ShareState['surface']) : undefined,
      particleDensity: typeof obj.particleDensity === 'number' ? obj.particleDensity : undefined,
      quality: typeof obj.quality === 'string' ? (obj.quality as ShareState['quality']) : undefined,
      animationStyle: typeof obj.animationStyle === 'string' ? (obj.animationStyle as ShareState['animationStyle']) : undefined,
      captionPosition: typeof obj.captionPosition === 'string' ? (obj.captionPosition as ShareState['captionPosition']) : undefined,
      typography: typeof obj.typography === 'string' ? (obj.typography as ShareState['typography']) : undefined,
      sender: typeof obj.sender === 'string' ? obj.sender : undefined,
      message: typeof obj.message === 'string' ? obj.message : undefined,
      customWidth: typeof obj.customWidth === 'number' ? obj.customWidth : undefined,
      customHeight: typeof obj.customHeight === 'number' ? obj.customHeight : undefined,
      soundPreset: typeof obj.soundPreset === 'string' ? (obj.soundPreset as ShareState['soundPreset']) : undefined,
      presentMode: false,
    };
    return decodeShareHash(`#${encodeShareHash(candidate)}`);
  } catch {
    return null;
  }
}

function sanitizeCreation(raw: unknown): SavedCreation | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const state = sanitizeShareState(obj.state);
  if (!state) return null;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : makeId();
  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? truncateGraphemes(obj.title.trim(), 60)
      : deriveCreationTitle(state);
  const nowIso = new Date().toISOString();
  const createdAt = typeof obj.createdAt === 'string' ? obj.createdAt.slice(0, 40) : nowIso;
  const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt.slice(0, 40) : createdAt;
  return {
    id,
    title,
    favorite: Boolean(obj.favorite),
    createdAt,
    updatedAt,
    state,
  };
}

export function loadCollection(
  storage: StorageLike | null = getDefaultStorage(),
): { items: SavedCreation[]; warning?: string } {
  if (!storage) {
    return { items: [], warning: 'Local storage is unavailable in this browser context.' };
  }
  let raw: string | null;
  try {
    raw = storage.getItem(COLLECTION_STORAGE_KEY);
  } catch {
    return { items: [], warning: 'Local storage access was blocked by browser privacy settings.' };
  }
  if (!raw) return { items: [] };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return { items: [], warning: 'Saved collection data was unreadable and has been reset safely.' };
    }
    const list = Array.isArray((parsed as { items?: unknown }).items)
      ? (parsed as { items: unknown[] }).items
      : [];
    const items: SavedCreation[] = [];
    for (const entry of list) {
      const clean = sanitizeCreation(entry);
      if (clean && items.length < MAX_COLLECTION_ITEMS) items.push(clean);
    }
    if (list.length > 0 && items.length === 0) {
      return { items: [], warning: 'Saved collection entries were corrupted and skipped.' };
    }
    return { items };
  } catch {
    return { items: [], warning: 'Saved collection JSON was corrupted and could not be loaded.' };
  }
}

export function persistCollection(
  items: readonly SavedCreation[],
  storage: StorageLike | null = getDefaultStorage(),
): CollectionResult<void> {
  if (!storage) {
    return { ok: false, error: 'Browser local storage is unavailable.' };
  }
  const payload: CollectionSnapshot = {
    schemaVersion: COLLECTION_SCHEMA_VERSION,
    items: items.slice(0, MAX_COLLECTION_ITEMS),
  };
  try {
    storage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, data: undefined };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    const isQuota = /quota/i.test(msg) || (err as { name?: string } | null)?.name === 'QuotaExceededError';
    return {
      ok: false,
      error: isQuota
        ? 'Storage quota reached. Export your collection and remove older items to free space.'
        : 'Could not save to browser storage.',
    };
  }
}

export function saveCreation(
  state: ShareState,
  title?: string,
  storage: StorageLike | null = getDefaultStorage(),
): CollectionResult<SavedCreation> {
  const { items } = loadCollection(storage);
  if (items.length >= MAX_COLLECTION_ITEMS) {
    return {
      ok: false,
      error: `Collection limit reached (${MAX_COLLECTION_ITEMS} items). Export or delete older items first.`,
    };
  }
  const now = new Date().toISOString();
  const cleanState = sanitizeShareState({ ...state, presentMode: false }) ?? state;
  const entry: SavedCreation = {
    id: makeId(),
    title: truncateGraphemes((title ?? '').trim() || deriveCreationTitle(cleanState), 60),
    favorite: false,
    createdAt: now,
    updatedAt: now,
    state: cleanState,
  };
  const saved = persistCollection([entry, ...items], storage);
  if (!saved.ok) return saved;
  return { ok: true, data: entry };
}

export function renameCreation(
  id: string,
  newTitle: string,
  storage: StorageLike | null = getDefaultStorage(),
): CollectionResult<SavedCreation[]> {
  const trimmed = truncateGraphemes(newTitle.trim(), 60);
  if (!trimmed) return { ok: false, error: 'Title cannot be empty.' };
  const { items } = loadCollection(storage);
  let found = false;
  const next = items.map((item) => {
    if (item.id !== id) return item;
    found = true;
    return { ...item, title: trimmed, updatedAt: new Date().toISOString() };
  });
  if (!found) return { ok: false, error: 'Creation not found.' };
  const res = persistCollection(next, storage);
  if (!res.ok) return res;
  return { ok: true, data: next };
}

export function toggleFavoriteCreation(
  id: string,
  storage: StorageLike | null = getDefaultStorage(),
): CollectionResult<SavedCreation[]> {
  const { items } = loadCollection(storage);
  const next = items.map((item) =>
    item.id === id ? { ...item, favorite: !item.favorite, updatedAt: new Date().toISOString() } : item,
  );
  const res = persistCollection(next, storage);
  if (!res.ok) return res;
  return { ok: true, data: next };
}

export function duplicateCreation(
  id: string,
  storage: StorageLike | null = getDefaultStorage(),
): CollectionResult<SavedCreation> {
  const { items } = loadCollection(storage);
  const original = items.find((i) => i.id === id);
  if (!original) return { ok: false, error: 'Creation not found.' };
  return saveCreation(original.state, `${original.title} (Copy)`, storage);
}

export function deleteCreation(
  id: string,
  storage: StorageLike | null = getDefaultStorage(),
): CollectionResult<SavedCreation[]> {
  const { items } = loadCollection(storage);
  const next = items.filter((item) => item.id !== id);
  const res = persistCollection(next, storage);
  if (!res.ok) return res;
  return { ok: true, data: next };
}

export function exportCollectionJson(items: readonly SavedCreation[]): string {
  const snapshot: CollectionSnapshot = {
    schemaVersion: COLLECTION_SCHEMA_VERSION,
    items,
  };
  return JSON.stringify(snapshot, null, 2);
}

export function importCollectionJson(
  rawJson: string,
  storage: StorageLike | null = getDefaultStorage(),
): CollectionResult<{ added: number; total: number }> {
  if (rawJson.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'Import file is too large (max 500 KB).' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Selected file is not valid JSON.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Invalid collection file format.' };
  }
  const obj = parsed as { schemaVersion?: unknown; items?: unknown };
  const rawList = Array.isArray(obj.items) ? obj.items : null;
  if (!rawList) {
    return { ok: false, error: 'Collection file is missing an "items" array.' };
  }
  const { items: existing } = loadCollection(storage);
  const seenHashes = new Set(existing.map((i) => `${i.title}|${encodeShareHash(i.state)}`));
  const additions: SavedCreation[] = [];

  for (const entry of rawList) {
    if (existing.length + additions.length >= MAX_COLLECTION_ITEMS) break;
    const clean = sanitizeCreation(entry);
    if (!clean) continue;
    const sig = `${clean.title}|${encodeShareHash(clean.state)}`;
    if (seenHashes.has(sig)) continue;
    seenHashes.add(sig);
    additions.push({ ...clean, id: makeId() });
  }

  if (additions.length === 0) {
    return { ok: false, error: 'No new valid creations found in the imported file.' };
  }

  const merged = [...additions, ...existing];
  const saved = persistCollection(merged, storage);
  if (!saved.ok) return saved;
  return { ok: true, data: { added: additions.length, total: merged.length } };
}
