import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import { i18n } from '@/app/i18n';
import { server } from './msw/server';

// Some tests run in the node environment (`// @vitest-environment node`), without a DOM.
const hasDom = typeof document !== 'undefined';

// findBy*/waitFor give up after 1 s by default: too short on a busy machine or in CI, where
// loading a lazy route can take longer. Passing tests are not slower: they stop waiting as
// soon as the element shows up. (Vitest's testTimeout is raised accordingly in vite.config.ts.)
configure({ asyncUtilTimeout: 5000 });

// jsdom does not implement scrolling; React Router's <ScrollRestoration /> calls it on navigation.
if (hasDom) window.scrollTo = () => {};

// Tests never reach a real server: a request without a handler fails instead.
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

// Every test starts in English, the default language.
beforeEach(async () => {
  if (hasDom) await i18n.changeLanguage('en');
});

afterEach(() => {
  server.resetHandlers();
  if (!hasDom) return;
  // Vitest globals are disabled (tests import describe/it/expect explicitly), so Testing
  // Library cannot register its automatic cleanup: unmount whatever each test rendered.
  cleanup();
  // Forget the language a test may have picked.
  localStorage.clear();
});

afterAll(() => {
  server.close();
});
