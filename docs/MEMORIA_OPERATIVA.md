# Memoria operativa — Digi-Firma Venezuela

**Última actualización:** 2026-11-29 · **Repositorio:** `medinacaj/digi-firma` (público) · **Rama de trabajo:** `claude/gallant-johnson-6pk7mh` (parte de `main@279bb52`) · **PR de entrega:** [#37](https://github.com/medinacaj/digi-firma/pull/37), abierto hacia `main`, **sin fusionar**.
Esta memoria **no sustituye** al estado real: contrastarla siempre con `git`, issues/PR y CI (ver `AGENTS.md`). Términos: *implementado / probado / integrado / desplegado* según `AGENTS.md`.

## Qué es hoy el producto
Prototipo web para Venezuela: sitio informativo, panel `/app/` con herramientas locales (SHA-256 de PDF, formatos de cédula/RIF, borradores ficticios en memoria), vista previa estática `/registro/` sin formulario, contratos de backend (autorización multitenant, API sintética, **registro, verificación de correo y sesión**), esquema SQL con RLS probado en PostgreSQL efímero de CI. **No hay servicio de firma, usuarios reales, proveedor de identidad, backend productivo ni custodia.**

## Estado por capa (evidencia)
| Capacidad | Implementado | Probado | Integrado (`main`) | Desplegado |
|---|---|---|---|---|
| Sitio + panel demo + branding | Sí | CI #102 success en `main@279bb52`; paquete de 17 archivos verificado 2026-11-29 | Sí | Pages: run #5 success 2026-11-26 desde `gh-pages` (build de `main@a706c77`). URL pública **no verificada** desde este entorno (host bloqueado) |
| Vista previa `/registro/` (sin captura de datos) | Sí | Smoke Chromium en CI | Sí | Incluida en el paquete de Pages |
| Contrato de registro y verificación de correo | Sí | Local: 7 pruebas. CI del PR #31 success en `cd22a2f` (sin `trustedSource` obligatorio) | **No** (en PR #37) | **No** (no es endpoint; excluido del paquete público) |
| Contrato de sesión: login, estado, logout, recuperación | Sí | Local: 22 pruebas + 8 de integración dos personas/dos organizaciones; mutaciones deliberadas detectadas | **No** (en PR #37) | **No** |
| Corrección API: denegación de negocio = 404 uniforme | Sí | Local: 1 prueba nueva (falló antes del cambio) | **No** (en PR #37) | **No** |
| Política de dominio `request:create` alineada con SQL (ADR-016) y `SECURITY.md` coherente con repo público | Sí | Local: prueba nueva (falló antes), prueba de flujo ajustada | **No** (en PR #37) | **No** |
| Autorización multitenant VE, API sintética, SQL+RLS | Sí | CI (incl. PostgreSQL 16) en `main` | Sí | No (solo laboratorio local/CI) |
| Proveedor de identidad, email transaccional, persistencia de usuarios, adaptador HTTP | **No** (requiere decisión del propietario) | — | — | — |
| Continuación de MFA, invitación de firmantes, organizaciones del usuario | **No** | — | — | — |
| Firma electrónica real, certificados, PSC/SUSCERTE, custodia cifrada | **No** (bloqueado por gates) | — | — | — |

**Suite local: 87/87** (`node --test`, Node 22, 2026-11-29): 48 base de `main` + 7 registro + 22 sesión + 8 integración + 1 API + 1 política `request:create`.

## Mapa de GitHub (verificado 2026-11-29)
- **Issues abiertos:** #1 epic · #2 gobernanza/protección de `main` · #3–#11, #13 backlog producto/seguridad/legal · #21 publicación · #22 SaaS · #25 **P0 registro obligatorio** · #28 marca · #34 auditoría v3.
- **PR abiertos:** [#37](https://github.com/medinacaj/digi-firma/pull/37) esta entrega (**CI run #104 `46225114899`: success, 4/4 jobs** —`checks`, `database` con PostgreSQL 16, `browser` con Chromium y `public-package`— sobre el SHA de código `0ca394a`, verificado el 2026-11-29; los commits posteriores son solo documentación y su CI no estaba verificado al cierre) · #36 README de continuidad (CI verde, `mergeable: clean`, solo README) · #31 contrato de registro (borrador, base obsoleta; **su contenido ya está en #37**) · #27 marca (docs) y #24 aclaración de Pages (docs), de 2026-11-12, probablemente superadas por #29/#35.
- **Protección de `main`:** ausente (`protected:false`, 2026-11-14). Pendiente del propietario.

## Aprobaciones del propietario (2026-11-29, «sí a todo»)
Sobre las seis acciones propuestas: (1) fusionar #37, (2) fusionar #36, (3) cerrar #24 y #27 si se confirma que están superados, (4) proteger `main`, (5) preparar la comparativa de proveedores de identidad, (6) alinear `request:create`; y seguir el PR #37. **Resultado verificado:** (5) y (6) hechas en la rama; (3) comprobado: **#27** está implementado por #29 (misma paleta) y **#24** quedaba parcialmente vigente (su `SECURITY.md` no estaba en `main`; se trajo a #37); (4) **no ejecutable con las herramientas de la sesión** → `docs/PROTECCION-MAIN.md`. Las fusiones y cierres se registran en GitHub; el estado real manda (ver sección siguiente y `git log`).

## Última tarea: contratos de registro y sesión (issue #25)
**Hecho el 2026-11-29 en `claude/gallant-johnson-6pk7mh`:**
1. Merge del PR #31 (`530eb8c`) + `trustedSource` obligatorio (`5b5e6da`, ADR-011).
2. Primitivas compartidas en `server/contract-common.mjs` (`15ae340`, ADR-015); registro sin cambio de comportamiento.
3. `server/session-contract.mjs` + `tests/session-contract.test.mjs` + `tests/auth-isolation.test.mjs` + `ci.yml` (`0db6181`, ADR-013).
4. `server/api-contract.mjs`: `AccessDenied`/`WorkflowError` → `404` uniforme en vez de `500` (`0ca394a`, ADR-014). Era un defecto menor (oráculo de existencia dentro del tenant), no una escalada: no se guardaba ninguna solicitud.
5. Documentación: `AGENTS.md`, esta memoria, `DECISIONES.md`, `PROGRESO.md`, `CONTRATO_REGISTRO_USUARIOS.md`, `REGISTRO_USUARIOS.md` y README (`313c2dd`, `10716ac` y el commit de documentación de este cierre; ver `git log origin/main..HEAD`).
- Criterios del issue #25 cubiertos **por pruebas con doble de proveedor** (no con servicio real): cuenta sin correo verificado y sesión vencida no operan; dos personas y dos organizaciones con denegación cruzada; sesión revocada; recuperación de cuenta. **Siguen sin probar:** invitaciones de firmantes, representación de personas jurídicas, MFA de administradores, E2E desktop/móvil, validación de privacidad y seguridad independiente.

**No verificado / límites:**
- `database` y `browser` no se pueden ejecutar localmente; **sí pasaron en CI** sobre `0ca394a` (run #104). El CI de los commits de solo documentación posteriores (`863c38b` y el de este ajuste) no se verificó.
- Pages en vivo no consultado (host bloqueado desde el contenedor).
- La revisión de seguridad de los contratos es una autorrevisión; falta revisión humana independiente.

## Bloqueos reales (requieren al propietario)
1. **Elegir proveedor de identidad** (ADR-005/009): sin él no hay login real, MFA, email transaccional ni persistencia. Insumo: `docs/IDENTIDAD-PROVEEDOR-COMPARATIVA.md`.
2. **Aplicar la protección de `main`** en Settings (ADR-010; `docs/PROTECCION-MAIN.md`); no es posible desde esta sesión.
3. Gates legales, dominio y hosting comercial (`docs/RELEASE-GATES.md`).

## Siguiente acción concreta
1. **Confirmar el CI del último commit del PR #37** (solo documentación; el de código `0ca394a` ya está en verde) y atender cualquier comentario de revisión.
2. **Sin bloqueo del propietario:** `server/invitation-contract.mjs` — invitación de firmantes (issue #25, punto 7): token de un solo uso con caducidad, vinculado al correo invitado, que **no da acceso sin autenticar**; el invitado debe iniciar sesión con la misma dirección y solo accede al expediente autorizado. Mismo patrón (proveedor y antiabuso inyectados, fail-closed, pruebas, integración con el doble de `auth-isolation`). Después, `GET /api/v1/me/organizations`.
3. **Con decisión del propietario:** elegir proveedor de identidad (y, con él, una prueba de concepto del `identityGateway` real contra `tests/auth-isolation.test.mjs`); aplicar la protección de `main`.
4. Revisar enlaces del README/docs que aún citan `medinacaj/app-web-digi-firma` y la URL de Pages (`…/app-web-digi-firma/`): el repositorio se llama ahora `digi-firma`; confirmar la URL vigente en Settings → Pages.
