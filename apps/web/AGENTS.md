# AGENTS.md

React single-page application for `apps/api`. `README.md` explains how to run it and covers each topic in detail. This file lists the rules to follow when changing the code.

## Versions

React 19, React Router 8, Vite 8 (Rolldown), TypeScript 7, Zod 4, TanStack Query 5, i18next 27 and Vitest 5 are likely newer than what you know. Check the version in `package.json` and the library's current documentation before using an API from memory. For example, React Router is imported from `react-router` (`react-router/dom` for `RouterProvider`), not `react-router-dom`.

## Before you finish

Run `npm run check`: type-check, lint (warnings fail too), format check and tests. Run `npm run format` to fix formatting. `npm run test:e2e` needs the whole stack running (`docker compose up -d` from the repository root).

## Where things go

Dependencies only go one way: `app → routes → features → shared`. oxlint enforces it.

- `src/app/`: app-wide setup (providers, i18n, QueryClient, route table, router).
- `src/routes/`: one module per page, plus the root layout and the error boundary. Only routes know URLs.
- `src/features/<concept>/`: everything about one business concept, in `api/`, `components/` and `locales/`. A feature never imports another feature; inside a feature, use relative imports. `src/features/advisors/` is the reference.
- `src/shared/`: business-agnostic code that would be useful in any project.

## Rules

- **Pages:** create the module in `src/routes/` and export `Component` (and `loader` when it needs data). Register it with `lazy` in `src/app/route-table.ts`, and add its URL to `paths` in `src/shared/config/paths.ts`. Never write a URL by hand.
- **Every page has exactly one `<h1>`:** after each navigation, `AppShell` moves focus to it. Every page also sets its title with `usePageTitle()`.
- **Data:** call the API only through `http` (`src/shared/lib/http/http-client.ts`), with paths relative to the API (`/asesoras/…`, no `/api`), never with `fetch`. Never call the API's own origin from the browser: its CSRF protection rejects it.
- **Server state:** use TanStack Query. Each API operation has its own file in `features/<concept>/api/`, with its function and its `queryOptions` or mutation hook. Build query keys with the feature's key factory. The route's loader calls `ensureQueryData`, and the page reads with `useSuspenseQuery`. Report a missing resource from the loader with `throw data(null, { status: 404 })`.
- **Errors:** show messages based on `ApiError.code` or `status` (`useErrorMessage()`), never the API's `message`.
- **Forms:** use React Hook Form with a Zod schema. Show the field errors the API returns (`fieldErrors`) next to each field.
- **Text:** every visible string goes through i18next. Add keys to both `en.json` and `es.json` (a test checks that they match). Use placeholders, never concatenated sentences. Each feature has its own namespace, registered in `src/app/i18n.ts`.
- **Styles:** use CSS Modules next to the component and the tokens in `src/shared/styles/tokens.css`. No raw colors or sizes in components.
- **Environment:** only `src/shared/config/env.ts` reads `import.meta.env`. `VITE_*` variables end up in the bundle: never put secrets in them.
- **Security:** no `dangerouslySetInnerHTML`, `eval` or tokens in `localStorage`. A third-party script, font, image or API needs its origin in the CSP (`security-headers.conf`). Check it against the production image, because the dev server does not send the CSP.
- **Logging:** use `logger` (`src/shared/lib/logger.ts`). `console.log` is a lint error.
- **Code style:** kebab-case file names, components in PascalCase with named exports, imports across folders through `@/` without extensions, and no barrel files. No `enum`, `namespace` or constructor parameter properties (`erasableSyntaxOnly`): use unions or `as const` objects.

## Tests

- Put tests next to the code as `*.test.ts(x)` and import `describe`, `it` and `expect` from `vitest` (globals are off).
- Render real routes with `renderRoute(path)` (`src/test/render.tsx`), and answer API calls with MSW using `apiSuccess()` and `apiFailure()` (`src/test/msw/api.ts`). A request without a handler fails the test.
- Find elements by role and accessible name, as users and assistive technology do.
- E2E tests (`e2e/`) run against the real database: create data with unique names.
