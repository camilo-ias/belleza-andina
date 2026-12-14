# API

NestJS API. It runs in Docker, so you don't need Node installed.

The quickest way to run it is with the rest of the stack: `docker compose up -d --build` from the repository root starts PostgreSQL, the API, the web app and the observability backend (see the [root README](../../README.md)). Compose passes the API its configuration, so this folder's `.env` is not needed.

The steps below run the API container on its own.

## Requirements

- Docker
- A PostgreSQL database the container can reach, for example the `db` service of the root `docker-compose.yml`

Run every command from the `apps/api` folder.

## 1. Environment variables

Copy the example file and fill in the values:

```powershell
Copy-Item .env.example .env     # PowerShell
cp .env.example .env            # macOS / Linux
```

Set `DB_HOST` to:

- `host.docker.internal` if Postgres runs on your machine.
- The Postgres container's name if it runs in Docker. Both containers must be on the same network: `docker network create`, then `--network <network>` in both `docker run` commands.

The `.env` file is not baked into the image: it is passed at startup with `--env-file`.

`.env.example` leaves telemetry off (`OTEL_SDK_DISABLED=true`), because a standalone container has no collector to send it to. See [Observability](#observability).

## 2. Build the images

```powershell
docker build -t api:dev --target dev .   # development
docker build -t api .                    # production
```

## 3. Run in development

Mounts `src/` into the container and reloads the API automatically when you save a file.

```powershell
# PowerShell
docker run --rm -it --init --env-file .env -p 3000:3000 -v "${PWD}/src:/app/src" api:dev
```

```bash
# macOS / Linux
docker run --rm -it --init --env-file .env -p 3000:3000 -v "$(pwd)/src:/app/src" api:dev
```

Stop it with `Ctrl+C`.

If you change `package.json` or any `tsconfig*.json`, rebuild the `api:dev` image.

## 4. Run in production

```powershell
docker run -d --init --name api --env-file .env -p 3000:3000 api
```

```powershell
docker logs -f api   # follow the logs
docker stop api      # stop
docker rm api        # remove the container (required before reusing --name api)
```

## Check that it works

Open <http://localhost:3000/health>. It should respond with `status: ok`. <http://localhost:3000/health/ready> also checks the database connection.

The API doesn't respond until it connects to the database. If the logs show `Unable to connect to the database`, check `DB_HOST` and the credentials in `.env`.

## Observability

The API sends traces, metrics and logs with [OpenTelemetry](https://opentelemetry.io) over OTLP. The code only knows OpenTelemetry: where the data goes is set with environment variables.

### See it locally

The root `docker-compose.yml` starts `otel-lgtm`, a development-only backend with Grafana, Tempo (traces), Prometheus (metrics) and Loki (logs). Open <http://localhost:3001> (`GRAFANA_PORT` in the root `.env`; user `admin`, password `admin`) and use **Explore**:

- **Tempo:** one trace per request, for example `POST /asesoras` → `EnrollAdvisorHandler.execute` → the PostgreSQL queries.
- **Loki:** the API logs. Each line has the `trace_id` of its request.
- **Prometheus:** `http_server_request_duration_seconds` (latency and errors per route) and Node.js runtime metrics.

`/health` and `/health/ready` are neither traced nor logged.

### How it works

- `src/instrumentation.ts` starts the OpenTelemetry SDK. Node loads it with `--import` before the app (see the `start*` scripts and the `Dockerfile`). It records HTTP, Express, PostgreSQL and pino automatically.
- Logs use [pino](https://getpino.io) through `nestjs-pino`. Keep using `new Logger(MyClass.name)` from `@nestjs/common`. To add structured fields, pass an object first: `this.logger.warn({ orderId }, 'Order delayed')`. Request bodies, headers and cookies are never logged.
- The automatic instrumentation does not see the application layer. Put `@Traced()` (from `src/shared/observability`) on the `execute` method of every command, query and event handler.
- Error responses carry an `X-Trace-Id` header. Search for that id in Tempo to see what happened.

### Variables

| Variable | Purpose |
|---|---|
| `LOG_LEVEL` | `fatal`, `error`, `warn`, `info` (default), `debug`, `trace` or `silent`. |
| `OTEL_SERVICE_NAME` | Name of the service in the telemetry (`api`). |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Collector URL, for example `http://otel-lgtm:4318`. In production, your collector or provider. |
| `OTEL_EXPORTER_OTLP_HEADERS` | Credentials, if your provider needs them. |
| `OTEL_SDK_DISABLED` | `true` turns telemetry off (when there is no collector). |
| `OTEL_TRACES_SAMPLER`, `OTEL_TRACES_SAMPLER_ARG` | In production, keep a fraction of the traces: `parentbased_traceidratio` and `0.1`. |

Any other [standard `OTEL_*` variable](https://opentelemetry.io/docs/specs/otel/configuration/sdk-environment-variables/) works too. For example, `OTEL_TRACES_EXPORTER=console` prints the spans to the logs.

## Notes

- If you change `PORT` in `.env`, change `-p` too: `-p <PORT>:<PORT>`.
- `--init` makes `docker stop` shut the API down immediately instead of waiting 10 seconds.
