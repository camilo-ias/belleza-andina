/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Variables WITHOUT the VITE_ prefix are only visible in this file, never in the browser bundle.
  const env = loadEnv(mode, process.cwd(), '');
  const apiProxyTarget = env.API_PROXY_TARGET || 'http://localhost:3000';

  return {
    plugins: [react()],
    resolve: {
      // Reads the @/ alias from tsconfig.app.json (built into Vite 8).
      tsconfigPaths: true,
    },
    server: {
      // The API (CORS_ORIGIN) and the docs assume 5173: fail instead of silently picking another port.
      port: 5173,
      strictPort: true,
      proxy: {
        // The browser only talks to this origin; /api/* is forwarded to the API without the /api prefix.
        // Do NOT enable changeOrigin: the API's CSRF protection compares Origin with the original Host.
        // `vite preview` reuses this proxy.
        '/api/': {
          target: apiProxyTarget,
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                // Framework libraries every page needs, in their own chunk: it only changes when
                // they are updated, so browsers keep it cached across deploys of the app's code.
                // Listed explicitly so libraries used by a single page (e.g. react-hook-form)
                // stay in that page's chunk instead of being loaded up front.
                name: 'vendor',
                test: /node_modules[\\/](react|react-dom|scheduler|react-router|@tanstack|i18next|react-i18next|i18next-browser-languagedetector)[\\/]/,
              },
            ],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      // Room for Testing Library's 5 s waits (src/test/setup.ts) on slow machines or in CI.
      testTimeout: 15_000,
      coverage: {
        provider: 'v8',
        include: ['src/**'],
        exclude: ['src/test/**', 'src/main.tsx'],
      },
    },
  };
});
