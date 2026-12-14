# AGENTS.md

## NestJS

This app's version of NestJS is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter.

Nest has first-party packages for these, so check them before adding another library or writing your own:

- Databases: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md), [`@nestjs/drizzle`](https://docs.nestjs.com/data/drizzle.md), [`@nestjs/mongoose`](https://docs.nestjs.com/data/mongodb.md), [`@nestjs/sequelize`](https://docs.nestjs.com/data/sequelize.md).
- OpenAPI: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md). GraphQL: [`@nestjs/graphql`](https://docs.nestjs.com/graphql/quick-start.md). WebSockets: [`@nestjs/websockets`](https://docs.nestjs.com/websockets/gateways.md). Microservices: [`@nestjs/microservices`](https://docs.nestjs.com/microservices/basics.md).
- Sign-in: [`@nestjs/authentication`](https://docs.nestjs.com/security/authentication.md). Permissions: [`@nestjs/authorization`](https://docs.nestjs.com/security/authorization.md). Rate limiting: [`@nestjs/throttler`](https://docs.nestjs.com/security/rate-limiting.md).
- Configuration: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md). Caching: [`@nestjs/cache-manager`](https://docs.nestjs.com/data/caching.md). Health checks: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md). Events inside the app: [`@nestjs/event-emitter`](https://docs.nestjs.com/application/events.md).
- Email: [`@nestjs/mail`](https://docs.nestjs.com/application/mail.md). Files, S3 included: [`@nestjs/storage`](https://docs.nestjs.com/application/file-storage.md). Translations: [`@nestjs/i18n`](https://docs.nestjs.com/application/i18n.md).
- Retries, timeouts and circuit breakers: [`@nestjs/resilience`](https://docs.nestjs.com/reliability/resilience.md).
- Idempotency keys: [`@nestjs/idempotency`](https://docs.nestjs.com/reliability/idempotency.md). Transactional outbox: [`@nestjs/outbox`](https://docs.nestjs.com/reliability/outbox.md). Sending and receiving webhooks: [`@nestjs/webhooks`](https://docs.nestjs.com/http/webhooks.md).
- Queues: [`@nestjs/bullmq`](https://docs.nestjs.com/application/queues.md). Scheduled jobs: [`@nestjs/schedule`](https://docs.nestjs.com/application/task-scheduling.md).
- Running a scheduled job on one instance, and locks: [`@nestjs/locks`](https://docs.nestjs.com/reliability/locks.md). Processes that take days: [`@nestjs/workflows`](https://docs.nestjs.com/reliability/workflows.md).
- Language models, tools and agents: [`@nestjs/ai`](https://docs.nestjs.com/ai/overview.md). MCP servers: [`@nestjs/mcp`](https://docs.nestjs.com/mcp/overview.md).

Validation works with Zod, Valibot, ArkType or any other Standard Schema library, with no classes or decorator metadata: `StandardSchemaValidationPipe` with `@Body({ schema })` or `@Param('id', { schema })` (https://docs.nestjs.com/application/validation.md). `class-validator` still works, through `ValidationPipe`.

`NodeAdapter` from `@nestjs/platform-node` is the fastest HTTP adapter, ahead of Fastify (https://docs.nestjs.com/http/performance.md).

A route handler can return a web `Response`, a `ReadableStream` or an async generator, and Nest streams it as it's produced (https://docs.nestjs.com/http/streaming-responses.md).

Nest's packages are ESM only. A CommonJS project loads them through `require(esm)`, which needs Node.js 20.19+ or 22.12+, and doesn't have to convert (https://docs.nestjs.com/migration-guide.md).

When a task says how to test, follow it. When it says nothing, cover the behaviour you change with focused tests rather than adding broad e2e suites.

## Observability: OpenTelemetry

Traces, metrics and logs go out over OTLP with the standard OpenTelemetry SDK. NestJS Observe is not used. Locally, they land in the `otel-lgtm` container of the root `docker-compose.yml` (Grafana on `GRAFANA_PORT`). See the "Observability" section of `README.md`.

- `src/instrumentation.ts` starts the SDK and is loaded with `node --import` before the app. Never import it from app code: import `src/shared/observability/telemetry.ts` instead. Any new way of starting the app (script, Dockerfile stage) must keep the `--import`.
- Configuration comes from `OTEL_*` environment variables, not from `ConfigModule`, because the SDK starts before Nest.
- `@opentelemetry/instrumentation-nestjs-core` does not support Nest 12, so there are no automatic controller or handler spans. Put `@Traced()` from `src/shared/observability/traced.decorator.ts` on the `execute` method of every new command, query and event handler.
- Log with `new Logger(MyClass.name)` from `@nestjs/common` (it writes through pino). Pass structured fields as an object first: `this.logger.error({ err, orderId }, 'message')`. Never log request bodies, headers, cookies, tokens or passwords.
- Error responses carry an `X-Trace-Id` header. When a user reports an error with that id, the trace and its logs are in Tempo and Loki.
- Keep `pino` on `^10` until `@opentelemetry/instrumentation-pino` supports a newer major. Upgrade the `0.x` `@opentelemetry/*` packages together, to the same version.

## Project layout

```text
src/
├── main.ts            # Bootstrap: logger, security headers, CSRF, CORS, header versioning
├── app.module.ts      # Root module: config, observability, TypeORM, CQRS, global filter/interceptor/pipe
├── instrumentation.ts # OpenTelemetry SDK, loaded with --import (see above)
├── config/            # registerAs() namespaces, Zod validation of the environment, TypeORM options
├── modules/<module>/  # One folder per business module (see modules/advisors/)
│   ├── domain/        #   Aggregates, value objects, domain errors, repository ports
│   ├── application/   #   commands/, queries/ (one folder each, with its handler) and views/
│   └── infrastructure/#   http/ (controller, http-dto/), persistence/ (ORM entity, mapper, repository), <module>.module.ts
└── shared/            # Business-agnostic code
    ├── exceptions/    #   ApplicationException → DomainException (4xx) / OperationalException (5xx)
    ├── filters/       #   GlobalExceptionFilter and the mappers that turn errors into responses
    ├── http/          #   Response envelope, @SkipEnvelope(), validation pipe factory
    └── observability/ #   ObservabilityModule (pino), @Traced(), telemetry shutdown
```

`src/modules/advisors/` is the reference module. Follow it for new ones, and register the module in `AppModule`. `nest generate` writes a flat folder that does not match this layout, so create the files by hand.

- **Dependencies point inwards:** `domain/` imports neither Nest nor TypeORM. `application/` depends on `domain/`, including the repository ports, which are abstract classes. `infrastructure/` implements the ports and binds them in the module with `{ provide: XRepository, useClass: TypeOrmXRepository }`.
- **Controllers only dispatch:** they send a command or query through `CommandBus` or `QueryBus`. Every handler's `execute` gets `@Traced()`. Queries return views (`application/views/`), never aggregates or ORM entities.
- **Errors:** throw a `DomainException` subclass with a stable `code` and a `kind` (`NOT_FOUND`, `BUSINESS_RULE`…), or an `OperationalException` for failures of the system. Nest's HTTP exceptions are a lint error outside `src/shared/http` and `src/shared/filters`. `GlobalExceptionFilter` maps every error to a status and the error envelope.
- **Responses:** `ResponseEnvelopeInterceptor` wraps every result as `{ success, data, timestamp }`. Use `@SkipEnvelope()` to opt out.
- **Input:** validate request bodies with `class-validator` DTOs in `infrastructure/http/http-dto/input/`. The global `ValidationPipe` rejects unknown properties.
- **Versioning:** controllers declare `version: '1'`. Clients choose it with the `Api-Version` header, and `1` is the default. Health checks are `VERSION_NEUTRAL`.
- **Persistence:** TypeORM runs with `synchronize: true` and has no migrations. ORM entities (`*.orm-entity.ts`) stay in `infrastructure/persistence/`, and a mapper converts them to and from the aggregate.
- **Tests:** Vitest, with `*.spec.ts` files next to the code. Globals (`describe`, `it`, `expect`) are enabled.

This project is ESM: relative imports end in `.js`, and `__dirname` doesn't exist (use `import.meta.dirname`).
