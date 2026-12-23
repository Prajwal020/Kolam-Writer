import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const distDir = join(process.cwd(), 'dist');
const requiredFiles = ['index.html', 'favicon.svg', 'manifest.webmanifest', 'sw.js'];

for (const file of requiredFiles) {
  const full = join(distDir, file);
  if (!existsSync(full)) {
    throw new Error(`Missing required dist file: ${file}`);
  }
}

const html = readFileSync(join(distDir, 'index.html'), 'utf8');
if (html.includes('/src/main.ts')) {
  throw new Error('dist/index.html still references raw /src/main.ts!');
}

const assetMatches = Array.from(html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)).map((m) => m[1]);
if (assetMatches.length < 2) {
  throw new Error(`Expected built JS and CSS assets in dist/index.html, found: ${assetMatches.join(', ')}`);
}
for (const rel of assetMatches) {
  if (!existsSync(join(distDir, rel))) {
    throw new Error(`Referenced asset missing in dist/: ${rel}`);
  }
}

// Verify Apple touch icon exists
const touchMatch = html.match(/rel="apple-touch-icon"[^>]*href="\.\/([^"]+)"/);
if (!touchMatch || !existsSync(join(distDir, touchMatch[1]))) {
  throw new Error('Missing apple-touch-icon referenced in dist/index.html.');
}

// Verify manifest icons (192 any, 512 any, 512 maskable PNGs; no SVG marked maskable)
const manifest = JSON.parse(readFileSync(join(distDir, 'manifest.webmanifest'), 'utf8'));
const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
const requiredPngIcons = [];

for (const icon of icons) {
  const rel = String(icon.src || '').replace(/^\.\//, '');
  if (!rel || !existsSync(join(distDir, rel))) {
    throw new Error(`Manifest icon missing in dist/: ${icon.src}`);
  }
  if (icon.type === 'image/svg+xml' && String(icon.purpose || '').includes('maskable')) {
    throw new Error('SVG icon should not be marked maskable.');
  }
  if (icon.type === 'image/png') {
    requiredPngIcons.push(`./${rel}`);
  }
}

const has192Any = icons.some((i) => i.type === 'image/png' && i.sizes === '192x192' && i.purpose === 'any');
const has512Any = icons.some((i) => i.type === 'image/png' && i.sizes === '512x512' && i.purpose === 'any');
const has512Maskable = icons.some(
  (i) => i.type === 'image/png' && i.sizes === '512x512' && i.purpose === 'maskable',
);
if (!has192Any || !has512Any || !has512Maskable) {
  throw new Error('Manifest must declare 192x192 any, 512x512 any, and 512x512 maskable PNG icons.');
}

// Verify generated service worker syntax, injected cache version, and full precache list
const swSource = readFileSync(join(distDir, 'sw.js'), 'utf8');
if (swSource.includes('__PRECACHE_VERSION__') || swSource.includes('__PRECACHE_START__')) {
  throw new Error('dist/sw.js still contains unreplaced precache placeholders.');
}
new vm.Script(swSource, { filename: 'dist/sw.js' });

const listMatch = swSource.match(/const PRECACHE_ASSETS = (\[[\s\S]*?\]);/);
if (!listMatch) {
  throw new Error('Could not parse PRECACHE_ASSETS array from dist/sw.js.');
}
const precached = new Set(JSON.parse(listMatch[1]));

const expectedPrecache = [
  './',
  './index.html',
  './favicon.svg',
  './manifest.webmanifest',
  `./${touchMatch[1]}`,
  ...assetMatches.map((a) => `./${a}`),
  ...requiredPngIcons,
];

for (const entry of expectedPrecache) {
  if (!precached.has(entry)) {
    throw new Error(`dist/sw.js is missing precache entry: ${entry}`);
  }
}

console.log(
  `dist/ smoke check passed: ${assetMatches.length} hashed bundles, ${icons.length} manifest icons, and ${precached.size} SW precache entries verified.`,
);
