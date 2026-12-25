import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

/**
 * Tiny offline-support plugin (no extra dependency):
 *  - writes dist/precache-manifest.json (every built file) so public/sw.js can cache the whole app,
 *  - stamps a unique build id into dist/sw.js so browsers pick up each new version.
 */
function offlineSupport(): Plugin {
  let outDir = 'dist';
  return {
    name: 'dukkanak-offline-support',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle)
        .filter((f) => !f.endsWith('.map') && f !== 'index.html')
        .map((f) => '/' + f);
      this.emitFile({type: 'asset', fileName: 'precache-manifest.json', source: JSON.stringify(files)});
    },
    closeBundle() {
      const swPath = path.join(outDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        const stamped = fs.readFileSync(swPath, 'utf8').replace('__BUILD_ID__', Date.now().toString(36));
        fs.writeFileSync(swPath, stamped);
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), offlineSupport()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
