# Web

React single-page application that consumes `apps/api`. Built with Vite, TypeScript, React Router, TanStack Query, React Hook Form + Zod and i18next (English and Spanish).

`docker compose up -d --build` from the repository root runs it with the API and the database, with hot reload (see the [root README](../../README.md)). The steps below run it with Node on your machine.

## Requirements

- Node.js 24 (see `engines` in `package.json`) and npm.
- The API (`apps/api`) running, if you need real data. See its README.

## Getting started

Run every command from the `apps/web` folder. If the Compose `web` service is running, stop it first (`docker compose stop web`): both use port 5173.

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. The port is fixed (`strictPort`): if 5173 is taken, Vite stops with an error instead of silently using another port.

## Talking to the API

The browser only talks to the web origin. Requests to `/api/*` are forwarded to the API by a proxy that strips the `/api` prefix (`/api/asesoras` → `/asesoras`):

- In development, by the Vite dev server (`vite.config.ts`). `npm run preview` uses the same proxy.
- In production, by nginx in the `prod` image (`nginx.conf.template`, with `API_PROXY_TARGET`).

Do not call the API's own URL (for example `http://localhost:3000`) from the browser. The API protects `POST`, `PUT`, `PATCH` and `DELETE` with `enableCsrfProtection()`, which only accepts same-origin requests from browsers, so those calls fail with `403`. For the same reason, the proxy must keep the original `Host` header: never enable `changeOrigin`.

### HTTP client

Always call the API through `http` (`src/shared/lib/http/http-client.ts`), never with `fetch` directly:

```ts
const advisor = await http.get<Advisor>(`/asesoras/${encodeURIComponent(id)}`, {
  signal,
});
await http.patch(`/asesoras/${encodeURIComponent(id)}/retire`);
```

- Paths are relative to the API: no `/api` prefix and no version (the client sends `Api-Version: 1`).
- It resolves to the `data` of the API's envelope (`{ success, data, timestamp }`), or `undefined` for `204 No Content`.
- Anything else rejects with an `ApiError` (`src/shared/lib/http/api-error.ts`) with `status` (0 when there was no response), `code` (`ADVISOR_NOT_FOUND`, `BAD_REQUEST`, `NETWORK_ERROR`, `TIMEOUT`…), `details` and, for validation errors, `fieldErrors`.
- Show users a message based on `code` or `status`, never the API's `message` (English, technical, absent for 5xx). `useErrorMessage()` (`src/shared/lib/errors/`) translates any error into a generic message; features translate their own codes first.
- Server data is read and cached with TanStack Query (`src/app/query-client.ts`): queries retry only network failures and 5xx, mutations never retry.

## Environment variables

Copy `.env.example` to `.env` (or `.env.local`) only if you need to change a default. Both files are ignored by git.

| Variable            | Used by                       | Default                 | Description                                                  |
| ------------------- | ----------------------------- | ----------------------- | ------------------------------------------------------------ |
| `API_PROXY_TARGET`  | Vite dev server (and preview) | `http://localhost:3000` | Where the `/api` proxy forwards requests                     |
| `VITE_API_BASE_URL` | Browser (public)              | `/api`                  | Base URL of the API as seen by the browser; keep the default |

Variables prefixed with `VITE_` are embedded in the JavaScript bundle and are public: never put secrets in them. They are validated at startup in `src/shared/config/env.ts`, the only module that reads `import.meta.env`; declare new ones in `src/shared/config/env.d.ts`.

## Scripts

| Script                                     | What it does                                                                                                            |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                              | Dev server with hot module replacement                                                                                  |
| `npm run build`                            | Type-checks and builds to `dist/`                                                                                       |
| `npm run preview`                          | Serves `dist/` locally, with the `/api` proxy                                                                           |
| `npm run typecheck`                        | Type-checks the project without emitting files                                                                          |
| `npm run lint` / `npm run lint:fix`        | Lints with oxlint, including type-aware rules (unhandled promises…) and the architecture rules below. Warnings fail too |
| `npm run format` / `npm run format:check`  | Formats with Prettier (same configuration as `apps/api`)                                                                |
| `npm run test` / `test:watch` / `test:cov` | Runs the tests with Vitest (jsdom + Testing Library)                                                                    |
| `npm run check`                            | `typecheck` + `lint` + `format:check` + `test`. Run it before pushing                                                   |
| `npm run test:e2e`                         | End-to-end tests with Playwright against the running stack (see below)                                                  |

The production build puts the framework libraries (React, React Router, TanStack Query, i18next) in a `vendor` chunk (`vite.config.ts`): it changes only when they are updated, so browsers keep it cached across deploys. Libraries used by a single page stay in that page's chunk.

## Project structure

```text
src/
├── main.tsx        # Vite entry point: global styles, error handlers, mounts <App />
├── app/            # Composition: providers, i18n setup, query client, route table, router
├── routes/         # Route modules (one per page) plus the root layout and the error boundary
├── features/       # One folder per business concept: api/, components/, locales/… (see advisors/)
├── shared/         # Reusable, business-agnostic code
│   ├── components/ #   ui/ (primitives), layout/ (shell, language picker), feedback/ (404, errors, loading)
│   ├── config/     #   env.ts (validated environment), paths.ts (every URL of the app)
│   ├── hooks/      #   generic hooks (usePageTitle…)
│   ├── i18n/       #   supported languages and the shared texts (locales/en.json, es.json)
│   ├── lib/        #   http/ (API client), errors/, router/ (router context), logger.ts
│   ├── styles/     #   tokens.css (colors, spacing, fonts), reset.css, global.css
│   └── utils/      #   small pure helpers (cx, isRecord…)
└── test/           # Test setup and helpers (never imported by production code)
```

Dependencies only go one way: `app → routes → features → shared`. oxlint enforces it:

- `shared/` cannot import from `features/`, `routes/` or `app/`.
- `features/` cannot import from `routes/`, `app/` or other features. Inside a feature, use relative imports.
- `routes/` cannot import from `app/`.

To decide where something goes: app-wide setup goes in `app/`; anything that defines a URL goes in `routes/`; anything about a business concept (advisors, users…) goes in `features/<concept>/`; anything that would be useful in any project goes in `shared/`.

## Adding a page

1. Create its module in `src/routes/`, for example `src/routes/settings.route.tsx`, exporting the page as `Component` (and, if it needs data before rendering, a `loader`).
2. Register it in the route table, `src/app/route-table.ts`, with `lazy: () => import('@/routes/settings.route')`. Each page becomes its own bundle.
3. Add its URL to `paths` (`src/shared/config/paths.ts`) and use `paths.settings()` in links and redirects: never write URLs by hand.

Set the browser tab title with `usePageTitle(t('…'))`, and give every page exactly one `<h1>`: after each navigation, focus moves to it so screen readers announce the new page (`useFocusOnNavigation`, in `AppShell`). Errors thrown by a loader or a page are shown by `RouteErrorBoundary`; a loader reports a missing resource with `throw data(null, { status: 404 })`, which shows the 404 page. Loaders can reach the QueryClient with `context.get(queryClientContext)` and read URL parameters with `requireParam(params, 'name')` (a missing one is a 404). `src/routes/advisors/advisor-enrollment.route.tsx` shows the pattern.

## Adding a feature

`src/features/advisors/` is the reference implementation, one-to-one with the `advisors` module of the API:

- `api/`: the contracts typed as the JSON arrives (`advisor.types.ts`) and one file per API operation with its function and its query options or mutation hook (`lookup-advisor.ts`, `enroll-advisor.ts`).
- `components/`: the pages and the pieces they are made of. Pages read data with `useSuspenseQuery`: the route's loader has already fetched it. Forms use React Hook Form with a Zod schema; errors the API reports per field go next to the field.
- `locales/`: the feature's texts (`en.json`, `es.json`), registered as a namespace in `src/app/i18n.ts`.

The feature does not know the app's URLs: routes compose it (for example, `advisor-enrollment.route.tsx` decides where to go after enrolling an advisor).

### Testing with the API mocked

Tests render the real routes with `renderRoute(path)` (`src/test/render.tsx`) and answer the API's requests with [MSW](https://mswjs.io):

```ts
server.use(http.post(apiPath('/asesoras/consultas'), () => apiSuccess(result)));
renderRoute('/asesoras/inscripcion');
```

`apiSuccess()` and `apiFailure()` (`src/test/msw/api.ts`) build responses in the API's envelope. A request without a handler fails the test, so tests never reach a real server.

### End-to-end tests

`e2e/` holds [Playwright](https://playwright.dev) tests that drive a real browser against the real stack (web, API and database), so they also catch differences between the frontend and the API. They create data with unique names, because they share the database.

```bash
docker compose up -d              # from the repository root: db + api + web
npx playwright install chromium   # first time only: downloads the browser
npm run test:e2e
```

They run against `http://localhost:5173` by default; set `E2E_BASE_URL` to test another deployment. On failure, `npx playwright show-report` opens the HTML report (`playwright-report/`).

## Translations

Every visible text goes through i18next: `const { t } = useTranslation(); t('nav.home')`.

- Shared texts live in `src/shared/i18n/locales/en.json` and `es.json` (namespace `common`, the default). Each feature will have its own `locales/` folder and namespace, registered in `src/app/i18n.ts`.
- English is the reference: keys are typed from `en.json` (a misspelled key fails to compile) and a test checks that `es.json` has exactly the same keys.
- Write whole sentences with placeholders (`t('advisors.enrolledAt', { date })`); never build a sentence by concatenating pieces, because word order changes between languages.
- The language is the one the user picked (remembered in `localStorage`), else the browser's, else English. `<html lang>` follows it.
- To add a language: add it to `src/shared/i18n/languages.ts`, create its JSON files and register them in `src/app/i18n.ts`.

## Conventions

[`AGENTS.md`](AGENTS.md) summarizes these rules for AI coding assistants and reviewers.

- File and folder names in kebab-case (`advisor-enrollment-page.tsx`). Components in PascalCase with named exports.
- Import across folders with the `@/` alias (`@/shared/...`), without file extensions. No barrel files (`index.ts` that only re-export).
- Styles with CSS Modules (`component.module.css` next to the component) using the tokens in `src/shared/styles/tokens.css`; no raw colors or sizes in components.
- Tests live next to the code they test, as `*.test.ts(x)`, and import `describe`/`it`/`expect` from `vitest`. `src/test/render.tsx` renders routes with the app's providers.
- TypeScript is strict, with `noUncheckedIndexedAccess`. `erasableSyntaxOnly` forbids `enum`, `namespace` and constructor parameter properties: use union types or `as const` objects instead.
- Log through `logger` (`src/shared/lib/logger.ts`). `console.log` is a lint error.

## Security headers

In production, nginx adds a Content-Security-Policy and other security headers to everything it serves itself (`security-headers.conf`). Responses from `/api/` keep the API's own headers.

- The policy only allows the app's own origin: no inline scripts or styles, no `eval`, no third-party scripts, fonts or images. Adding a third-party service (analytics, fonts, a CDN, an external API) means allowing its origin in the matching directive.
- Zod runs with `jitless` (`src/shared/config/zod.ts`), so it never tries `new Function` and does not trigger CSP violations.
- `npm run dev` does not send these headers. Check a change that could break them against the production image (`docker build --target prod`).
