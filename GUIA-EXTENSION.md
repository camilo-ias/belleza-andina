# Guía de extensión: cambiar la cuenta de comisiones de una asesora activa

Objetivo: `PUT /api/asesoras/:codigo/cuenta` que reemplaza la cuenta vigente de una asesora ACTIVA, sin tocar lo existente.

## Lo que ya existe y debes reutilizar

- **Dominio:** `Advisor.replaceCurrentAccount` (privado) ya archiva la cuenta vigente y crea la nueva. Hoy solo se usa en el reingreso.
- **Invariante:** una sola cuenta vigente. La protege el índice único `uq_commission_accounts_one_current` y `Advisor.restore`.
- **Validación de cuenta:** `AccountDetails` (banco/tipo/número). No dupliques las reglas.
- **Concurrencia:** `AdvisorRepository.save` usa bloqueo optimista (`version`) y lanza `ConcurrentAdvisorUpdateError`.
- **Cifrado:** el número se cifra en el mapper (`infrastructure/persistence/advisor.mapper.ts`). No cifres en otro lado.

## Pasos (en este orden, un commit por paso)

1. **Dominio** (`domain/advisor/advisor.aggregate-root.ts`): agrega el método público `changeAccount(details, now)`. Debe lanzar un error nuevo en `advisor.errors.ts` si el estado no es `ACTIVE`, y llamar a `replaceCurrentAccount`. Prueba en `advisor.aggregate-root.spec.ts`: activa cambia, retirada falla, queda una sola vigente y la anterior pasa a histórica.
2. **Aplicación:** crea `application/commands/change-account/` con `change-account.command.ts` y `change-account.handler.ts` (copia el patrón de `enroll-advisor`). El handler busca por código, llama a `changeAccount` y `repository.save`. Ponle `@Traced()` a `execute`. Si hace falta, agrega `findByCode` al puerto `AdvisorRepository` y a `TypeOrmAdvisorRepository`.
3. **HTTP:** DTO en `infrastructure/http/http-dto/input/` (valida igual que `enroll-advisor.http-dto.ts`) y la ruta en `advisor.controller.ts`. La respuesta solo lleva `banco`, `tipo` y `terminacion`.
4. **Módulo:** registra el handler en `advisors.module.ts`.
5. **Web:** agrega la llamada en `features/advisors/api/`, el esquema Zod reutilizando las reglas de `advisor.rules.ts`, y el formulario con errores por campo (`field.tsx`, `error-summary.tsx`).

## Reglas que no se pueden romper

- Nunca registres ni devuelvas el número completo de cuenta ni el documento; solo los últimos 4 dígitos. No pongas el número en la URL.
- Los errores de validación son 422 con `{"errores":[{"campo","mensaje"}]}`; usa las excepciones de `shared/exceptions`, no `HttpException`.
- No agregues columnas con `synchronize` pensando que bastan en producción (ver RIESGOS R-05): escribe una migración.
- No cambies los contratos de `POST /api/asesoras` ni `POST /api/asesoras/consultas`.
- Textos en español y accesibles: cada error asociado a su campo y anunciado.

## Cómo verificar

```bash
cd apps/api && npm test    # unitarias + integración
cd apps/web && npm test    # cliente
```

Casos mínimos: cambio exitoso, asesora retirada (409), código inexistente (404), número inválido (422), dos cambios simultáneos (uno gana y el otro recibe conflicto) y que la respuesta y los logs no contengan el número completo.
