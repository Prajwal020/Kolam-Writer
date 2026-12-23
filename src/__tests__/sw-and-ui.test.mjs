import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';

function mockResponse(body, status = 200, type = 'basic') {
  return {
    ok: status >= 200 && status < 300,
    status,
    type,
    body,
    clone: () => mockResponse(body, status, type),
  };
}

function createSwHarness(fetchImpl) {
  const stores = new Map();
  const listeners = new Map();
  const deletedCaches = [];

  const getStore = (name) => {
    let s = stores.get(name);
    if (!s) {
      s = new Map();
      stores.set(name, s);
    }
    return s;
  };

  const caches = {
    async open(name) {
      const store = getStore(name);
      return {
        async addAll(items) {
          for (const item of items) {
            store.set(item, mockResponse(`precached:${item}`));
          }
        },
        async put(req, res) {
          store.set(typeof req === 'string' ? req : req.url, res);
        },
        async match(req) {
          return store.get(typeof req === 'string' ? req : req.url) ?? undefined;
        },
      };
    },
    async keys() {
      return Array.from(stores.keys());
    },
    async delete(name) {
      deletedCaches.push(name);
      return stores.delete(name);
    },
    async match(req) {
      const key = typeof req === 'string' ? req : req.url;
      for (const store of stores.values()) {
        if (store.has(key)) return store.get(key);
      }
      return undefined;
    },
  };

  const rawSw = readFileSync(join(process.cwd(), 'public', 'sw.js'), 'utf8')
    .replace("'__PRECACHE_VERSION__'", '"kolam-writer-vnext"');

  vm.runInNewContext(
    rawSw,
    {
      URL,
      caches,
      fetch: fetchImpl,
      self: {
        location: { origin: 'https://prajwal020.github.io' },
        addEventListener(type, fn) {
          listeners.set(type, fn);
        },
        skipWaiting: async () => {},
        clients: { claim: async () => {} },
      },
    },
    { filename: 'public/sw.js' },
  );

  const dispatch = async (type, extra = {}) => {
    const waitPromises = [];
    let responded;
    const ev = {
      ...extra,
      waitUntil(p) {
        waitPromises.push(p);
      },
      respondWith(p) {
        responded = p;
      },
    };
    const handler = listeners.get(type);
    if (!handler) throw new Error(`Missing SW listener: ${type}`);
    handler(ev);
    const response = responded ? await responded : undefined;
    await Promise.all(waitPromises);
    return response;
  };

  return { stores, deletedCaches, dispatch };
}

describe('Phase 2 service worker isolation & UI regression checks', () => {
  it('deletes only obsolete kolam-writer-* caches on activate, preserving sibling app caches', async () => {
    const sw = createSwHarness(async () => mockResponse('ok'));
    sw.stores.set('kolam-writer-old-123', new Map());
    sw.stores.set('other-app-cache-v1', new Map([['https://prajwal020.github.io/assets/app.js', mockResponse('other')]]));
    sw.stores.set('workbox-precache-v2', new Map());
    sw.stores.set('kolam-writer-fonts-v1', new Map());

    await sw.dispatch('install');
    await sw.dispatch('activate');

    expect(sw.deletedCaches).toEqual(['kolam-writer-old-123']);
    expect(sw.stores.has('other-app-cache-v1')).toBe(true);
    expect(sw.stores.has('workbox-precache-v2')).toBe(true);
    expect(sw.stores.has('kolam-writer-fonts-v1')).toBe(true);
    expect(sw.stores.has('kolam-writer-vnext')).toBe(true);
  });

  it('never caches HTTP 404/500 responses and never reads sibling app caches on same-origin fetch', async () => {
    const sw = createSwHarness(async (req) => {
      if (req.url.includes('missing.js')) return mockResponse('not found', 404);
      if (req.mode === 'navigate') return mockResponse('server error', 500);
      return mockResponse('ok', 200);
    });
    await sw.dispatch('install');
    await sw.dispatch('activate');

    const siblingUrl = 'https://prajwal020.github.io/Kolam-Writer/assets/missing.js';
    sw.stores.set('other-app-cache-v1', new Map([[siblingUrl, mockResponse('WRONG_APP_CODE', 200)]]));

    const missingRes = await sw.dispatch('fetch', {
      request: { method: 'GET', url: siblingUrl, mode: 'cors' },
    });
    expect(missingRes?.status).toBe(404);
    expect(sw.stores.get('kolam-writer-vnext')?.has(siblingUrl)).toBe(false);

    const navRes = await sw.dispatch('fetch', {
      request: { method: 'GET', url: 'https://prajwal020.github.io/Kolam-Writer/', mode: 'navigate' },
    });
    expect(navRes?.status).toBe(500);
    expect(sw.stores.get('kolam-writer-vnext')?.get('./index.html')?.body).toBe('precached:./index.html');
  });

  it('enforces global [hidden] CSS rule and WAI-ARIA tab/error wiring', () => {
    const css = readFileSync(join(process.cwd(), 'src', 'styles.css'), 'utf8');
    expect(css).toMatch(/\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/);

    const template = readFileSync(join(process.cwd(), 'src', 'app', 'template.ts'), 'utf8');
    expect(template).toContain('aria-controls="single-inputs"');
    expect(template).toContain('aria-controls="pair-inputs"');
    expect(template).toContain('role="tabpanel"');
    expect(template).toContain('id="symmetry-note"');
    expect(template.match(/aria-describedby="name-helper name-error"/g)?.length).toBe(3);

    const controls = readFileSync(join(process.cwd(), 'src', 'app', 'controls.ts'), 'utf8');
    expect(controls).toContain("setAttribute('aria-invalid', 'true')");
    expect(controls).toContain('isContentEditable');
    expect(controls).not.toContain('innerHTML = `${');
  });
});
