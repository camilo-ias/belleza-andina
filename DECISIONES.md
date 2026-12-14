## Decisiones

### D-01 TypeScript en ambas capas: NestJS (API) y React (web)
- **Tema:** stack
- **Contexto:** el corte necesita API y pantalla con las mismas reglas de validación, y debe quedar listo para que otro desarrollador lo extienda.
- **Alternativas consideradas:** Express solo (menos código, pero sin estructura ni DI); Next.js full-stack (un solo proyecto, pero mezcla UI y API en el mismo proceso, que comparte base con pedidos).
- **Decisión:** NestJS para la API y React para la web, los dos en TypeScript.
- **Por qué:** un solo lenguaje permite escribir las mismas reglas con la misma semántica en las dos capas. Nest trae DI, pipes, filtros e interceptores que imponen una estructura que un junior puede seguir.
- **Dónde se ve:** `apps/api`, `apps/web`.

### D-02 Dos aplicaciones independientes, sin workspaces
- **Tema:** arquitectura
- **Contexto:** dos apps en un repositorio y 120 minutos.
- **Alternativas consideradas:** npm workspaces o Nx (comparten código, por ejemplo el esquema de validación, pero exigen tooling y configuración); dos repositorios (sin historia común).
- **Decisión:** `apps/api` y `apps/web`, cada una con su `package.json`, lockfile y Dockerfile.
- **Por qué:** nada de tooling adicional; cada app se instala, prueba y despliega por separado.
- **Consecuencias y trade-offs:** las reglas de validación quedan duplicadas (class-validator en la API y Zod en la web). Lo mitigo probando ambas capas con los mismos casos de 4.1.
- **Dónde se ve:** raíz del repositorio, `README.md`.

### D-03 PostgreSQL en contenedor
- **Tema:** datos
- **Contexto:** el incidente es de concurrencia y la base se comparte con pedidos (hasta 60.000 por hora).
- **Alternativas consideradas:** SQLite embebido (no hace falta Docker, pero escribe en serie: oculta las carreras que causaron el incidente); MongoDB (sin transacciones ni restricciones relacionales tan simples).
- **Decisión:** PostgreSQL 18 en Docker Compose.
- **Por qué:** ofrece restricciones `UNIQUE`, secuencias, bloqueos de fila y un pool de conexiones real, que son los mecanismos que previenen el doble código.
- **Dónde se ve:** `docker-compose.yml`, `apps/api/src/config/typeorm.config.ts`.

### D-04 Arquitectura por capas por módulo (domain / application / infrastructure)
- **Tema:** arquitectura
- **Contexto:** las reglas (reingreso desde la tercera campaña, cálculo de campañas, una cuenta vigente) son el núcleo y deben probarse sin base de datos.
- **Alternativas consideradas:** el controlador + servicio "plano" de Nest (más rápido de escribir, pero mezcla reglas con TypeORM y HTTP).
- **Decisión:** el dominio en TypeScript puro; la aplicación depende del dominio; la infraestructura implementa los puertos.
- **Por qué:** las reglas se prueban con pruebas unitarias rápidas, y la GUIA-EXTENSION se reduce a "copia el patrón del módulo".
- **Dónde se ve:** `apps/api/src/modules/<modulo>/`, `apps/api/AGENTS.md`.

### D-05 CQRS (`@nestjs/cqrs`)
- **Tema:** patrón
- **Contexto:** hay una consulta y una inscripción, y la extensión pedida es "cambiar la cuenta".
- **Alternativas consideradas:** un servicio con varios métodos (menos indirección, pero crece y se toca en cada cambio).
- **Decisión:** la consulta es una query; la inscripción es un command.
- **Por qué:** cambiar la cuenta será un command nuevo que no modifica los existentes. Eso reduce el riesgo de romper lo que ya funciona.
- **Dónde se ve:** `application/commands/`, `application/queries/`.

### D-06 Repositorio como puerto y mapper entre ORM y dominio
- **Tema:** patrón
- **Contexto:** el dominio no debe depender de TypeORM.
- **Alternativas consideradas:** usar la entidad de TypeORM como modelo de dominio (menos código, pero acopla las reglas a la persistencia).
- **Decisión:** clase abstracta `XRepository` en el dominio, `TypeOrmXRepository` en la infraestructura y un mapper entre ambos.
- **Por qué:** los handlers se prueban con un repositorio falso en memoria, y el cifrado de la cuenta queda encapsulado en la infraestructura.
- **Dónde se ve:** `domain/**/*.repository.ts`, `infrastructure/persistence/`.

### D-07 Jerarquía de excepciones y filtro global que asigna el estado HTTP según `kind`
- **Tema:** diseño
- **Contexto:** el contrato exige 400, 409 y 422 con formatos concretos.
- **Alternativas consideradas:** lanzar `HttpException` desde los handlers (acopla el dominio a HTTP).
- **Decisión:** el dominio lanza `DomainException` con un `code` estable y un `kind`. `GlobalExceptionFilter` traduce `CONFLICT` a 409 y `BUSINESS_RULE` a 422.
- **Por qué:** un solo lugar decide el formato del error, y el dominio no conoce HTTP.
- **Consecuencias y trade-offs:** hay que adaptarlo al contrato. Las violaciones de reglas responden 422 con `{"errores":[{campo, mensaje}]}`, y solo el cuerpo mal formado responde 400.
- **Dónde se ve:** `apps/api/src/shared/exceptions/`, `apps/api/src/shared/filters/`.

### D-08 Envoltura de respuesta `{success, data, timestamp}`, desactivable
- **Tema:** diseño
- **Contexto:** el template envuelve todas las respuestas, y el contrato 4.2 define cuerpos sin envoltura.
- **Alternativas consideradas:** quitar la envoltura de toda la API; usar `@SkipEnvelope()` solo en este controlador.
- **Decisión:** `@SkipEnvelope()` en el controlador de asesoras.
- **Por qué:** el contrato manda; el resto del template conserva su convención.
- **Consecuencias y trade-offs:** el cliente HTTP de la web debe aceptar cuerpos sin envoltura en estas rutas.
- **Dónde se ve:** `apps/api/src/shared/http/`.

### D-09 Consulta por POST, nunca por GET
- **Tema:** seguridad
- **Contexto:** el documento no puede aparecer completo en URL ni en registros.
- **Alternativas consideradas:** `GET /asesoras?documento=…` (más REST, pero el documento queda en la URL, en el historial y en los registros de acceso del proxy).
- **Decisión:** `POST /api/asesoras/consultas`, como dice el contrato.
- **Por qué:** el documento viaja en el cuerpo, y el logger del template nunca registra cuerpos.
- **Dónde se ve:** controlador de asesoras, `observability.module.ts` (serializadores).

### D-10 Validación en ambas capas: class-validator (API) y Zod + React Hook Form (web)
- **Tema:** diseño
- **Contexto:** el enunciado pide "las mismas reglas en la pantalla y en la API".
- **Alternativas consideradas:** el mismo esquema Zod en ambas capas (Nest 12 lo acepta con `StandardSchemaValidationPipe`, pero exige un paquete compartido; ver D-02); validar solo en el servidor (peor experiencia y más carga en el cierre).
- **Decisión:** reglas escritas en cada capa y probadas con los mismos casos. La API es la fuente de verdad.
- **Por qué:** la web evita viajes inútiles en hora pico, y la API garantiza la regla aunque alguien la llame sin pasar por la pantalla.
- **Consecuencias y trade-offs:** existe riesgo de divergencia, registrado en RIESGOS.md y mitigado con pruebas espejo.
- **Dónde se ve:** `http-dto/input/`, el esquema Zod de la feature en la web.

### D-11 Versionado por encabezado `Api-Version`
- **Tema:** diseño
- **Contexto:** el contrato fija las rutas `/api/asesoras…`.
- **Alternativas consideradas:** versionado por URL (`/v1/asesoras`, que rompe el contrato).
- **Decisión:** encabezado `Api-Version`, con 1 por defecto.
- **Por qué:** las rutas quedan exactamente como en el contrato y se pueden publicar versiones nuevas sin cambiarlas.
- **Dónde se ve:** `apps/api/src/main.ts`.

### D-12 Configuración validada con Zod al arrancar; secretos por variables de entorno
- **Tema:** seguridad
- **Contexto:** "los secretos se leen de variables de entorno", y el número de cuenta se guarda cifrado.
- **Alternativas consideradas:** leer `process.env` donde se necesite (los errores aparecen en tiempo de ejecución).
- **Decisión:** esquema Zod en `env.validation.ts`. La clave de cifrado se agrega al esquema.
- **Por qué:** si falta la clave, la API no arranca, en vez de guardar cuentas sin cifrar.
- **Dónde se ve:** `apps/api/src/config/env.validation.ts`.

### D-13 Observabilidad: OpenTelemetry, pino y otel-lgtm; registros sin cuerpos
- **Tema:** operación
- **Contexto:** el incidente se reconstruyó con identificadores de solicitud y el p95; hay que medir el p95 del NFR.
- **Alternativas consideradas:** solo `console.log` (no sirve para correlacionar web, API y base); APM comercial (fuera de alcance).
- **Decisión:** trazas, métricas y registros por OTLP; pino con `trace_id`, sin cuerpos, encabezados ni cookies; encabezado `X-Trace-Id` en los errores.
- **Por qué:** permite ver la espera por el pool de conexiones y el p95 en Grafana, sin exponer el documento ni la cuenta.
- **Consecuencias y trade-offs:** un contenedor más; se puede apagar con `OTEL_SDK_DISABLED=true`.
- **Dónde se ve:** `apps/api/src/instrumentation.ts`, `apps/api/src/shared/observability/`.

### D-14 Calidad: oxlint, Prettier y CI en GitHub Actions
- **Tema:** proceso
- **Contexto:** el código debe quedar listo para que otro desarrollador lo extienda.
- **Alternativas consideradas:** ESLint (más reglas disponibles, pero mucho más lento).
- **Decisión:** oxlint, con reglas de dependencias entre capas en la web y `HttpException` prohibido fuera de `shared` en la API; Prettier; CI con un job por app.
- **Por qué:** el linter impone la arquitectura sin depender de que alguien revise cada cambio.
- **Dónde se ve:** `oxlint.json`, `.oxlintrc.json`, `.github/workflows/ci.yml`.

### D-15 Docker Compose para desarrollo y Dockerfiles multi-stage
- **Tema:** operación
- **Contexto:** el evaluador debe levantar todo con pocos comandos.
- **Alternativas consideradas:** instalar Node y PostgreSQL a mano (mayor fricción y errores de versión).
- **Decisión:** `docker compose up -d --build`. La imagen de producción de la web usa nginx sin privilegios.
- **Por qué:** entorno reproducible en un solo comando.
- **Consecuencias y trade-offs:** el Compose es solo para desarrollo; no hay despliegue, y el enunciado no lo pide.
- **Dónde se ve:** `docker-compose.yml`, `apps/*/Dockerfile`.

### D-16 Concurrencia en `advisors`: `UNIQUE` sobre el documento para las inscripciones y `version` para las actualizaciones
- **Tema:** datos
- **Contexto:** el incidente fue de concurrencia: dos INSERT para la misma persona. Además, el reingreso y el cambio de cuenta modifican una fila que ya existe, y dos solicitudes simultáneas pueden pisarse o dejar dos cuentas vigentes.
- **Alternativas consideradas:** comprobar con un SELECT antes de insertar (es justo lo que falló: INCIDENTE, líneas 03 y 08); bloqueo pesimista con `SELECT … FOR UPDATE` (retiene el bloqueo y la conexión, y en el cierre el pool se agotó: línea 04); un `UPDATE` condicionado al estado (`WHERE estado = 'RETIRADA'`), que solo protege esa transición.
- **Decisión:** dos mecanismos que se complementan.
  - `UNIQUE (tipo_documento, numero_documento)`: la base rechaza la segunda inscripción de la misma persona, y la API traduce ese rechazo (`23505`) a un 409.
  - Columna `version`: cada actualización ejecuta `UPDATE … SET …, version = version + 1 WHERE id = :id AND version = :leida`, en la misma transacción que la cuenta. Si el `UPDATE` no afecta ninguna fila, la transacción se revierte y la API responde 409.
- **Por qué:** la unicidad la garantiza la base, sin depender del orden en que lleguen las solicitudes. El bloqueo optimista no retiene conexiones, algo clave con una base compartida con pedidos, y como los conflictos son raros, fallar y volver a consultar sale barato.
- **Consecuencias y trade-offs:** cada mecanismo cubre un caso que el otro no cubre. `version` no evita el doble código, porque en una inscripción nueva todavía no hay fila que versionar, y `UNIQUE` no evita que una actualización pise a otra. En TypeORM 1.1.4, `@VersionColumn` solo incrementa la versión al guardar y no la compara; por eso la comprobación está en el `UPDATE` condicionado del repositorio.
- **Dónde se ve:** `advisor.orm-entity.ts`, `typeorm-advisor.repository.ts`.

## Lo que dejé fuera y por qué

## Si tuviera más tiempo
- Un paquete compartido con el esquema Zod para la API y la web.