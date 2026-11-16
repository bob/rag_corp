import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    restoreMocks: true,
    coverage: { reporter: ['text', 'lcov'], include: ['src/**/*.{ts,tsx}', 'dev-proxy.ts'] },
  },
});
