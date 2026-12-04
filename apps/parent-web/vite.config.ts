import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { build, defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const SKIPPED_FROM_PRECACHE = /roboto-(cyrillic|greek|vietnamese|symbols|math)/;

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

/**
 * Builds src/sw.ts to /sw.js after the app, with the list of built files baked in
 * as the precache. The worker is its own bundle because a classic worker cannot
 * import shared chunks.
 */
function serviceWorker(): Plugin {
  let root = '';
  let outDir = '';
  let base = '/';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
      base = config.base;
    },
    async closeBundle() {
      const files = filesUnder(outDir)
        .filter((file) => !SKIPPED_FROM_PRECACHE.test(file))
        .sort();
      const urls = files.map((file) => `${base}${relative(outDir, file).split(sep).join('/')}`);
      const version = createHash('sha256');
      files.forEach((file, index) => version.update(urls[index] ?? '').update(readFileSync(file)));

      await build({
        configFile: false,
        publicDir: false,
        logLevel: 'warn',
        define: {
          __PRECACHE_URLS__: JSON.stringify(urls),
          __CACHE_VERSION__: JSON.stringify(version.digest('hex').slice(0, 12)),
        },
        build: {
          outDir,
          emptyOutDir: false,
          lib: {
            entry: resolve(root, 'src/sw.ts'),
            formats: ['iife'],
            name: 'parentAppWorker',
            fileName: () => 'sw.js',
          },
        },
      });
    },
  };
}

export default defineConfig({
  base: '/app/',
  build: { outDir: 'dist/app' },
  plugins: [svelte(), serviceWorker()],
});
