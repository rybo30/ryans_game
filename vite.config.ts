import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // Phaser alone is ~1.3 MB minified; don't warn about it.
    chunkSizeWarningLimit: 1600,
  },
});
