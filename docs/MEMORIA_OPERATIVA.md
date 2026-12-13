# Memoria operativa — Digi-Firma Venezuela

**Última actualización:** 2026-12-13 · **Repositorio:** `medinacaj/digi-firma` (público) · **`main`:** `242fae3` ([#47](https://github.com/medinacaj/digi-firma/pull/47), contrato de organizaciones del usuario y verificación de la protección de `main`; CI de `main` 4/4 jobs) sobre `232173e` (#39), `b625a24` (#38), `0a7a15b` (#37) y `d944b2f` (#36) · **Rama de trabajo:** `claude/project-thread-fir8ba`, desde `main@242fae3`, con la regla de un solo escritor de la memoria (ADR-019).
**Un solo escritor (ADR-019):** solo las sesiones de Claude Code editan esta memoria, `DECISIONES.md` y `PROGRESO.md`; las demás herramientas dejan una `## Nota para la memoria` en su PR (ver `AGENTS.md`).
Esta memoria **no sustituye** al estado real: contrastarla siempre con `git`, issues/PR y CI (ver `AGENTS.md`). Términos: *implementado / probado / integrado / desplegado* según `AGENTS.md`. **Convención:** un PR no puede conocer su propio SHA de fusión, así que esta memoria registra las fusiones del PR anterior; el estado real manda.

## Qué es hoy el producto
Prototipo web para Venezuela: sitio informativo, panel `/app/` con herramientas locales (SHA-256 de PDF, formatos de cédula/RIF, borradores ficticios en memoria), vista previa estática `/registro/` sin formulario, contratos de backend (autorización multitenant, API sintética, registro, verificación de correo, sesión e invitación de firmantes), esquema SQL con RLS probado en PostgreSQL efímero de CI. **No hay servicio de firma, usuarios reales, proveedor de identidad, backend productivo ni custodia.**

## Estado por capa (evidencia)
| Capacidad | Implementado | Probado | Integrado (`main`) | Desplegado |
|---|---|---|---|---|
| Sitio + panel demo + branding | Sí | CI en `main`; paquete público de 17 archivos | Sí | Pages: run #5 success 2026-11-26 desde `gh-pages` (build de `main@a706c77`). URL pública **no verificada** desde este entorno (host bloqueado). Los cambios posteriores de `main` son contratos y documentos que **no** forman parte del paquete público |
| Vista previa `/registro/` (sin captura de datos) | Sí | Smoke Chromium en CI | Sí | Incluida en el paquete de Pages |
| Contratos de registro y de sesión (ADR-011, 013) | Sí | Pruebas unitarias + integración; CI | **Sí** (`0a7a15b`) | **No** (no son endpoints; fuera del paquete público) |
| Contrato de invitación de firmantes (ADR-017) | Sí | 19 unitarias + 8 de integración; mutaciones detectadas; **CI del PR #38: 4/4 jobs** sobre `e5368d9` y **CI de `main@b625a24`: run #112, 4/4 jobs** | **Sí** (`b625a24`) | **No** |
| API: 404 uniforme (ADR-014); dominio `request:create` por autoría (ADR-016); `SECURITY.md` coherente; `AGENTS.md`, decisiones, protección de `main` y comparativa documentadas | Sí | Pruebas que fallaron antes del cambio; presencia exigida por CI | **Sí** | No aplica / **No** |
| Contrato de organizaciones del usuario `GET /api/v1/me/organizations` (ADR-018) | Sí | Local: 11 unitarias + 5 de integración; 6 mutaciones unitarias detectadas y, quitando a la vez las dos capas de sesión, también las de integración. CI del PR #47 y de `main@242fae3`: 4/4 jobs | **Sí** (`242fae3`) | **No** |
| Proveedor de identidad, email transaccional, persistencia de usuarios, adaptador HTTP | **No** (decisión del propietario) | — | — | — |
| Continuación de MFA | **No** | — | — | — |
| Firma electrónica real, certificados, PSC/SUSCERTE, custodia cifrada | **No** (bloqueado por gates) | — | — | — |
| Protección de `main` (ruleset `protect-main`, ADR-010) | Sí: aplicada por el propietario el 2026-11-29 | **Reglas efectivas leídas el 2026-12-05** (`GET /rules/branches/main`): borrado, force push, PR obligatoria (0 aprobaciones; merge/squash/rebase) y las 4 revisiones automáticas (`checks`, `database`, `browser`, `public-package`; no estricto). Coincide con lo recomendado. **Comportamiento observado en el PR #47 (2026-12-05):** `blocked` mientras corrían las revisiones y `clean` al terminar las cuatro | No aplica | Aplicada |

**Suite: 130/130** (`node --test`, Node 22). **CI de `main@242fae3`: 4/4 jobs success** (`checks`, `database` PostgreSQL 16, `browser` Chromium, `public-package`).

## Mapa de GitHub (verificado 2026-11-29)
- **PR abiertos (2026-12-13): 8, ninguno de Claude Code** — #40 a #46 y #48, abiertos desde la cuenta del propietario (presumiblemente Codex): plantilla de formulario (#40), accesibilidad y foco (#41, #42, #44, #45, #48), ancho en móvil (#43) y huella SHA-256 del PDF (#46). Tras la fusión de #47, **#41, #42, #44 y #45 tienen conflictos**; #40, #43, #46 y #48 están limpios. Varios editan los documentos de memoria, algo que ADR-019 prohíbe desde el 2026-12-13: antes de fusionarlos hay que pedir a quien los abrió que retire esos cambios y deje la nota en el PR. No se tocan desde Claude Code. **Fusionados:** #36 (`d944b2f`), #37 (`0a7a15b`), #38 (`b625a24`) el 2026-11-29; #39 (`232173e`); #47 (`242fae3`) el 2026-12-05. **Cerrados sin fusionar**, con comentario de motivo: #31, #24 y #27 (ramas conservadas).
- **Issues abiertos (17, sin cambios):** #1 epic · #2 gobernanza/protección de `main` · #3–#11, #13 backlog · #21 publicación · #22 SaaS · #25 **P0 registro obligatorio** · #28 marca · #34 auditoría v3. No se comentaron ni cerraron issues en esta sesión.
- **Protección de `main`:** aplicada y **leída el 2026-12-05 con las cuatro reglas esperadas** (ver tabla y `docs/PROTECCION-MAIN.md`). Mi nota anterior decía «sin aplicar» a partir de una comprobación del 2026-11-14 que no reverifiqué; ya está corregida.

## Criterios del issue #25: qué está cubierto y con qué
Cubiertos **solo con un doble de proveedor en memoria** (`tests/helpers/identity-world.mjs`, no con servicio real): cuenta sin correo verificado y sesión vencida no operan; dos personas y dos organizaciones con denegación cruzada en ambos sentidos; sesión revocada; recuperación que revoca sesiones previas; tokens de un solo uso; no-toma de cuenta por re-registro; invitaciones de firmantes (una invitación no concede acceso por sí sola ni pertenencia a la organización). El listado de organizaciones del usuario tiene contrato y pruebas (integrado, #47). **Sin cubrir:** representación de personas jurídicas, MFA de administradores, incorporación de miembros a una organización por invitación, E2E desktop/móvil con cuentas reales, validación de privacidad y seguridad independiente. No cerrar el issue.

## Notas operativas
- El CI (`.github/workflows/ci.yml`) solo corre en PR hacia `main` y en pushes a `main`, `chore/**`, `feat/**` y `fix/**`: una rama `claude/**` sin PR **no** ejecuta CI; `database` y `browser` no se pueden ejecutar localmente.
- Fusiones: squash (convención del repo) con `expectedHeadSha`; antes de fusionar, integrar `main` en la rama del PR y dejar que el CI pruebe esa combinación. No reescribir historia: tras un squash, integrar `main` con un merge normal.
- Desde el contenedor `github.io` está bloqueado: la URL pública de Pages no se puede comprobar. Hay enlaces del README/docs que aún citan `medinacaj/app-web-digi-firma` (nombre anterior del repositorio).
- **GitHub desde la sesión (desde 2026-12-05):** las herramientas MCP de GitHub fueron retiradas; se usa `gh api` con REST (GraphQL está rechazado, así que `gh pr`, `gh issue`, etc. no sirven). Con REST sí se pueden **leer** las reglas de `main` (`rules/branches/main`) y los archivos de cada PR. Las suscripciones a actividad de PR siguen disponibles.
- La autorrevisión de seguridad de los contratos no sustituye una revisión humana independiente.

## Bloqueos reales (requieren al propietario)
1. **Elegir proveedor de identidad** (ADR-005/009): sin él no hay login real, MFA, email transaccional ni persistencia. Insumo: `docs/IDENTIDAD-PROVEEDOR-COMPARATIVA.md` (valoraciones sin contrastar con documentación vigente; requiere revisión legal sobre residencia y disponibilidad para Venezuela).
2. Gates legales, dominio, hosting comercial y marca definitiva (`docs/RELEASE-GATES.md`, issues #10, #21, #28).

## Siguiente acción concreta
1. **Bloqueante, del propietario:** elegir proveedor de identidad (insumo: `docs/IDENTIDAD-PROVEEDOR-COMPARATIVA.md`) y avanzar la revisión legal. Lo que queda a nivel de contrato (MFA, adaptador HTTP con cookie `HttpOnly`/CSRF, miembros de organización, personas jurídicas) depende de ello; no construir más contratos antes.
2. **PR de Codex (#40 a #48):** aplicar ADR-019. Pedir que retiren los cambios en los documentos de memoria, resuelvan los conflictos de #41, #42, #44 y #45 sincronizando con `main`, y dejen su `## Nota para la memoria`. Tras cada fusión, Claude Code incorpora la nota.
3. Con el proveedor elegido: prueba de concepto del `identityGateway` real contra `tests/auth-isolation.test.mjs` y `tests/invitation-isolation.test.mjs`, en un entorno desechable y sin datos reales.
4. Corregir los enlaces a `app-web-digi-firma` y confirmar la URL vigente de Pages (Settings → Pages) cuando el propietario pueda comprobarla.
