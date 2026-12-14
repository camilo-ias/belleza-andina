# Diseño del dominio: inscripción de asesoras

Propuesta inicial de modelado (DDD) para el corte descrito en `enunciado-candidato.md`. Los identificadores del código van en inglés; lo que dicta el contrato del enunciado (rutas, campos JSON, valores de `estado`, mensajes para la líder) se queda en español.

Estado: **diseño**. Solo existen `AdvisorsModule` y `AdvisorController` (vacío). Los puntos marcados con 🔶 requieren validación.

---

## 1. Resumen del dominio y reglas de negocio

**Problema.** Una persona (tipo + número de documento) debe tener **un único código de asesora para siempre**. La aplicación anterior dejó personas con dos códigos activos.

**Casos de uso**
- `LookupAdvisor` (`POST /api/asesoras/consultas`): devuelve `NO_REGISTRADA`, `ACTIVA` o `RETIRADA`; si está retirada, indica si puede reingresar y desde qué campaña.
- `EnrollAdvisor` (`POST /api/asesoras`): crea una asesora nueva o registra el reingreso de una retirada.

**Actores.** La líder de zona (único usuario del corte; su autenticación ya existe y queda fuera). La asesora es sujeto del dominio, no usuaria. Pedidos y comisiones son sistemas vecinos que solo ven el `code`.

| # | Regla | Fuente |
|---|---|---|
| R1 | Una persona (tipoDoc + numDoc) tiene un solo código, nunca reasignado | §4.3 |
| R2 | El código es `A-NNNNNN`, consecutivo a partir del mayor existente | §4.3 |
| R3 | Campaña `AAAA-CC` con CC entre 01 y 18; tras 2026-18 sigue 2027-01 | §4.3 |
| R4 | Puede reingresar a partir de la 3.ª campaña siguiente a la de retiro. Recupera el código y queda ACTIVA | §4.3 |
| R5 | Se registra la campaña de reingreso | §4.3 |
| R6 | Una asesora tiene **una sola cuenta de comisiones vigente** | §4.3 |
| R7 | Activa → 409. Retirada que aún no puede reingresar → 409 | §4.2 |
| R8 | Nueva: todo obligatorio salvo correo. Reingreso: sin `fechaNacimiento`; celular, correo y cuenta opcionales (se conservan) | §4.2 |
| R9 | Validaciones: documento por tipo, nombres, ≥18 años el día de la inscripción, celular, correo, zona ∈ catálogo, cuenta según tipo y banco | §4.2 |
| R10 | Documento y cuenta nunca completos en respuestas, logs, URL ni navegador (solo últimos 4). Cuenta cifrada en BD. Secretos en variables de entorno | §6 |

**Verificación con los datos de ejemplo.** Retiro 2026-16 + 3 = 2027-01 = campaña vigente → Gloria puede reingresar. Yuliana (retiro 2026-17) podría desde 2027-02 → 409. María Eugenia (retiro 2025-09) puede. Se cuenta en índice absoluto `año*18 + CC`.

---

## 2. Hallazgos sobre el DDD actual del repositorio

Módulo de referencia: `apps/api/src/modules/tasks/` (`AGENTS.md` pide seguirlo).

| Aspecto | Cómo lo hace el repo | Evidencia |
|---|---|---|
| Capas | `domain/` sin Nest ni TypeORM; `application/` con `commands/`, `queries/`, `views/`; `infrastructure/` con `http/`, `persistence/`, `<mod>.module.ts` | árbol de `tasks/` |
| Aggregate root | Constructor privado + `props`, fábrica `create()` y `restore(props)`, getters con primitivos, métodos de negocio que mutan y lanzan errores | `task.aggregate-root.ts` |
| Identidad | La genera el dominio (`randomUUID()` en `Task.create`) | ídem |
| Tiempo | Inyectado como parámetro (`now = new Date()`) | `create`, `complete` |
| Value Objects | Constructor privado, `static create(raw)` valida y normaliza, `equals()`. Constantes (`MAX_LENGTH`) reutilizadas por DTO y ORM | `task-title.value-object.ts` |
| Errores | `DomainException` con `code` estable y `kind`. `STATUS_BY_KIND`: CONFLICT→409, BUSINESS_RULE→422, BAD_REQUEST→400 | `task.errors.ts`, `status-by-kind.ts` |
| Repositorio | Puerto = clase abstracta en `domain/`; implementación TypeORM enlazada con `{ provide, useClass }` | `task.repository.ts`, `tasks.module.ts` |
| Persistencia | `*.orm-entity.ts` separado + `Mapper` estático `toDomain`/`toOrmEntity` | `persistence/` |
| CQRS | Un command/query por carpeta con su handler. `@Traced()` en cada `execute`. Queries devuelven *views* | `application/` |
| Controller | Solo despacha por `CommandBus`/`QueryBus`, `version: '1'` | `task.controller.ts` |
| Entrada | DTO `class-validator` para forma; el dominio re-valida sus reglas | `create-task.http-dto.ts` |
| Pruebas | Vitest, `*.spec.ts` junto al código; handlers con repositorio en memoria que extiende el puerto | `complete-task.handler.spec.ts` |
| Esquema | `synchronize: true`, sin migraciones | `typeorm.config.ts` |
| Eventos de dominio | **No hay** (`CqrsModule` instalado pero sin uso) | — |
| Transacciones / concurrencia | **No hay**: solo `save()` y `findById()` | — |

### Diferencias entre el repo y lo que pide el enunciado

1. **Envoltorio de respuesta.** El repo envuelve todo en `{success, data, timestamp}` y los errores en `{success:false, error:{code,message,details}}`. El contrato pide JSON plano. `@SkipEnvelope()` cubre el éxito; para los errores no hay salida: `ApplicationExceptionMapper` siempre produce el formato envoltorio.
2. **422 por campo.** El `ValidationPipe` global produce `ValidationException` (400, mapa `fields`). El contrato reserva 400 para cuerpo mal formado y 422 para reglas, con `{errores:[{campo,mensaje}]}` y mensajes en español. Hace falta un error de dominio nuevo (kind `BUSINESS_RULE` → 422) con `errores[]`.
3. **Los VO lanzan al primer error.** Para devolver todos los errores por campo hay que acumular antes de lanzar.
4. **Repositorio sin concurrencia.** Solo `save`/`findById`: exactamente el patrón SELECT-then-INSERT que falló en el incidente. Requiere apoyo de la BD.
5. **`synchronize: true` sin migraciones.** Los índices únicos parciales y las secuencias pueden no generarse solo con decoradores TypeORM.

---

## 3. Bounded Contexts

**Uno solo en este corte: `advisors` (Inscripción de asesoras)**, módulo `modules/advisors/`. El enunciado limita el alcance a un corte vertical; partirlo sería complejidad accidental.

| Contexto | Estado | Relación |
|---|---|---|
| **Inscripción de asesoras** | A construir | — |
| Pedidos | Externo, comparte la BD | Referencia a la asesora solo por `code` (conformista) |
| Pago de comisiones | Externo | Consume la cuenta vigente. Fuera de alcance |
| Autenticación de líderes | Externo, ya existe | Fuera de alcance |
| Retiro por inactividad | Externo | Llega como dato (`WITHDRAWN` + campaña). No se modela `withdraw()` 🔶 P6 |

---

## 4. Modelo de dominio

### Glosario de traducción

| Español (enunciado) | Inglés (código) |
|---|---|
| Asesora | `Advisor` |
| CuentaComisiones | `CommissionAccount` |
| Campaña / vigente | `Campaign` / current campaign |
| Código de asesora | `AdvisorCode` |
| Documento | `IdDocument` |
| Zona | `Zone` |
| Consulta | `Lookup` |
| Inscripción / Reingreso | `Enrollment` / `Reentry` |
| Retiro / Retirada | `Withdrawal` / `WITHDRAWN` |
| `ACTIVA` / `RETIRADA` | `ACTIVE` / `WITHDRAWN` en dominio; la capa HTTP traduce a los valores del contrato |

### Aggregate: `Advisor` (root) con `CommissionAccount` dentro

**Por qué la cuenta va dentro de la asesora.** R6 (una sola vigente) la debe garantizar un único límite transaccional, y la inscripción crea ambas en la misma operación. La cuenta es una entidad con identidad propia y ciclo de vida (vigente → reemplazada), que es el cambio de cuenta de la Parte 3. El agregado sigue pequeño.

**`Advisor` (Aggregate Root)**

| | |
|---|---|
| Identidad | `AdvisorCode` (`A-NNNNNN`): clave natural, inmutable, nunca reasignada |
| Atributos | `document: IdDocument`, `firstNames`, `lastNames` (`PersonName`), `birthDate`, `mobilePhone`, `email \| null`, `zone`, `status: ACTIVE\|WITHDRAWN`, `enrollmentCampaign`, `withdrawalCampaign \| null`, `reentryCampaign \| null`, `accounts: CommissionAccount[]` |
| Fábrica | `Advisor.enroll(data, code, currentCampaign, today)` → ACTIVE |
| Comportamiento | `reenter(changes, currentCampaign)`, `evaluateReentry(currentCampaign): {allowed, earliestCampaign}`, `currentAccount()`; a futuro `changeAccount(newAccount)` |
| Invariantes | Siempre exactamente 1 cuenta vigente. Solo una WITHDRAWN puede reingresar. Reingreso exige `current ≥ withdrawal + 3`. Mayor de edad al inscribir. Reingresar no cambia código, documento ni fecha de nacimiento |
| Errores | `AdvisorAlreadyActiveError` (CONFLICT), `ReentryNotAllowedYetError` (CONFLICT, con `earliestReentryCampaign`), `DuplicateAdvisorError` (CONFLICT), `AdvisorUnderageError`, `AdvisorNotFoundError` |

**`CommissionAccount` (entidad interna)**: `id` (uuid), `bank`, `type` (`SAVINGS|CHECKING|WALLET`; el contrato usa `AHORROS|CORRIENTE|BILLETERA`), `number`, `isCurrent`, `currentSince`, `replacedAt | null`. Solo se reemplaza desde el agregado.

### Value Objects

| VO | Contiene | Validación | Por qué VO |
|---|---|---|---|
| `Campaign` | `year`, `number (1-18)` | Formato `AAAA-CC`; `next()`, `plus(n)`, `ordinal()`, `compareTo()` con módulo 18 | Inmutable, sin identidad; concentra R3 y R4, lo más fácil de equivocar |
| `AdvisorCode` | `A-NNNNNN` | Formato | Es la identidad; se compara por valor |
| `IdDocument` | `type`, `number` | CC 6-10 dígitos sin cero inicial; CE 6-7; PPT 7-10; `last4` | Identidad natural de la persona, no de la entidad |
| `PersonName` | texto | 2-60; letras, espacios, tildes, ñ, apóstrofo | Reutilizable en nombres y apellidos |
| `MobilePhone` | 10 dígitos | Empieza por 3; `last4` | Dato sensible |
| `Email` | texto | Formato válido | |
| `BirthDate` | fecha | `isAdult(today)` (≥18 el día de inscripción) | Depende de la fecha inyectada |
| `Zone` | texto | ∈ catálogo | |
| `AccountDetails` | banco, tipo, número | AHORROS/CORRIENTE: BANCOLOMBIA, DAVIVIENDA, BOGOTA, BBVA, 9-16 dígitos. BILLETERA: NEQUI/DAVIPLATA, 10 dígitos con 3 inicial; `last4` | La validación combinada es una sola regla |

### Puertos y servicios

- **Sin servicio de dominio**: las reglas caben en `Advisor` y `Campaign`.
- `AdvisorRepository` (único repositorio): `findByDocument(doc)`, `add(advisor)` (INSERT; lanza `DuplicateAdvisorError` ante violación de unicidad), `save(advisor)` (UPDATE con control de versión). `CommissionAccount` no tiene repositorio.
- `AdvisorCodeGenerator`: secuencia de PostgreSQL detrás de un puerto.
- `ZoneCatalog`, `CurrentCampaign`: puertos de solo lectura.
- `SensitiveDataProtector`: cifrado y hash, en infraestructura.
- **Sin eventos de dominio**: ningún requisito los consume y el repo no los usa.

### Relaciones

```
Advisor (AR) ──1───0..n──> CommissionAccount   (composición; exactamente 1 vigente)
Advisor ──usa──> IdDocument, PersonName, MobilePhone, Email, BirthDate, Zone,
                 Campaign (enrollment / withdrawal / reentry), AdvisorCode
CommissionAccount ──usa──> AccountDetails
Handler ──lee──> ZoneCatalog, CurrentCampaign (puertos de solo lectura)
Pedidos / Pago de comisiones ──referencian por code (sin referencia de objeto)──> Advisor
```

---

## 5. Modelo de persistencia (distinto del de dominio)

**Tabla `advisors`**

| Columna | Tipo | Notas |
|---|---|---|
| `code` | `varchar(8)` PK | `A-NNNNNN`, tomado de la secuencia |
| `document_type` | `varchar(3)` | CHECK (CC, CE, PPT) |
| `document_hash` | `char(64)` | HMAC-SHA256 del número con *pepper* de variable de entorno |
| `document_last4` | `char(4)` | Para mostrar |
| `first_names`, `last_names` | `varchar(60)` | |
| `birth_date` | `date` | |
| `mobile_phone` | `varchar(10)` | 🔶 P4: ¿cifrar? |
| `mobile_phone_last4` | `char(4)` | |
| `email` | `varchar(254)` null | |
| `zone` | `varchar(10)` | FK a `zones` o validación por catálogo 🔶 P7 |
| `status` | `varchar(10)` | CHECK |
| `enrollment_campaign` | `char(7)` | `AAAA-CC` |
| `withdrawal_campaign` | `char(7)` null | CHECK: obligatoria si `status = WITHDRAWN` |
| `reentry_campaign` | `char(7)` null | |
| `version` | `int` | Bloqueo optimista |
| `created_at`, `updated_at` | `timestamptz` | |

- `UNIQUE (document_type, document_hash)`: defensa real de R1 y también índice del camino caliente (búsqueda por documento).
- Secuencia `advisor_code_seq`, inicializada por encima del mayor código de la semilla. 🔶 P2: puede dejar huecos.

**Tabla `commission_accounts`**

| Columna | Tipo | Notas |
|---|---|---|
| `id` | `uuid` PK | |
| `advisor_code` | `varchar(8)` FK → `advisors.code` | |
| `bank` | `varchar(20)` | |
| `type` | `varchar(10)` | CHECK |
| `account_number_encrypted` | `bytea` | AES-256-GCM, clave de variable de entorno; IV + tag |
| `account_number_last4` | `char(4)` | |
| `is_current` | `boolean` | |
| `current_since`, `replaced_at` | `timestamptz` | `replaced_at` nulo mientras esté vigente |

- Índice único parcial `UNIQUE (advisor_code) WHERE is_current`: defensa de R6.

**Otros:** `zones` (tabla o lista de solo lectura, 🔶 P7). Campaña vigente (variable de entorno o configuración, 🔶 P8).

**Semilla.** Carga de 4.1 pasando por el mismo hash y cifrado del repositorio; idempotente en cada arranque (el UNIQUE evita duplicar personas). `Mapper` de infraestructura: `AdvisorOrmEntity` + `CommissionAccountOrmEntity` ↔ agregado. Hash y cifrado en infraestructura, nunca en el dominio.

---

## 6. Decisiones arquitectónicas

| ID | Decisión | Requisito | Patrón del repo | Por qué |
|---|---|---|---|---|
| D-01 | Un contexto y un módulo `advisors` | §1 (un solo corte) | `modules/tasks/` | Evita fragmentación sin beneficio |
| D-02 | `Advisor` único agregado; `CommissionAccount` entidad interna | R6, R8 | Aggregate root + `restore` | La invariante de una sola vigente y la creación atómica caben en un límite transaccional |
| D-03 | `Campaign` como VO con aritmética de ordinal | R3, R4 | VO con `create`/`equals` | Es la lógica más fácil de equivocar (cambio de año); se prueba aislada con los casos de 4.1 |
| D-04 | Validar el conjunto de datos y acumular errores por campo antes de lanzar | §4.2 (422 con `errores[]`) | VO `create` valida; difiere: el repo lanza al primero | Los VO se mantienen; un paso agregador los llama todos. Sin cambio global |
| D-05 | DTO HTTP solo valida forma → 400; reglas en dominio → 422 | §4.2 | DTO `class-validator` + dominio re-valida | Una sola fuente de reglas. La pantalla las replica con Zod (no hay paquete compartido) |
| D-06 | `UNIQUE(document_type, document_hash)` + `add()` que traduce la violación a `DuplicateAdvisorError`; el handler relee y resuelve | R1, incidente | Puerto de repositorio | Única defensa correcta ante concurrencia |
| D-07 | Código desde secuencia PostgreSQL detrás de un puerto | R2 | Puerto en dominio, implementación en infraestructura | "Mayor + 1" repite la carrera. Costo: posibles huecos |
| D-08 | Búsqueda por HMAC del documento; cuenta cifrada con AES-GCM; ambos con terminación aparte | R10 | Mapper en infraestructura | La búsqueda necesita determinismo y el cifrado aleatorio no lo da. Claves en `env.validation.ts` |
| D-09 | Bloqueo optimista (`version`) en reingreso | R7 | — | Dos reingresos simultáneos: uno falla con 409 |
| D-10 | Sin eventos de dominio | — | El repo no los usa | Nadie los consume; se pueden agregar después |
| D-11 | Zonas y campaña vigente como puertos de lectura | R9, §4.3 | Puertos abstractos | No son agregados; dominio sin configuración |
| D-12 | `@SkipEnvelope()` y mapper específico para el 422 | §4.2 | `@SkipEnvelope()`, mappers del filtro | El contrato manda. 🔶 P9: tocar `shared/filters` es transversal |
| D-13 | Sin `Leader`, `Order` ni historial de campañas | alcance | — | Ningún caso de uso lo requiere |

**Validación arquitectónica.** La lógica queda en el dominio (`Campaign`, `Advisor.reenter`, VO); los handlers solo orquestan, igual que `CompleteTaskHandler`. Un agregado pequeño y ningún acoplamiento entre contextos. Las dos restricciones de BD se justifican: sin ellas se reproduce el incidente. Lo que añade peso respecto al repo: concurrencia, cifrado, secuencia y formato de error de contrato.

---

## 7. Riesgos, ambigüedades y preguntas pendientes

| # | Ambigüedad | Propuesta por defecto |
|---|---|---|
| P1 | **Campaña de ingreso en el reingreso**: la 201 devuelve `campanaIngreso`; ¿original o vigente? | Devolver la original y registrar `reentryCampaign` aparte |
| P2 | **Huecos en el código** con secuencia | Aceptar huecos; la unicidad pesa más |
| P3 | **Cierre de campaña**: ¿`campanaIngreso` es la vigente o la siguiente? | La vigente configurada, como dice el glosario |
| P4 | **Celular**: ¿cifrado? El enunciado solo lo exige para documento (no en claro en respuestas) y cuenta | Celular en claro, solo se expone la terminación. Documento solo como hash + terminación |
| P5 | **Reingreso**: ¿nombres, apellidos y zona obligatorios? | Obligatorios; se pueden corregir (el formulario precarga para confirmar o corregir) |
| P6 | ¿Se modela `withdraw()`? | No; solo se restauran asesoras ya retiradas |
| P7 | **Zonas**: ¿tabla o configuración? | Lista de solo lectura cargada con la semilla, sin repositorio |
| P8 | **Campaña vigente**: ¿env o BD? | Variable de entorno validada con Zod en `env.validation.ts` |
| P9 | **Envoltorio y errores**: contrato JSON plano y `{errores:[]}` vs filtro global | Saltar el envoltorio en estos endpoints; decidir mapper nuevo o filtro local |
| P10 | **Reintento del cliente**: ¿409 aceptable o se quiere idempotencia (`Idempotency-Key`)? | No incluirlo en el modelo; `@nestjs/idempotency` queda como opción |
| P11 | **Sin migraciones**: `synchronize` no siempre crea índices parciales ni secuencias | Declarar lo posible en decoradores y documentar el resto |
| P12 | Consulta `ACTIVA` devuelve solo `codigo` y `nombres` | Respetar el contrato |

Las que más cambian el diseño: **P1, P3, P5, P9 y P10**.

**Riesgos técnicos principales:** carrera de unicidad (mitigada con D-06); pérdida o rotación de la clave de cifrado o del pepper (si cambia el pepper, los hashes dejan de coincidir); logs que filtren documento o cuenta (revisar `pino-http` y que el body no se registre); límite de conexiones compartido con pedidos.

---

## 8. Estructura de archivos propuesta

```text
apps/api/src/modules/advisors/
├── domain/
│   ├── advisor/
│   │   ├── advisor.aggregate-root.ts          (+ .spec.ts)
│   │   ├── commission-account.entity.ts
│   │   ├── advisor.errors.ts
│   │   ├── advisor.repository.ts              # port
│   │   ├── advisor-code.generator.ts          # port
│   │   ├── zone-catalog.ts                    # read-only port
│   │   └── current-campaign.ts                # read-only port
│   └── value-object/
│       ├── campaign.value-object.ts           (+ .spec.ts)
│       ├── advisor-code.value-object.ts
│       ├── id-document.value-object.ts
│       ├── person-name.value-object.ts
│       ├── mobile-phone.value-object.ts
│       ├── email.value-object.ts
│       ├── birth-date.value-object.ts
│       ├── zone.value-object.ts
│       └── account-details.value-object.ts    # bank + type + number
├── application/
│   ├── commands/enroll-advisor/{enroll-advisor.command,enroll-advisor.handler,enroll-advisor.handler.spec}.ts
│   ├── queries/lookup-advisor/{lookup-advisor.query,lookup-advisor.handler}.ts
│   ├── views/{advisor-lookup.view.ts, enrollment.view.ts}
│   └── ports/sensitive-data-protector.ts      # encryption + hashing
└── infrastructure/
    ├── http/
    │   ├── advisor.controller.ts              # ya creado (vacío)
    │   └── http-dto/input/{lookup-advisor.http-dto.ts, enroll-advisor.http-dto.ts}
    ├── persistence/
    │   ├── advisor.orm-entity.ts
    │   ├── commission-account.orm-entity.ts
    │   ├── advisor.mapper.ts
    │   ├── typeorm-advisor.repository.ts
    │   ├── pg-advisor-code.generator.ts
    │   └── seed/advisors.seed.ts
    ├── security/aes-gcm-protector.ts
    └── advisors.module.ts                     # ya creado
```

Además: `app.module.ts` (módulo ya registrado), `config/env.validation.ts` (claves de cifrado, pepper, campaña vigente) y, según P9, `shared/`.

Errores de dominio: códigos estables `ADVISOR_ALREADY_ACTIVE`, `REENTRY_NOT_ALLOWED_YET`, `DUPLICATE_ADVISOR`, etc. Los comentarios van en inglés (como en `tasks/`) y los mensajes para la líder en español, en la capa HTTP.

---

## 9. Avance de implementación

- [x] `AdvisorsModule` (`infrastructure/advisors.module.ts`), registrado en `AppModule`.
- [x] `AdvisorController` vacío (`@Controller({ path: 'asesoras', version: '1' })`).
- [ ] Dominio (`Campaign`, `Advisor`, VO, errores, puertos).
- [ ] Aplicación (comando de inscripción, consulta).
- [ ] Persistencia, cifrado, semilla.
- [ ] Rutas del controlador.
