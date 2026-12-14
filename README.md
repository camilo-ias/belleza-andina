# Belleza Andina — Inscripción de asesoras

A web application made of two independent TypeScript projects, backed by PostgreSQL and an OpenTelemetry-based observability stack. Docker Compose runs the whole development environment.

| Component | Location | Description |
| --- | --- | --- |
| API | [`apps/api`](apps/api/README.md) | NestJS HTTP API with PostgreSQL persistence |
| Web | [`apps/web`](apps/web/README.md) | React single-page application that consumes the API |
| Database | `db` service | PostgreSQL |
| Observability | `otel-lgtm` service | Grafana, OpenTelemetry Collector, Tempo, Prometheus and Loki |

## Repository Structure

```text
.
├── .github/workflows/ci.yml   # Continuous integration
├── apps/
│   ├── api/                   # NestJS API (own package.json, lockfile and Dockerfile)
│   └── web/                   # React app (own package.json, lockfile and Dockerfile)
├── docker-compose.yml         # Development environment
└── .env.example               # Environment variables for Docker Compose
```

There is no root `package.json` or workspace tooling: each application installs its dependencies and runs its scripts on its own.

### Documentation

- [API documentation](apps/api/README.md): setup, standalone containers and observability details
- [Web documentation](apps/web/README.md): architecture, conventions, scripts and testing
## Technology Stack

| Area | Technologies |
| --- | --- |
| Language and runtime | TypeScript (ES modules), Node.js 24 |
| API | NestJS 12 (Express, CQRS), TypeORM, class-validator, Zod |
| Web | React 19, Vite 8, React Router, TanStack Query, React Hook Form, Zod, i18next, CSS Modules |
| Database | PostgreSQL 18 |
| Observability | OpenTelemetry, pino, `grafana/otel-lgtm` |
| Testing | Vitest (both apps); Testing Library, MSW and Playwright (web) |
| Code quality | oxlint, Prettier |
| Infrastructure and CI | Docker, Docker Compose, nginx (web production image), GitHub Actions |

## Architecture Overview

```text
Browser ──HTTP──> web (Vite dev server) ──/api/*──> api (NestJS) ──> db (PostgreSQL)
                                                     │
                                                     └──OTLP/HTTP──> otel-lgtm <── Grafana UI
```

- The browser talks only to the web origin. The web server forwards `/api/*` to the API and removes the `/api` prefix, so requests stay same-origin. The API's CSRF protection relies on this.
- The API is versioned through the `Api-Version` request header (default: `1`).
- The API stores its data in PostgreSQL and sends traces, metrics and logs to `otel-lgtm` over OTLP. The web application sends no telemetry.

## Infrastructure

### Docker services

| Service | Image | Notes |
| --- | --- | --- |
| `db` | `postgres:18-alpine` | Has a health check; data persists in the `db-data` volume |
| `api` | Built from `apps/api` (`dev` stage) | Starts once `db` is healthy; reloads on changes in `apps/api/src` |
| `web` | Built from `apps/web` (`dev` stage) | Hot reload on changes in `apps/web/src` |
| `otel-lgtm` | `grafana/otel-lgtm:0.43.0` | Data persists in the `otel-lgtm-data` volume |

The Compose file is for **development only**.

### Database

The API connects to PostgreSQL through TypeORM. Schema synchronization (`synchronize: true`) is enabled and no migrations are configured, so the schema is updated from the entities when the API starts. Change this before using a database whose data matters.

### Observability and logging

- **Traces, metrics and logs:** the API uses the OpenTelemetry SDK, configured with `OTEL_*` variables, and exports over OTLP/HTTP.
- **Logging:** pino, with readable lines in development and JSON in production. Log lines carry the trace ID of their request, and error responses include it in the `X-Trace-Id` header.
- **Visualization:** Grafana, with Tempo (traces), Prometheus (metrics) and Loki (logs).
- **Health checks:** `GET /health` (liveness) and `GET /health/ready` (includes the database). Neither is traced nor logged.

See [Observability](apps/api/README.md#observability) in the API documentation.

### Production images

Each application's Dockerfile has a `prod` stage, which is the default build target:

- **API:** runs the compiled output with production dependencies only, on port `3000` by default.
- **Web:** serves the static build with unprivileged nginx on port `8080`, adds security headers (Content-Security-Policy and others), and proxies `/api/` to the address in `API_PROXY_TARGET`, which is required.

The repository contains no production orchestration or deployment pipeline.

### Continuous integration

[The GitHub Actions workflow](.github/workflows/ci.yml) runs on pull requests and on pushes to `main`, with one job per application:

- **API:** install, lint, format check, test and build.
- **Web:** install, type-check, lint, format check, test and build.

## Ports and Networking

| Service | Host port (default) | Container port | Purpose |
| --- | --- | --- | --- |
| `web` | `5173` (`WEB_PORT`) | `5173` | Web application (Vite dev server) |
| `api` | `3000` (`API_PORT`) | `API_PORT` (`3000`) | HTTP API |
| `otel-lgtm` | `3001` (`GRAFANA_PORT`) | `3000` | Grafana UI |
| `otel-lgtm` | Not published | `4318` | OTLP/HTTP ingestion from the API |
| `db` | Not published | `5432` | PostgreSQL |

Defaults are the values in `.env.example`. Services reach each other by service name on the Compose network (for example, `db:5432`). Ports marked "Not published" are not reachable from the host.

## Getting Started

### Prerequisites

- Docker with Docker Compose
- Node.js 24 and npm, only to run tests, linting or builds outside Docker

### 1. Configure the environment

Run from the repository root:

```bash
cp .env.example .env            # macOS / Linux
```

```powershell
Copy-Item .env.example .env     # PowerShell
```

Review the values in `.env`, and replace the placeholder password. The file is ignored by git.

| Variable | Purpose |
| --- | --- |
| `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` | PostgreSQL credentials and database name, shared by `db` and `api` |
| `API_PORT` | API port |
| `WEB_PORT` | Host port of the web application |
| `GRAFANA_PORT` | Host port of Grafana |

PostgreSQL applies the credentials only when it initializes an empty volume.

Docker Compose passes the API its configuration directly, so the per-application `.env` files are not needed. To run an application on its own, see its documentation.

### 2. Start the stack

```bash
docker compose up -d --build
```

Dependencies are installed while the images are built; no local `npm install` is needed to run the stack.

### 3. Verify

With the default ports:

| What | URL |
| --- | --- |
| Web application | <http://localhost:5173> |
| API readiness | <http://localhost:3000/health/ready> |
| Grafana | <http://localhost:3001> |

Grafana uses the image's default development login, noted in [`docker-compose.yml`](docker-compose.yml).

### Installing dependencies locally

To run checks outside Docker, install each application separately:

```bash
cd apps/api    # or apps/web
npm ci
```

## Useful Commands

### Docker Compose (repository root)

| Command | Description |
| --- | --- |
| `docker compose up -d --build` | Build and start all services |
| `docker compose ps` | Show service status |
| `docker compose logs -f api` | Follow the logs of a service |
| `docker compose restart api` | Restart a service |
| `docker compose down` | Stop and remove the containers, keeping the data |
| `docker compose down -v` | Also delete the volumes (**erases database and observability data**) |

Only each application's `src/` directory is mounted into its container. After changing dependencies or any other file, run `docker compose up -d --build` again.

### Application checks

| Task | `apps/api` | `apps/web` |
| --- | --- | --- |
| Test | `npm test` | `npm test` |
| Lint | `npm run lint` | `npm run lint` |
| Check formatting | `npm run format:check` | `npm run format:check` |
| Build | `npm run build` | `npm run build` |
| All checks | — | `npm run check` |

For end-to-end tests and other scripts, see the [web documentation](apps/web/README.md#scripts).
