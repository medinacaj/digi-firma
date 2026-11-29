# Memoria operativa — Digi-Firma Venezuela

**Última actualización:** 2026-11-29 · **Repositorio:** `medinacaj/digi-firma` (público) · **`main`:** `b625a24` (squash de [#38](https://github.com/medinacaj/digi-firma/pull/38)) sobre `0a7a15b` ([#37](https://github.com/medinacaj/digi-firma/pull/37)) y `d944b2f` ([#36](https://github.com/medinacaj/digi-firma/pull/36)) · **Rama de trabajo:** `claude/gallant-johnson-6pk7mh`, sincronizada con `main@b625a24`; **lleva trabajo no integrado** (contrato de organizaciones del usuario y esta memoria) que se entrega en el siguiente PR.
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
| Contrato de organizaciones del usuario `GET /api/v1/me/organizations` (ADR-018) | Sí | Local: 11 unitarias + 5 de integración; 6 mutaciones unitarias detectadas y, quitando a la vez las dos capas de sesión, también las de integración. **CI aún no ejecutado** para este código | **No** (rama de trabajo, sin PR) | **No** |
| Proveedor de identidad, email transaccional, persistencia de usuarios, adaptador HTTP | **No** (decisión del propietario) | — | — | — |
| Continuación de MFA | **No** | — | — | — |
| Firma electrónica real, certificados, PSC/SUSCERTE, custodia cifrada | **No** (bloqueado por gates) | — | — | — |
| Protección de `main` (ruleset `protect-main`, ADR-010) | Sí: **aplicada por el propietario el 2026-11-29** | **Verificación efectiva pendiente** (siguiente PR: `blocked` → `clean`) | No aplica | Aplicada. Vista en capturas: borrado, force push y PR obligatoria (0 aprobaciones); las 4 revisiones automáticas, según el propietario y sin captura |

**Suite local: 130/130** (`node --test`, Node 22): 114 de `main` + 11 de organizaciones + 5 de integración de organizaciones. **CI de `main@b625a24` (114 pruebas): run #112, 4/4 jobs success** (`checks`, `database` PostgreSQL 16, `browser` Chromium, `public-package`).

## Mapa de GitHub (verificado 2026-11-29)
- **PR abiertos: ninguno.** Fusionados el 2026-11-29 con aprobación del propietario, todos squash con SHA esperado fijado y CI 4/4 previo: #36 (`d944b2f`, README), #37 (`0a7a15b`, contratos de registro/sesión + continuidad) y #38 (`b625a24`, invitación de firmantes + memoria). **Cerrados sin fusionar**, con comentario de motivo: #31 (su contenido está en #37), #24 (README cubierto por #35; `SECURITY.md` llevado a #37) y #27 (identidad implementada por #29). Las ramas de #24, #27 y #31 se conservan.
- **Issues abiertos (17, sin cambios):** #1 epic · #2 gobernanza/protección de `main` · #3–#11, #13 backlog · #21 publicación · #22 SaaS · #25 **P0 registro obligatorio** · #28 marca · #34 auditoría v3. No se comentaron ni cerraron issues en esta sesión.
- **Protección de `main`:** aplicada (ver tabla y `docs/PROTECCION-MAIN.md`). **Corrección de mi nota anterior:** decía «sin aplicar» a partir de una comprobación del 2026-11-14 que no reverifiqué; el 2026-11-29 la API ya mostraba `protected: true` (regla de solo dos casillas) y el propietario añadió después PR obligatoria y revisiones automáticas. Desde la sesión solo se ve `protected: true`, no las reglas.

## Criterios del issue #25: qué está cubierto y con qué
Cubiertos **solo con un doble de proveedor en memoria** (`tests/helpers/identity-world.mjs`, no con servicio real): cuenta sin correo verificado y sesión vencida no operan; dos personas y dos organizaciones con denegación cruzada en ambos sentidos; sesión revocada; recuperación que revoca sesiones previas; tokens de un solo uso; no-toma de cuenta por re-registro; invitaciones de firmantes (una invitación no concede acceso por sí sola ni pertenencia a la organización). El listado de organizaciones del usuario tiene contrato y pruebas (rama de trabajo). **Sin cubrir:** representación de personas jurídicas, MFA de administradores, incorporación de miembros a una organización por invitación, E2E desktop/móvil con cuentas reales, validación de privacidad y seguridad independiente. No cerrar el issue.

## Notas operativas
- El CI (`.github/workflows/ci.yml`) solo corre en PR hacia `main` y en pushes a `main`, `chore/**`, `feat/**` y `fix/**`: una rama `claude/**` sin PR **no** ejecuta CI; `database` y `browser` no se pueden ejecutar localmente.
- Fusiones: squash (convención del repo) con `expectedHeadSha`; antes de fusionar, integrar `main` en la rama del PR y dejar que el CI pruebe esa combinación. No reescribir historia: tras un squash, integrar `main` con un merge normal.
- Desde el contenedor `github.io` está bloqueado: la URL pública de Pages no se puede comprobar. Hay enlaces del README/docs que aún citan `medinacaj/app-web-digi-firma` (nombre anterior del repositorio).
- La autorrevisión de seguridad de los contratos no sustituye una revisión humana independiente.

## Bloqueos reales (requieren al propietario)
1. **Elegir proveedor de identidad** (ADR-005/009): sin él no hay login real, MFA, email transaccional ni persistencia. Insumo: `docs/IDENTIDAD-PROVEEDOR-COMPARATIVA.md` (valoraciones sin contrastar con documentación vigente; requiere revisión legal sobre residencia y disponibilidad para Venezuela).
2. Gates legales, dominio, hosting comercial y marca definitiva (`docs/RELEASE-GATES.md`, issues #10, #21, #28).

## Siguiente acción concreta
1. **Con visto bueno del propietario:** abrir PR de `claude/gallant-johnson-6pk7mh` hacia `main` (contrato de organizaciones + esta memoria) y fusionar solo con los 4 jobs del CI en verde. Servirá además de **prueba real de la protección de `main`**: el PR debe verse `blocked` mientras corren las revisiones y `clean` al terminar.
2. **Conviene detenerse antes de construir más contratos:** lo que queda a nivel de contrato (continuación de MFA, adaptador HTTP con cookie `HttpOnly`/CSRF, incorporación de miembros a una organización, representación de personas jurídicas) **depende del proveedor de identidad y del hosting**. Diseñarlo sin esas decisiones es especular. Retomar tras decidirlos.
3. **Con decisión del propietario:** elegir proveedor y, con él, una prueba de concepto del `identityGateway` real contra `tests/auth-isolation.test.mjs` y `tests/invitation-isolation.test.mjs` en un entorno desechable y sin datos reales.
4. Corregir los enlaces a `app-web-digi-firma` y confirmar la URL vigente de Pages (Settings → Pages) cuando el propietario pueda comprobarla.
