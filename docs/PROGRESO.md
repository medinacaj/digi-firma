# Progreso verificable — Digi-Firma Venezuela

**Fecha de revisión:** 2026-10-25.
**Mercado confirmado:** Venezuela exclusivamente (`VE`). No se admiten otros países en el alcance del producto.
**Repositorio:** `medinacaj/app-web-digi-firma`, privado. *(Dato histórico de 2026-10-25. Corrección 2026-11-29: el repositorio se llama ahora `medinacaj/digi-firma` y su visibilidad es **pública** por decisión posterior documentada, ver ADR-004 en `docs/DECISIONES.md`; GitHub verificado: `visibility: public`.)*
**Rama principal:** `main`, cambios de PR #12 y #14 fusionados.

## Confirmado por inspección
- [x] Existe el repositorio y es privado.
- [x] `main` existe y no está protegida en inspección.
- [x] Primera base del proyecto: UI estática, CI y documentos. Sin backend ni firmas operativas.
- [x] Usuario delimita el mercado y la normativa de producto a Venezuela.

## Trabajo registrado en esta intervención
- [x] Modelo de jurisdicción declarativa `VE` y chequeos de alcance en pruebas.
- [x] Interfaz e información de producto adaptadas a Venezuela.
- [x] Documentación legal venezolana y eliminación del archivo legal del país anterior.
- [x] Roadmap, arquitectura, seguridad y pruebas actualizadas para exclusividad venezolana.
- [x] GitHub Actions verificado tras adaptación a VE: run 40224843820, conclusión success, commit 54583a2 (9/9 tests pasados).
- [ ] Revisión de navegador y seguridad e2e.
- [x] PR #12 fusionada en `main` (commit `2da5318`).
- [ ] Configuración de reglas de protección para `main`.
- [ ] Backend capaz de impedir casos fuera de Venezuela.
- [ ] Integración operativa con PSC acreditado por SUSCERTE, si se aprueba.
- [ ] Firma electrónica real operativa.

## Backlog
- [Epic](https://github.com/medinacaj/app-web-digi-firma/issues/1).
- #2 gobernanza y protección GitHub; #3 producto; #4 arquitectura.
- #5 identidad; #6 PDFs; #7 solicitudes; #8 firma y evidencia.
- #9 certificación con PSC venezolano; #10 privacidad y legislación; #11 pruebas y lanzamiento.
- #13 aplicación del mercado único VE en backend, base de datos y pruebas de integración.

## Definición de verificado
Los tests actuales solo revisan estados, sintaxis y consistencia de jurisdicción en el prototipo; **no aseguran** que un backend inexistente excluya otras jurisdicciones ni que el servicio pueda firmar legalmente. Todas las funciones productivas siguen deshabilitadas hasta que exista identidad, documentos seguros, verificación y validación legal.

## Iteración de desarrollo posterior — 2026-10-25
- [x] Laboratorio local opt-in, limitado a loopback y deshabilitado en producción.
- [x] Borradores **ficticios** de plantillas predefinidas: alta, listado, cancelación.
- [x] Validación de país VE en cada operación del backend del laboratorio y denegación de otros países.
- [x] Historial SHA-256 enlazado en memoria (demostrativo, no prueba legal).
- [x] Navegación Solicitudes/Auditoría conectada a API local, sin archivos ni datos personales.
- [x] Pruebas automatizadas de API, validación, límite y seguridad básica añadidas.
- [ ] Confirmar CI del commit con el laboratorio e indicar su resultado.
- [ ] Backend productivo con autenticación, verificación de identidad, aislamiento multi-tenant y custodia.
- [ ] Integración jurídica y técnica con PSC cuando corresponda.

**Límite:** los ítems terminados solo atañen a una demostración local y no cierran issues #5–#9 ni #13. Ninguna capacidad de firma real se ha habilitado.

## Segunda iteración — Herramienta local de integridad
- [x] Cálculo SHA-256 de PDFs en navegador sin carga ni almacenamiento.
- [x] Comparación opcional con huella proporcionada por el usuario.
- [x] Control de tamaño (20 MiB), cabecera `%PDF-` y resultados que aclaran que no son firmas.
- [x] Pruebas unitarias de contenido y comparación.
- [x] Iteración de huella PDF verificada: GitHub Actions #40225892185, resultado success.
- [ ] Validación de formato PDF completo, firmas X.509, revocación y prestadores certificados: pendientes (fuera de la herramienta local).

## Tercera iteración — Gobernanza y puertas de salida
- [x] Política de seguridad y denuncia responsable por canal privado.
- [x] CODEOWNERS asignado al dueño del repositorio; requiere protección de rama para exigir aprobación.
- [x] Condiciones de liberación y lista de bloqueo productivo documentadas.
- [x] Tests de arranque: laboratorio requiere opt-in y no opera con NODE_ENV=production.
- [x] Iteración de gobernanza verificada: GitHub Actions #40226032035, resultado success.
- [ ] Activar protección real de rama `main` (no disponible en las herramientas de cambios conectadas).
- [ ] Revisión manual y auditoría independiente antes de despliegue.

## Integración de la base
- [x] PR #12 fusionada en `main` mediante squash: `2da5318f1931dc665f8d4704d6bba305414bfd0a`.
- [x] Verificada la visibilidad **private** después de la integración; no se activó un despliegue.
- [ ] No hay protección de `main` activa; issue #2 continúa.
- [ ] Falta identidad/persistencia/PSC y otros gates de producción.

## Iteración 4 — Formatos de identificación VE
- [x] Funciones de normalización/estructura de cédula y RIF, sin consulta de registro ni dígito verificador.
- [x] Interfaz demostrativa local y borrado inmediato del campo tras comprobarlo.
- [x] Pruebas unitarias de entradas válidas e inválidas.
- [x] GitHub Actions #40226355180 completado correctamente; PR #14 documenta cambios de formato local.
- [ ] Verificación oficial SAIME/SENIAT, autenticación y atribución de identidad siguen pendientes.

## Resumen consolidado después de PR #14
- [x] PR #12 fusionada: base web, demostración local, hash PDF en navegador y CI.
- [x] PR #14 fusionada: utilidad de formatos de cédula/RIF sin almacenar ni verificar identidades.
- [x] CI #40226399775 (último cambio de PR #14), conclusión success.
- [x] Repositorio confirmado como **private**.
- [ ] La rama `main` sigue sin protección real (issue #2).
- [ ] No se ha activado despliegue público.
- [ ] Faltan autenticación, custodia cifrada, firma, certificación, integración PSC, auditoría independiente y validación legal (#5–#10 y #13).

**Estado honesto:** la base web está en `main`, pero Digi-Firma NO es un servicio de firma electrónica operativo. Los `release gates` continúan bloqueantes.

## Iteración 5 — Sitio web + panel separado (en revisión)
- [x] Sitio institucional estático en la raíz, con hero, propuesta de valor, funciones previstas, proceso, transparencia, FAQ y CTA a demostración.
- [x] Interfaz existente conservada en `/app/`; herramientas sintéticas intactas.
- [x] Recursos locales y sin trackers ni proveedores de fuentes externas; `noindex` hasta autorización expresa de publicación.
- [x] Navegación móvil, skip-link, secciones semánticas y respeto de movimiento reducido.
- [x] Servidor de laboratorio sirve el sitio, los módulos y las rutas de panel desde lista explícita.
- [x] Pruebas HTTP/estructura actualizadas.
- [x] CI de sitio web #40228076144: success (PR #16).
- [ ] Revisión visual en navegadores y pruebas WCAG pendientes.
- [ ] Despliegue público deshabilitado; publicación sujeta a revisión y autorización.

## Iteración 6 — Dominio de autorización y contratos de backend
- [x] Control de organización y jurisdicción `VE` en biblioteca de dominio con denegación por defecto.
- [x] Política de permisos diferenciados owner/admin/member/auditor, con pruebas negativas.
- [x] Máquina de estados de solicitudes preparatorias sintéticas, sin firma real.
- [x] SQL propuesto con restricciones VE, claves compuestas y RLS. **No conectado ni ejecutado; no cuenta como backend de producción**.
- [x] Documento de arquitectura y lista de pruebas de seguridad PostgreSQL.
- [ ] Integrar proveedor de sesiones y almacenamiento cifrado productivo. La migración se prueba en PostgreSQL efímero CI, no en infraestructura real.
- [ ] CI de esta iteración pendiente de verificación.

## Iteración 6.1 — Validación SQL efímera
- [x] Añadido servicio PostgreSQL 16 de CI para ejecutar la migración SQL.
- [x] Casos de prueba de aislamiento multitenant y denegación fuera de VE.
- [x] GitHub Actions #40228703172: jobs `checks` y `database` aprobados; migración SQL y pruebas RLS en PostgreSQL 16.
- [ ] Auditar policies RLS y permisos de la identidad de runtime antes del primer despliegue.

## Iteración 7 — Contrato HTTP backend sin exposición
- [x] Controlador API inyectable y sin capacidad de escuchar red por sí mismo.
- [x] Endpoint de capacidades que declara firmas, almacenamiento y certificación deshabilitados.
- [x] Listado de metadatos con defensa en profundidad sobre recursos ajenos.
- [x] Alta de borrador sintético con alcance VE, autorización y whitelist de campos.
- [x] Bloqueo explícito de rutas de firma y errores sin datos privados.
- [x] Pruebas contra identidad y repositorio sintéticos.
- [ ] Verificar CI para integrar este commit.
- [ ] Elegir proveedor OIDC, conectar PostgreSQL persistente, tokens verificados y API real.

## Iteración 8 — Verificación de navegador
- [x] Script de smoke test headless para la landing `/` y el panel `/app/`, usando servidor de laboratorio local.
- [x] Comprobación de texto real en DOM, carga del laboratorio, cabecera de desarrollo `noindex`, rutas de API y whitelist del servidor.
- [x] Job `browser` de GitHub Actions, separado de las pruebas unitarias/PostgreSQL.
- [x] GitHub Actions #40229425621: `browser`, `checks` y `database` exitosos, incluido renderizado de Chrome.
- [ ] Auditoría visual manual (diseño, responsive, contraste WCAG) y pruebas con otros navegadores continúan pendientes.

## Corrección del alcance de publicación comercial — 2026-10-25
- [x] El producto se define como **sitio y aplicación accesibles públicamente para clientes en Venezuela**. Repositorio y backend siguen privados.
- [x] Script de exportación `dist/public` con whitelist estricta y sin demos, SQL ni APIs internas.
- [x] Ruta pública `/app/` preparada como aviso de acceso pendiente; no permite operaciones sin autenticación.
- [x] SEO de landing publicable (`index,follow`) sin indexar el área de acceso.
- [x] Cabeceras de seguridad configurables en Vercel y verificación automatizada del paquete.
- [x] Pipeline de CI almacena artifact de sitio públicamente desplegable, pero **no lo publica**.
- [ ] Verificar CI de esta iteración.
- [ ] Configurar alojamiento compatible con uso comercial; Vercel Hobby no está autorizado para negocios.
- [ ] Registrar dominio comercial y aprobar condiciones; no hacer compras automáticas.
- [ ] Abrir funciones reales de la app únicamente después de identidad, custodia y certificación pertinentes.

Ver `docs/PUBLICACION-COMERCIAL.md`.

- [x] Salida `_headers` para Netlify/Cloudflare Pages, evitando depender de Vercel Hobby para hosting comercial.

## Panel público de demostración — 2026-11-10
- Publicación estática del panel y herramientas locales autorizada por el propietario.
- Borradores ficticios y eventos SHA-256 en memoria del navegador, con límite de 30 y reinicio al recargar.
- Modo explícito del build; sin llamadas a API, envío de PDFs, cuentas ni persistencia.
- 44 pruebas Node aprobadas y comprobación Chromium del paquete a subruta de proyecto: navegación, crear/cancelar, eventos, PDF, comparación/rechazo, formato, recarga y móvil.
- Backend comercial, autenticación y firmas reales continúan pendientes.

- Publicación verificada: https://medinacaj.github.io/app-web-digi-firma/app/; los 13 archivos públicos coinciden con el paquete probado. Código fuente en PR #23, con CI aprobado.

## Reanudación y contrato de registro — 2026-11-29
Rama de trabajo: `claude/gallant-johnson-6pk7mh` (desde `main@279bb52`). Diferenciación de estados:
- **Implementado:** contrato de registro/verificación de correo (`server/registration-contract.mjs`, issue #25) traído desde el PR #31 (merge `530eb8c`) y reforzado con `trustedSource` obligatorio fail-closed (ADR-011). Creados `AGENTS.md`, `docs/MEMORIA_OPERATIVA.md`, `docs/DECISIONES.md`.
- **Probado (local, `node --test`, Node 22):** base `main` 48/48 → integración 54/54 → corrección 55/55; la prueba nueva falló antes de la corrección. Build público: 17 archivos, sin rastros del contrato. `ci.yml` válido como YAML.
- **No probado:** jobs `database` y `browser` de CI para esta rama (el workflow no se dispara en ramas `claude/**` sin PR). PR #31 conserva su CI verde previo en `cd22a2f`.
- **Integrado:** **no**. Cambios solo en la rama de trabajo; PR #31 sigue en borrador y `main` no cambió.
- **Desplegado:** nada nuevo. Pages: run #5 success (2026-11-26) desde `gh-pages`, build de `main@a706c77`; URL pública no verificada desde este entorno.
- Corrección documental: el repositorio es público y se llama `digi-firma` (ver nota en el encabezado).
- Siguiente acción: ver `docs/MEMORIA_OPERATIVA.md`.

## Contrato de sesión y aislamiento — 2026-11-29 (PR #37)
- **Implementado:** `server/session-contract.mjs` (login, estado de sesión, logout, recuperación y confirmación), `server/contract-common.mjs` (primitivas compartidas) y corrección de `server/api-contract.mjs` (denegación de negocio = `404` uniforme). ADR-013, 014 y 015 en `docs/DECISIONES.md`.
- **Probado (local, `node --test`, Node 22): 86/86.** 22 pruebas del contrato de sesión, 8 de integración dos personas/dos organizaciones sobre un doble de proveedor solo de prueba, 1 nueva de API que falló antes de la corrección. Mutaciones deliberadas (handle enumerable, sin `trustedSource`, MFA que crea sesión) fueron detectadas. Paquete público: 17 archivos, sin rastros de los contratos.
- **Probado en CI:** run #104 (`46225114899`) **success en 4/4 jobs** sobre `0ca394a` (`checks`, `database` PostgreSQL 16, `browser` Chromium, `public-package`). El CI de los commits de solo documentación posteriores no se verificó al cierre.
- **No probado:** invitaciones, MFA, representación de personas jurídicas, E2E desktop/móvil con cuentas reales y revisión de seguridad independiente.
- **Integrado:** **no**. PR [#37](https://github.com/medinacaj/digi-firma/pull/37) abierto hacia `main`; no fusionado.
- **Desplegado:** nada. Los contratos no son endpoints y quedan fuera del paquete público.
- **Hallazgo:** `request:create` permite a un `member` actuar sobre documentos ajenos de su organización que no puede leer; hoy neutralizado por `createPreparedRequest` (exige autoría). Decisión de política pendiente (ver `docs/DECISIONES.md`).
- Siguiente acción: ver `docs/MEMORIA_OPERATIVA.md`.

## Política de dominio, SECURITY.md y documentos de decisión — 2026-11-29 (PR #37)
- **Implementado:** `request:create` exige autoría a los `member` (ADR-016), alineado con la política SQL `request_create`; `SECURITY.md` coherente con repositorio público (tomado del PR #24, que no estaba en `main`); `docs/PROTECCION-MAIN.md`; `docs/IDENTIDAD-PROVEEDOR-COMPARATIVA.md`.
- **Probado (local): 87/87.** La prueba nueva de política falló antes del cambio; una prueba existente de flujo (`createPreparedRequest` sobre documento ajeno) se actualizó de `WorkflowError` a `AccessDenied` —mismo resultado de seguridad, error más temprano— y se añadió un caso de `admin` para conservar la cobertura de `WorkflowError`.
- **Verificado en GitHub:** PR #27 implementado por #29 (paleta tinta/metal/papel/acero); PR #24 solo parcialmente superado (README por #35; `SECURITY.md` no).
- **No ejecutado:** protección de `main` (las herramientas de la sesión no pueden crear reglas de rama; la ejecución es del propietario).
- **No verificado:** valoraciones de proveedores de identidad frente a documentación, precios y términos vigentes; disponibilidad para Venezuela de cada proveedor.

## Fusión de #36 y #37 y limpieza de PR — 2026-11-29
- **Integrado:** [#36](https://github.com/medinacaj/digi-firma/pull/36) (`d944b2f`, solo README) y [#37](https://github.com/medinacaj/digi-firma/pull/37) (`0a7a15b`: contratos de registro y sesión, pruebas de aislamiento, ADR-011 a 016, `SECURITY.md`, `AGENTS.md`, memoria y decisiones), ambos squash aprobados por el propietario, con SHA esperado fijado.
- **Probado:** run #109 del PR (4/4 jobs sobre `94b737f`, que ya incluía `main` con #36) y **run #110 en `main@0a7a15b` (4/4 jobs: `checks`, `database` PostgreSQL 16, `browser` Chromium, `public-package`)**. El árbol de `main` es idéntico a `94b737f`.
- **Cerrados sin fusionar** (con comentario de motivo; ramas conservadas): #31 (contenido en #37), #24 (README por #35, `SECURITY.md` por #37), #27 (identidad implementada por #29). No quedan PR abiertos.
- **Desplegado:** nada nuevo; los cambios no forman parte del paquete público de Pages.
- **No ejecutado:** protección de `main` (sin herramienta en la sesión; pasos en `docs/PROTECCION-MAIN.md`); elección de proveedor de identidad.
- Siguiente acción: ver `docs/MEMORIA_OPERATIVA.md`.

## Contrato de invitación de firmantes — 2026-11-29 (rama de trabajo, sin PR)
- **Implementado:** `server/invitation-contract.mjs` (crear invitación y canjearla; ADR-017), helper de pruebas `tests/helpers/identity-world.mjs` (extraído de `auth-isolation`, ampliado con solicitudes e invitaciones) y los archivos en el CI.
- **Probado (local, `node --test`, Node 22): 114/114.** 19 pruebas unitarias y 8 de integración, escritas antes que el código (rojo → verde). Mutaciones: cinco roturas unitarias detectadas; quitar **una** capa redundante no rompe la integración (la capa vecina la compensa; la cubren las unitarias) pero quitar **ambas** a la vez sí. Dos fallos durante el desarrollo fueron errores de la propia prueba (UUID solo con dígitos; código esperado `400` en vez de `401`), corregidos sin tocar el contrato. Paquete público: 17 archivos, sin rastros.
- **No probado:** CI de GitHub para este código (`database`, `browser`); revisión de seguridad independiente; MFA, organizaciones del usuario y representación de personas jurídicas.
- **Integrado / Desplegado:** no / no. La rama no tiene PR abierto; abrirlo requiere visto bueno del propietario.
- Siguiente acción: ver `docs/MEMORIA_OPERATIVA.md`.

## Fusión de #38 y contrato de organizaciones del usuario — 2026-11-29
- **Integrado:** [#38](https://github.com/medinacaj/digi-firma/pull/38) (`b625a24`: contrato de invitación de firmantes, helper de pruebas y memoria corregida), squash aprobado por el propietario con SHA esperado fijado. **Probado en CI:** run del PR sobre `e5368d9` (4/4 jobs) y **run #112 en `main@b625a24` (4/4 jobs)**.
- **Implementado (rama de trabajo, sin PR):** `server/organizations-contract.mjs` (`GET /api/v1/me/organizations`, ADR-018) y `replyData` en `server/contract-common.mjs`.
- **Probado (local, `node --test`, Node 22): 130/130.** 11 pruebas unitarias y 5 de integración, escritas antes que el código (rojo → verde). Seis mutaciones unitarias detectadas; quitar a la vez las dos capas de sesión rompe también la integración. Paquete público: 17 archivos, sin rastros.
- **No probado:** CI de GitHub para este código; revisión de seguridad independiente.
- **Desplegado:** nada. **Decisión de proceso:** lo que queda a nivel de contrato (MFA, adaptador HTTP, miembros de organización, personas jurídicas) depende del proveedor de identidad y del hosting; conviene decidirlos antes de seguir.
- Siguiente acción: ver `docs/MEMORIA_OPERATIVA.md`.

## Protección de `main` aplicada por el propietario — 2026-11-29
- **Aplicado (por el propietario, guiado paso a paso):** ruleset `protect-main` (Active, bypass vacío, objetivo `main`) con borrado restringido, force push bloqueado y PR obligatoria (0 aprobaciones; Merge/Squash/Rebase permitidos). El propietario informó haber añadido después la exigencia de las 4 revisiones automáticas (`checks`, `database`, `browser`, `public-package`).
- **Verificado:** en capturas, las tres primeras reglas y los ajustes generales; la API de ramas muestra `protected: true`. **No verificado:** la exigencia de revisiones automáticas (sin captura posterior; la API no distingue reglas). **Prueba efectiva pendiente:** siguiente PR (`blocked` mientras corren las revisiones → `clean` al terminar en verde).
- **Corrección de error mío:** mis documentos afirmaban «sin aplicar» a partir de una nota del 2026-11-14 que no reverifiqué. Corregido en `docs/PROTECCION-MAIN.md`, `docs/DECISIONES.md` (ADR-010) y `docs/MEMORIA_OPERATIVA.md`.
- Siguiente acción: ver `docs/MEMORIA_OPERATIVA.md`.

## Verificación de la protección de `main` y estado de GitHub — 2026-12-05
- **Verificado leyendo las reglas efectivas** (`GET /repos/{owner}/{repo}/rules/branches/main`): `deletion`, `non_fast_forward`, `pull_request` (0 aprobaciones; merge/squash/rebase) y `required_status_checks` con los cuatro jobs (`checks`, `database`, `browser`, `public-package`; no estricto). Ruleset `protect-main` activo. Esto cierra la duda de la entrada anterior: la exigencia de revisiones automáticas **sí** está aplicada.
- **Estado de GitHub:** `main` en `232173e` (#39: plantilla de formulario de issues, 1 archivo). 7 PR abiertos (#40 a #46) desde la cuenta del propietario, ninguno de esta sesión; cinco editan los mismos documentos de memoria que esta rama, con riesgo de conflicto al fusionarse.
- **Acceso a GitHub:** las herramientas MCP de GitHub fueron retiradas; se usa `gh api` (REST).
- **Pendiente:** comportamiento observado en un PR real (siguiente PR de esta rama).

## Regla de un solo escritor de la memoria — 2026-12-13
- **Decidido por el propietario:** solo Claude Code edita `MEMORIA_OPERATIVA`, `DECISIONES` y `PROGRESO`; las demás herramientas dejan `## Nota para la memoria` en su PR (ADR-019).
- **Implementado:** sección nueva en `AGENTS.md`, ADR-019, y memoria puesta al día con lo verificado (fusión de #47 en `242fae3`, comportamiento `blocked` → `clean` observado, ADR-017 y ADR-018 marcadas como integradas, 8 PR abiertos de Codex con 4 en conflicto).
- **Probado:** solo documentación; `node --test` local y CI del PR.
- **Integrado / Desplegado:** pendiente de fusión / no aplica.
