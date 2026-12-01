import { defineConfig } from 'vitest/config';

/** For `npm run world` only: runs the world report, which the normal tests leave out. */
export default defineConfig({
  test: {
    include: ['src/tools/**/*.run.ts'],
    testTimeout: 30 * 60 * 1000,
  },
});
