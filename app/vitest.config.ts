import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30000,
    // One test file at a time: the watcher has real-time limits (500 files within 1 s) that fail when other files load the PC.
    fileParallelism: false,
  },
});
