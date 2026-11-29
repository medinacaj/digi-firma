# Memoria operativa — Digi-Firma Venezuela

**Última actualización:** 2026-11-29 · **Repositorio:** `medinacaj/digi-firma` (público) · **Rama de trabajo:** `claude/gallant-johnson-6pk7mh` (parte de `main@279bb52`).
Esta memoria **no sustituye** al estado real: contrastarla siempre con `git`, issues/PR y CI (ver `AGENTS.md`). Términos: *implementado / probado / integrado / desplegado* según `AGENTS.md`.

## Qué es hoy el producto
Prototipo web para Venezuela: sitio informativo, panel `/app/` con herramientas locales (SHA-256 de PDF, formatos de cédula/RIF, borradores ficticios en memoria), vista previa estática `/registro/` sin formulario, contratos de backend (autorización multitenant, API sintética, **registro/verificación de correo**), esquema SQL con RLS probado en PostgreSQL efímero de CI. **No hay servicio de firma, usuarios reales, backend productivo ni custodia.**

## Estado por capa (evidencia)
| Capacidad | Implementado | Probado | Integrado (`main`) | Desplegado |
|---|---|---|---|---|
| Sitio + panel demo + branding | Sí | CI #102 success en `main@279bb52`; 17 archivos de paquete verificados 2026-11-29 | Sí | Pages: run #5 success 2026-11-26 desde `gh-pages` (build de `main@a706c77`). URL pública **no verificada** desde este entorno (host bloqueado) |
| Vista previa `/registro/` (sin captura de datos) | Sí | Smoke Chromium en CI | Sí | Incluida en el paquete de Pages |
| Contrato de registro y verificación de correo (`server/registration-contract.mjs`) | Sí | Local: 7 pruebas propias, suite total 55/55 (2026-11-29). CI del PR #31 success en `cd22a2f` (sin la corrección ADR-011) | **No** (en rama de trabajo; PR #31 sigue en borrador) | **No** (no es endpoint; excluido del paquete público) |
| Autorización multitenant VE, API sintética, SQL+RLS | Sí | CI (incl. PostgreSQL 16) | Sí | No (solo laboratorio local/CI) |
| Login, sesión, logout, recuperación, MFA, invitación de firmantes | **No** | — | — | — |
| Proveedor de identidad, email transaccional, persistencia de usuarios | **No** (requiere decisión del propietario) | — | — | — |
| Firma electrónica real, certificados, PSC/SUSCERTE, custodia cifrada | **No** (bloqueado por gates) | — | — | — |

## Mapa de GitHub (verificado 2026-11-29)
- **Issues abiertos:** #1 epic · #2 gobernanza/protección de `main` · #3–#11, #13 backlog producto/seguridad/legal · #21 publicación · #22 SaaS · #25 **P0 registro obligatorio** · #28 marca · #34 auditoría v3.
- **PR abiertos:** #36 README de continuidad (CI verde, `mergeable: clean`, solo README) · #31 contrato de registro (borrador, base obsoleta `d1bda75`; **su contenido ya está en la rama de trabajo**) · #27 marca (docs) y #24 aclaración de Pages (docs), de 2026-11-12, probablemente superadas por #29/#35.
- **Protección de `main`:** ausente (`protected:false`, 2026-11-14). Pendiente del propietario.
- **Sin AGENTS.md / MEMORIA / DECISIONES previos:** creados el 2026-11-29 a partir del estado verificable.

## Última tarea trabajada: integrar el contrato de registro (issue #25, PR #31)
**Hecho el 2026-11-29 (rama `claude/gallant-johnson-6pk7mh`):**
- Merge sin conflictos de `feat/registration-provider-contract-20261112` → commit `530eb8c` (+209 líneas: contrato, 6 tests, doc de contrato, 2 líneas de CI).
- Revisión del código; hallazgo: sin `trustedSource` el contrato llamaba a `abuseGuard` con `undefined`. **Corregido** (ADR-011) con test que falló antes (rojo) y pasa después (verde).
- Pruebas locales: línea base `main` 48/48 → con integración 54/54 → con corrección 55/55; `node --check` OK; build público de 17 archivos sin fugas del contrato.
- Creados `AGENTS.md`, `docs/DECISIONES.md`, esta memoria; `docs/PROGRESO.md`, `docs/CONTRATO_REGISTRO_USUARIOS.md`, README y CI actualizados.
- Commits en `origin/claude/gallant-johnson-6pk7mh`: `530eb8c` (merge del PR #31), `5b5e6da` (corrección ADR-011 + prueba), `313c2dd` (AGENTS/memoria/decisiones/progreso/CI) y el commit de seguimiento que fija estos SHA (`git log origin/main..HEAD`). Push verificado; **sin PR** (no solicitado).

**No verificado / límites:** los jobs `database` y `browser` de CI no se han ejecutado para esta rama: el workflow solo corre en pushes a `main`, `chore/**`, `feat/**`, `fix/**` y en PR hacia `main`, y `claude/**` no figura. Las pruebas de este ciclo son locales (`node --test`). Pages en vivo no consultado (host bloqueado desde el contenedor).

## Bloqueos reales
1. Elegir **proveedor de identidad** (ADR-005/009): sin él no se puede conectar el contrato ni implementar login/sesión reales.
2. **Protección de `main`**, fusión/cierre de PR #31, #36, #24, #27: decisión del propietario.
3. CI de esta rama: requiere abrir PR o renombrar la rama a `feat/**`/`fix/**` (decisión del propietario; no se creó PR).
4. Gates legales, dominio y hosting comercial (ver `docs/RELEASE-GATES.md`).

## Siguiente acción concreta
1. **Sin bloqueo del propietario:** implementar `server/session-contract.mjs` — login, estado de sesión, logout y recuperación como handlers puros con `identityGateway` y `abuseGuard` inyectados, fail-closed, respuestas no enumerativas, sin cookies/JWT, con pruebas (mismo patrón y límites que `registration-contract`), y añadirlo a `ci.yml` y a `docs/CONTRATO_REGISTRO_USUARIOS.md`. Después: prueba de aislamiento 2 usuarios / 2 organizaciones sobre `src/domain/authorization.mjs` (criterio de aceptación de #25).
2. **Con decisión del propietario:** abrir PR de esta rama hacia `main` (o indicar rama `feat/**`) para que corra el CI completo, y resolver la suerte de #31/#24/#27/#36.
3. Revisar enlaces del README/docs que aún citan `medinacaj/app-web-digi-firma` y la URL de Pages `…/app-web-digi-firma/` (el repositorio se llama ahora `digi-firma`; la URL vigente de Pages debe confirmarse en Settings → Pages).
