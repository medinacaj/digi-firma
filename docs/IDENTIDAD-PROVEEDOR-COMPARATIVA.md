# Proveedor de identidad — comparativa para decidir

**Fecha:** 2026-11-29 · **Estado:** insumo para la decisión del propietario; **no se ha elegido proveedor** (ADR-005/009; issue #25). **Fuente de las valoraciones:** conocimiento general del autor, **no contrastado con la documentación, precios ni términos vigentes** de cada producto en esta sesión. Cada punto marcado «verificar» debe confirmarse antes de decidir. Esto no es asesoría legal.

## Qué debe cubrir (de los contratos ya implementados y del issue #25)
Registro con correo verificado · inicio y cierre de sesión con revocación real · recuperación con revocación de sesiones previas · MFA obligatorio para administradores · tokens de un solo uso y con caducidad · respuestas que no revelen si una cuenta existe · límites antiabuso · invitaciones de firmantes vinculadas a un correo.

Los contratos esperan un `identityGateway` con: `registerPending`, `verifyEmail`, `authenticate`, `resolveSession`, `revokeSession`, `requestRecovery`, `confirmRecovery`. Todos los candidatos requieren un adaptador fino; ninguno encaja «tal cual». La base SQL usa variables de sesión propias (`digi.actor_id`, `digi.organization_id`), no el identificador de un proveedor concreto.

## Opciones
| Opción | Tipo | Encaje con los flujos | A favor | En contra / riesgo | Verificar |
|---|---|---|---|---|---|
| **Ory Kratos** (+ Hydra si se necesita OIDC) | Código abierto, autoalojado (hay nube del fabricante) | Flujos nativos de registro, verificación, recuperación, sesiones y MFA, orientados a API | Control total de datos y de la interfaz; coincide con el diseño «handlers puros + proveedor inyectado» | Hay que operarlo (servidor, base de datos, correo); sin interfaz propia | Licencia vigente, madurez de MFA, esfuerzo de operación |
| **Keycloak** | Código abierto, autoalojado | OIDC/SAML, MFA (TOTP, WebAuthn), recuperación y verificación | Muy extendido y auditable | Pesado de operar; orientado a SSO corporativo más que a flujos de consumidor con API sin interfaz | Esfuerzo de operación; personalización de correos |
| **Supabase Auth** | Código abierto; gestionado o autoalojado | Registro, verificación, recuperación, sesiones, MFA TOTP | Ya se usa PostgreSQL en el proyecto; arranque rápido | Dependencia de la plataforma si es gestionado; las políticas RLS del proyecto no usan `auth.uid()` | Residencia de datos, términos para Venezuela, MFA obligatorio por rol |
| **Zitadel / Authentik** | Código abierto, autoalojado (Zitadel también gestionado) | Cubren la mayoría de flujos | Alternativas ligeras a Keycloak | Menor trayectoria en este tipo de flujo; Authentik apunta a SSO interno | Licencia (cambios recientes en Zitadel), soporte de invitaciones |
| **SaaS gestionado** (Auth0/Okta CIC, Clerk, Firebase/Google Identity Platform, AWS Cognito, Microsoft Entra External ID) | Servicio de terceros | Cubren todos los flujos y MFA | Sin operar infraestructura; rápido; MFA y antiabuso incluidos | Datos de personas en un tercero (casi siempre fuera de Venezuela); coste por usuario activo; bloqueo de proveedor; **disponibilidad y términos para Venezuela** | Sanciones y restricciones de servicio, residencia, coste, exportación de usuarios |
| **Implementación propia** | A medida | Todo a construir | Control absoluto | Contradice ADR-009 («proveedor confiable o implementación auditada»); alto riesgo | No recomendable |

## Criterios de decisión (a rellenar por el propietario con asesoría legal)
1. **Lugar de tratamiento de datos** y base legal venezolana (issue #10): ¿se admite un tercero fuera del país?
2. **Disponibilidad real para Venezuela**: restricciones por sanciones, bloqueos geográficos y entrega de correo a dominios venezolanos. Es la incógnita más importante para cualquier opción gestionada y para el proveedor de correo.
3. **Quién opera**: ¿hay capacidad para operar un servicio (backups, parches, incidentes, `docs/RELEASE-GATES.md` Gate 4)?
4. **Hosting comercial** (ADR-007): la opción autoalojada exige servidor y base de datos permitidos para uso comercial; no usar Vercel Hobby.
5. **Salida y portabilidad**: exportación de usuarios y hashes, y coste de cambiar.
6. **Coste** a 100, 1 000 y 10 000 usuarios activos (verificar precios vigentes).

## Hipótesis de trabajo (no es una decisión)
Para un producto que debe controlar dónde viven los datos, ya usa PostgreSQL y tiene contratos «proveedor inyectado», lo razonable es **evaluar primero una opción de código abierto** (Ory Kratos o Supabase Auth autoalojado) frente a un SaaS gestionado, y decidir según los puntos 1–3, que no se pueden resolver desde el código. Antes de elegir: una **prueba de concepto de un día** que implemente el `identityGateway` con la opción candidata y pase `tests/auth-isolation.test.mjs` con un proveedor real en un entorno desechable, sin datos reales.

## Qué desbloquea la decisión
Con proveedor elegido: adaptador del `identityGateway`, adaptador HTTP (cookie `HttpOnly`/`Secure`/`SameSite`, CSRF/Origin), entrega de correo, continuación de MFA, y E2E con cuentas sintéticas. Nada de esto se activa en producción sin autorización expresa del propietario (ADR-005).
