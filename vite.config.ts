import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // Phaser alone is ~1.3 MB minified, and the game's own code adds the rest
    // (1.6 MB together by 2026-12-03); warn only if it grows well past that.
    chunkSizeWarningLimit: 2000,
  },
});
