# Memoria operativa — Digi-Firma Venezuela

**Última actualización:** 2026-11-29 · **Repositorio:** `medinacaj/digi-firma` (público) · **`main`:** `0a7a15b` (squash de [#37](https://github.com/medinacaj/digi-firma/pull/37)) sobre `d944b2f` (squash de [#36](https://github.com/medinacaj/digi-firma/pull/36)) · **Rama de trabajo:** `claude/gallant-johnson-6pk7mh`, reiniciada desde `main@0a7a15b` tras fusionarse su PR; **lleva trabajo no integrado** (contrato de invitación, helper de pruebas y esta memoria), sin PR abierto.
Esta memoria **no sustituye** al estado real: contrastarla siempre con `git`, issues/PR y CI (ver `AGENTS.md`). Términos: *implementado / probado / integrado / desplegado* según `AGENTS.md`.

## Continuación 2026-12-04 · acceso por teclado de la demo

Base comprobada: `main@232173e`; PR #40 disponible y ajeno a este bloque. La portada de Pages vigente responde HTTP 200 en `https://medinacaj.github.io/digi-firma/`; eso no acredita el despliegue de este cambio. En esta rama, los destinos de la portada son enfocables; elegir una sección después de abrir el menú móvil ya no deja el foco en el enlace oculto. Escape devuelve foco al botón; se mantienen los enlaces nativos, su fragmento y los clics modificados. Pruebas: 117/117 con Node y portada del paquete público (17 archivos) en Chromium local a 320, 390, 768, 1024 y 1440 px. Siguiente acción: revisión y CI del PR; no fusionar ni desplegar desde la tarea. Autenticación, datos, firmas y Pages no cambiaron.

## Qué es hoy el producto
Prototipo web para Venezuela: sitio informativo, panel `/app/` con herramientas locales (SHA-256 de PDF, formatos de cédula/RIF, borradores ficticios en memoria), vista previa estática `/registro/` sin formulario, contratos de backend (autorización multitenant, API sintética, registro, verificación de correo y sesión), esquema SQL con RLS probado en PostgreSQL efímero de CI. **No hay servicio de firma, usuarios reales, proveedor de identidad, backend productivo ni custodia.**

## Estado por capa (evidencia)
| Capacidad | Implementado | Probado | Integrado (`main`) | Desplegado |
|---|---|---|---|---|
| Sitio + panel demo + branding | Sí | CI en `main`; paquete público de 17 archivos | Sí | Pages: run #5 success 2026-11-26 desde `gh-pages` (build de `main@a706c77`). URL pública **no verificada** desde este entorno (host bloqueado). Los cambios posteriores de `main` son contratos y documentos que **no** forman parte del paquete público |
| Vista previa `/registro/` (sin captura de datos) | Sí | Smoke Chromium en CI | Sí | Incluida en el paquete de Pages |
| Contrato de registro y verificación de correo (`trustedSource` obligatorio) | Sí | Local 87/87; CI | **Sí** (`0a7a15b`) | **No** (no es endpoint; fuera del paquete público) |
| Contrato de sesión: login, estado, logout, recuperación | Sí | Local: 22 pruebas + 8 de integración dos personas/dos organizaciones; mutaciones deliberadas detectadas | **Sí** | **No** |
| Contrato de invitación de firmantes (ADR-017) | Sí | Local: 19 pruebas unitarias + 8 de integración; 5 mutaciones unitarias detectadas y, quitando a la vez las capas redundantes, también las de integración. **CI aún no ejecutado** para este código | **No** (rama de trabajo, sin PR) | **No** |
| API: denegación de negocio = 404 uniforme (ADR-014) | Sí | Prueba que falló antes del cambio | **Sí** | **No** |
| Dominio: `request:create` exige autoría a miembros (ADR-016) | Sí | Prueba que falló antes; prueba de flujo ajustada | **Sí** | **No** |
| `SECURITY.md` coherente con repo público; `AGENTS.md`, memoria, decisiones, `PROTECCION-MAIN.md`, comparativa de proveedores | Sí | Presencia exigida por CI | **Sí** | No aplica |
| Proveedor de identidad, email transaccional, persistencia de usuarios, adaptador HTTP | **No** (decisión del propietario) | — | — | — |
| Continuación de MFA, invitación de firmantes, organizaciones del usuario | **No** | — | — | — |
| Firma electrónica real, certificados, PSC/SUSCERTE, custodia cifrada | **No** (bloqueado por gates) | — | — | — |
| Protección de `main` | Documentada (`docs/PROTECCION-MAIN.md`) | — | — | **No aplicada** (ejecución del propietario) |

**Suite local: 114/114** (`node --test`, Node 22): 87 de `main` + 19 invitación + 8 integración de invitaciones. **CI de `main@0a7a15b` (87 pruebas): run #110, 4/4 jobs success** (`checks`, `database` PostgreSQL 16, `browser` Chromium, `public-package`); el árbol fusionado es idéntico a `94b737f`, la cabeza que probó el run #109 del PR.

## Mapa de GitHub (verificado 2026-11-29)
- **PR abiertos: ninguno.** Fusionados el 2026-11-29 con aprobación del propietario: #36 (`d944b2f`, README) y #37 (`0a7a15b`, contratos de registro/sesión + continuidad), ambos squash con SHA esperado fijado. **Cerrados sin fusionar**, con comentario de motivo: #31 (su contenido está en #37), #24 (README cubierto por #35; `SECURITY.md` llevado a #37) y #27 (identidad implementada por #29). Las ramas de #24, #27 y #31 se conservan.
- **Issues abiertos (17, sin cambios):** #1 epic · #2 gobernanza/protección de `main` · #3–#11, #13 backlog · #21 publicación · #22 SaaS · #25 **P0 registro obligatorio** · #28 marca · #34 auditoría v3. No se comentaron ni cerraron issues en esta sesión.
- **Protección de `main`:** sin aplicar (último estado verificado `protected:false`, 2026-11-14); las herramientas de la sesión no crean reglas de rama.

## Criterios del issue #25: qué está cubierto y con qué
Cubiertos **solo con un doble de proveedor en memoria** (`tests/auth-isolation.test.mjs`, no con servicio real): cuenta sin correo verificado y sesión vencida no operan; dos personas y dos organizaciones con denegación cruzada en ambos sentidos; sesión revocada; recuperación que revoca sesiones previas; tokens de un solo uso; no-toma de cuenta por re-registro. Las invitaciones de firmantes tienen contrato y pruebas de integración con el mismo doble (rama de trabajo). **Sin cubrir:** representación de personas jurídicas, MFA de administradores, E2E desktop/móvil con cuentas reales, validación de privacidad y seguridad independiente. No cerrar el issue.

## Notas operativas
- El CI (`.github/workflows/ci.yml`) solo corre en PR hacia `main` y en pushes a `main`, `chore/**`, `feat/**` y `fix/**`: una rama `claude/**` sin PR **no** ejecuta CI.
- Fusiones: squash (convención del repo) con `expectedHeadSha`; antes de fusionar, integrar `main` en la rama del PR y dejar que el CI pruebe esa combinación.
- Desde el contenedor `github.io` está bloqueado: la URL pública de Pages no se puede comprobar. Hay enlaces del README/docs que aún citan `medinacaj/app-web-digi-firma` (nombre anterior del repositorio).
- La autorrevisión de seguridad de los contratos no sustituye una revisión humana independiente.

## Bloqueos reales (requieren al propietario)
1. **Elegir proveedor de identidad** (ADR-005/009): sin él no hay login real, MFA, email transaccional ni persistencia. Insumo: `docs/IDENTIDAD-PROVEEDOR-COMPARATIVA.md` (valoraciones sin contrastar con documentación vigente; requiere revisión legal sobre residencia y disponibilidad para Venezuela).
2. **Aplicar la protección de `main`** en Settings (ADR-010; `docs/PROTECCION-MAIN.md`, ~2 min).
3. Gates legales, dominio, hosting comercial y marca definitiva (`docs/RELEASE-GATES.md`, issues #10, #21, #28).

## Siguiente acción concreta
1. **Con visto bueno del propietario:** abrir PR de `claude/gallant-johnson-6pk7mh` hacia `main` (memoria + contrato de invitación) para que corra el CI —`database` y `browser` no se pueden ejecutar localmente— y fusionar solo con 4/4 en verde.
2. **Sin bloqueo del propietario:** `GET /api/v1/me/organizations` (contrato con el mismo patrón y prueba roja previa) y, después, el diseño de la continuación de MFA a nivel de contrato (la implementación real depende del proveedor).
3. **Con decisión del propietario:** elegir proveedor y, con él, una prueba de concepto del `identityGateway` real contra `tests/auth-isolation.test.mjs` en un entorno desechable y sin datos reales; aplicar la protección de `main`.
4. Corregir los enlaces a `app-web-digi-firma` y confirmar la URL vigente de Pages (Settings → Pages) cuando el propietario pueda comprobarla.
