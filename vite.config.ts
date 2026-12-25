/// <reference types="vitest" />
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  server: {
    port: 3000,
    host: '0.0.0.0',
    fs: {
      allow: ['..'],
    },
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom', 'react-router'],
    alias: {
      '@': import.meta.dirname,
    }
  },
  test: {
    globals: true,
    // Default to node, but we'll override for integration
    environment: 'node',
    setupFiles: ['./tests/utils/setup.ts'],
    css: true,
    server: {
      deps: {
        inline: ['strata-react', 'react-router'],
      },
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts', 'src/main.tsx', '**/node_modules/**'],
      reporter: ['text', 'lcov', 'html'],
      thresholds: {
        lines: 80,
        functions: 85,
        branches: 70,
        statements: 80,
      }
    }
  }
});
