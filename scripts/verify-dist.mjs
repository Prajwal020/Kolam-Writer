import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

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

console.log(`dist/ smoke check passed: ${assetMatches.join(', ')} + PWA assets verified.`);
