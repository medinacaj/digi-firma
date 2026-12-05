# Registro obligatorio: contrato de identidad (sin despliegue)

**Estado 2026-11-29:** contratos de **registro**, **sesión** e **invitación de firmantes** integrados en `main` (PRs #37 y #38, CI 4/4 en verde); el de **organizaciones del usuario** está implementado y probado localmente (130/130 en la suite) en la rama de trabajo `claude/gallant-johnson-6pk7mh`, **aún no integrado**. Ninguno está desplegado ni es un servicio de registro público.

## Implementado en esta fase

`server/registration-contract.mjs` ofrece el **adaptador puro de servidor** `createRegistrationContract({ identityGateway, termsVersion, abuseGuard })`. Al no recibir las tres dependencias **falla durante la inicialización**, evitando el registro inseguro por defecto.

| Acción de contrato | Comportamiento de la capa | Lo que sigue faltando |
|---|---|---|
| `POST /api/v1/auth/register` | Valida `email`, `password` (12 a 1024), `countryCode='VE'`, aceptación de términos y versión esperada; rechaza claves extra como `role` y `tenantId` | Proveedor de identidad aprobado, entrega de confirmación, tratamiento de datos y persistencia segura |
| `POST /api/v1/auth/verify-email` | Valida la forma del token y delega verificación al proveedor | Token aleatorio de un solo uso, hash en servidor, caducidad, revocación y límites de reintentos |
| Antienumeración | Responde con `202 CHECK_EMAIL` ante alta aceptada, sin devolver existencia de cuenta ni email | El proveedor también debe ocultar resultados duplicados y coordinar políticas de reintentos |
| Antiautomación | Requiere `abuseGuard` inyectado y deniega al rechazarlo | Aplicar límites **persistentes**, rate limit por IP/cuenta y protección ante bots en infraestructura |
| Errores de proveedor | Devuelve error genérico `IDENTITY_UNAVAILABLE` sin detalles SQL o contraseñas | Observabilidad segura, métricas anonimizadas y alertas |
| Fuente de confianza (`trustedSource`) | Si falta o no es un string no vacío, responde `503 IDENTITY_UNAVAILABLE` **antes** de validar el cuerpo o consultar antiabuso/proveedor (ADR-011, 2026-11-29) | El adaptador HTTP real debe derivarla de la entrada validada, no de JSON ni de `X-Forwarded-For` sin comprobar |

**Importante:** el contrato recibe `trustedSource` del futuro adaptador HTTP de confianza, nunca de campos libres del JSON ni de cabeceras proxy sin validar. El código no crea cookies ni emite JWT. Está prohibido conectar directo este objeto a navegador o GitHub Pages; el backend productivo debe seleccionar tecnología, definir protección CSRF/Origin/CORS, sesión `HttpOnly`/`Secure`/SameSite según arquitectura, y perfiles de seguridad.

## Contrato de sesión (2026-11-29)

`server/session-contract.mjs` ofrece `createSessionContract({ identityGateway, abuseGuard })`. Falla al inicializar si falta el antiabuso o cualquiera de los cinco métodos del proveedor (`authenticate`, `resolveSession`, `revokeSession`, `requestRecovery`, `confirmRecovery`). Las primitivas de validación comunes viven en `server/contract-common.mjs`.

| Ruta | Comportamiento | Lo que debe garantizar el proveedor / adaptador |
|---|---|---|
| `POST /api/v1/auth/login` | Cuerpo exacto `{email,password}`; `200 AUTHENTICATED` solo con resultado `authenticated` y handle bien formado. Contraseña errónea, cuenta inexistente y `mfa_required` dan el mismo `401 INVALID_CREDENTIALS`. `unverified_email` da `403 EMAIL_NOT_VERIFIED` y nunca crea sesión. Resultado desconocido o malformado: `503`. | `unverified_email` solo tras credenciales correctas; hashing resistente a fuerza bruta; tiempos no distinguibles; sesión de duración limitada |
| `GET /api/v1/auth/session` | `200 SESSION_ACTIVE` solo si `active===true` y `emailVerified===true`; `403` si el correo no está verificado; cualquier otra cosa `401 NO_SESSION`. No expone usuario, organización ni rol. | Derivar el actor (usuario/organización/rol) de la sesión viva, no de campos del cliente |
| `POST /api/v1/auth/logout` | `200 LOGGED_OUT`; sin handle válido es idempotente. Si la revocación no se confirma (`true`) responde `503`: nunca se reporta un cierre no confirmado. | Revocación efectiva e inmediata |
| `POST /api/v1/auth/recovery` | Misma respuesta `202 CHECK_EMAIL` exista o no la cuenta. | Enviar el mensaje solo si procede, sin diferencias observables de tiempo |
| `POST /api/v1/auth/recovery/confirm` | Cuerpo exacto `{token,newPassword}`, contraseña con la política mínima; `200 PASSWORD_RESET` o `400 RECOVERY_FAILED`. | Token de un solo uso con caducidad y **revocar todas las sesiones previas** al restablecer |

Reglas comunes: cada ruta responde `404` si no existe; se exige `trustedSource` (si falta, `503` antes de tocar nada); la forma inválida se rechaza (`422`) antes de consultar antiabuso o proveedor; las respuestas llevan solo un código estable, `Cache-Control: no-store` y ningún `Set-Cookie`.

**El handle de sesión** viaja solo como propiedad **no enumerable** `sessionHandle` del resultado del login (`JSON.stringify` y la copia con spread no lo incluyen). El adaptador HTTP de confianza debe moverlo a una cookie `HttpOnly`/`Secure`/`SameSite` y proporcionarlo de vuelta como `sessionHandle` validado. El contrato no emite cookies, JWT ni cabeceras de sesión.

**Fuera de este contrato (pendiente):** continuación de MFA (hoy `mfa_required` se trata como denegación, nunca como sesión), CSRF/Origin/CORS, adaptador HTTP real y proveedor de identidad.

## Contrato de invitación de firmantes (2026-11-29, rama de trabajo)

`server/invitation-contract.mjs` ofrece `createInvitationContract({ identityGateway, invitationGateway, repository, resolveActor, abuseGuard })`. Falla al inicializar si falta cualquiera de las dependencias. Una invitación **nunca concede acceso por sí sola**.

| Ruta | Comportamiento | Lo que debe garantizar el proveedor / adaptador |
|---|---|---|
| `POST /api/v1/organizations/{org}/requests/{request}/invitations` | Cuerpo exacto `{inviteeEmail}`. Exige sesión; el actor sale **solo** de `resolveActor` (sesión verificada), nunca de la petición. Organización ajena, solicitud inexistente, ajena, de otro autor (si es `member`), cancelada, firmada o fuera de VE: el **mismo `404`**. Gestores (`owner`/`admin`) pueden invitar en cualquier solicitud de su organización. Respuesta única `202 INVITATION_SENT`, sin revelar si el correo ya tiene cuenta. Antiabuso por origen **y** por invitador (`subject`). | Generar, guardar (con hash), caducar y enviar el token; no devolverlo ni registrarlo; limitar envíos por destinatario |
| `POST /api/v1/invitations/redeem` | Cuerpo exacto `{token}`. Exige sesión **activa y con correo verificado** (si no, `401`/`403` sin consultar la invitación). Desconocida, caducada, usada o de otra dirección: el mismo `400 INVALID_INVITATION`. | Token de un solo uso y con caducidad; comprobar que el correo verificado **de la sesión** es el invitado; **no consumir el token** ante una dirección equivocada; conceder acceso **solo a esa solicitud**, nunca pertenencia a la organización |

Reglas comunes: `trustedSource` obligatorio (si falta, `503` antes de tocar nada), forma inválida rechazada con `422` antes de antiabuso o proveedor, respuestas con un código estable, `Cache-Control: no-store` y sin `Set-Cookie`. Los identificadores `organizationId`, `requestId` e `invitedBy` que recibe el proveedor se derivan del actor y del repositorio, no del cliente.

**Importante:** el dominio actual solo admite participantes sintéticos (`demo_*`) en solicitudes preparadas y la firma real está bloqueada; este contrato resuelve únicamente la **frontera de acceso** de las invitaciones. Conectarlo a firmas reales exige los gates de `docs/RELEASE-GATES.md`.

## Contrato de organizaciones del usuario (2026-11-29, rama de trabajo)

`server/organizations-contract.mjs` ofrece `createOrganizationsContract({ identityGateway, membershipGateway, abuseGuard })`; falla al inicializar si falta alguna dependencia.

| Ruta | Comportamiento | Lo que debe garantizar el proveedor / adaptador |
|---|---|---|
| `GET /api/v1/me/organizations` | Solo con sesión **activa y con correo verificado** (`401`/`403` sin consultar membresías). Pregunta al proveedor **únicamente por la sesión**. Devuelve `200 {code:"OK", organizations:[{organizationId, role}]}` ordenado por id; el resto de campos del proveedor se descarta. Sin membresías: lista vacía. Respuesta malformada del proveedor (no lista, id o rol inválidos, `countryCode` distinto de `VE`, duplicados, más de 100): `503` completo, sin lista parcial. | Membresías propias de la sesión, nunca de un usuario elegido por el cliente; `role` ∈ {owner, admin, member, auditor}; cada entrada con `countryCode: "VE"` |

Reglas comunes: `trustedSource` obligatorio (si falta, `503` antes de tocar nada), antiabuso antes de la consulta de sesión, respuestas congeladas, `Cache-Control: no-store` y sin `Set-Cookie`. **Listar no autoriza:** cada petición posterior se autoriza por recurso a partir de la sesión viva (`src/domain/authorization.mjs`). Aceptar una invitación de firmante **no** crea membresía: el invitado sigue viendo una lista vacía.

## Pruebas disponibles

`tests/registration-contract.test.mjs` (7 pruebas), `tests/session-contract.test.mjs` (22), `tests/invitation-contract.test.mjs` (19), `tests/organizations-contract.test.mjs` (11), y las de integración `tests/auth-isolation.test.mjs` (8), `tests/invitation-isolation.test.mjs` (8) y `tests/organizations-isolation.test.mjs` (5), que usan el doble de proveedor solo de prueba de `tests/helpers/identity-world.mjs`, validan registro no enumerativo, rechazo de registros con país incorrecto, datos extra y contraseñas débiles, ausencia de llamadas al proveedor ante solicitudes inválidas, bloqueo de abuso, error genérico y verificación de correo. Ejecutar `node --test` (suite completa).

## Siguientes pasos para ser funcional

1. Elegir proveedor: condiciones de datos, disponibilidad y residencia pertinentes a Venezuela, costes y soporte de MFA. No elegir sin autorización.
2. Backend HTTPS con controles de abuse, email delivery, recuperación/revocación y sesión segura. El proveedor debe gestionar hashing y no guardar contraseñas en SQL de producto ni en logs.
3. Alinear usuarios con `digi.memberships`, impedir elevación entre empresas y probar 2 usuarios/2 organizaciones mediante conexión runtime sin `BYPASSRLS`.
4. ~~Login, logout y recovery~~ (contrato implementado el 2026-11-29). ~~Invitación de firmantes~~ (contrato implementado el 2026-11-29, rama de trabajo). Falta: continuación de MFA para administradores y adaptador HTTP; cada acción debe ser revisada contra el modelo de amenazas.
5. Probar E2E, privacidad, legalidad y aprobar publicación por separado. **No habilitar firma real ni certificados por añadir autenticación.**

Referencias: [Issue #25 — Registro obligatorio](https://github.com/medinacaj/app-web-digi-firma/issues/25), [Issue #5 — Identidad](https://github.com/medinacaj/app-web-digi-firma/issues/5), [PR #26 — Vista previa de registro](https://github.com/medinacaj/app-web-digi-firma/pull/26).
