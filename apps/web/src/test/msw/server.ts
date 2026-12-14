import { setupServer } from 'msw/node';

/**
 * Intercepts the app's HTTP requests in tests. It has no default handlers: each test
 * declares what the API answers with `server.use(...)`, and handlers reset after every test.
 */
export const server = setupServer();
