import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

function collectDistFiles(rootDir: string, currentDir = rootDir): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    const fullPath = join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectDistFiles(rootDir, fullPath));
    } else if (entry.isFile()) {
      const rel = relative(rootDir, fullPath).split(sep).join('/');
      if (rel === 'sw.js' || rel.endsWith('.map')) continue;
      results.push(`./${rel}`);
    }
  }
  return results;
}

/**
 * Inject Vite's exact hashed build output and a content-hashed cache name into dist/sw.js
 * so every JS, CSS, HTML, and icon asset is precached during the first service-worker install.
 */
function precacheServiceWorkerPlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'kolam-precache-sw',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const absOut = join(process.cwd(), outDir);
      const swPath = join(absOut, 'sw.js');
      if (!existsSync(swPath)) return;

      const files = ['./', ...collectDistFiles(absOut).sort()];
      const hasher = createHash('sha256');
      for (const rel of files) {
        hasher.update(rel);
        if (rel !== './') {
          const data = readFileSync(join(absOut, rel.slice(2)));
          const isText = /\.(html|js|css|svg|webmanifest|json|txt)$/i.test(rel);
          hasher.update(isText ? data.toString('utf8').replace(/\r\n/g, '\n') : data);
        }
      }
      const version = `kolam-writer-${hasher.digest('hex').slice(0, 10)}`;

      const template = readFileSync(swPath, 'utf8');
      const manifestPattern = /\/\*__PRECACHE_START__\*\/[\s\S]*?\/\*__PRECACHE_END__\*\//;
      if (!manifestPattern.test(template)) {
        throw new Error('Failed to locate precache manifest markers in dist/sw.js.');
      }
      const injected = template
        .replace("'__PRECACHE_VERSION__'", JSON.stringify(version))
        .replace(manifestPattern, JSON.stringify(files, null, 2));

      if (injected.includes('__PRECACHE_VERSION__') || injected.includes('__PRECACHE_START__')) {
        throw new Error('Failed to inject precache metadata into dist/sw.js.');
      }

      writeFileSync(swPath, injected, 'utf8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [precacheServiceWorkerPlugin()],
  test: {
    environment: 'node',
    include: ['src/__tests__/**/*.test.{ts,mjs}'],
  },
});
