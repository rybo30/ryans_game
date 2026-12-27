/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    // Never refresh a game being played because its code was edited (2026-12-25: that lost Ryan's game).
    // Refresh the page yourself to play with the changes.
    hmr: false,
    // Without this, an open game still refreshed itself when the server was stopped and started (2026-12-27).
    ws: false,
    // Saves belong to the address, port and all: on another port the browser would show a game with no saves.
    port: 5173,
    strictPort: true,
  },
  build: {
    // Phaser alone is ~1.3 MB minified, and the game's own code adds the rest
    // (1.6 MB together by 2026-12-03); warn only if it grows well past that.
    chunkSizeWarningLimit: 2000,
  },
  test: {
    // Many tests run whole worlds for months of days; on a slower machine
    // they can take more than vitest's default 5 seconds.
    testTimeout: 120_000,
  },
});
