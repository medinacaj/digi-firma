# Protección de `main` — configuración recomendada

**Estado (2026-11-29):** aprobada por el propietario; **ejecución pendiente**. Las herramientas de la sesión de desarrollo no permiten crear reglas de rama, así que debe aplicarla una persona con permisos de administración en GitHub. Verificado por última vez el 2026-11-14: `main` responde `protected: false` (issues #2 y #34). Hasta aplicarla, `CODEOWNERS` es solo una sugerencia de revisión.

## Pasos (Settings → Rules → Rulesets → New branch ruleset)
1. **Nombre:** `proteger-main` · **Enforcement:** Active · **Target:** rama por defecto (`main`).
2. **Restrict deletions** y **Block force pushes**: activados.
3. **Require a pull request before merging**: activado.
   - **Required approvals: 0** mientras el propietario sea el único mantenedor. GitHub no permite aprobar el propio PR; exigir 1 aprobación o «Require review from Code Owners» (el único code owner es `@medinacaj`) bloquearía toda fusión. Subir a 1 cuando haya un segundo revisor.
4. **Require status checks to pass**: añadir los cuatro jobs de `.github/workflows/ci.yml`:
   - `checks` (sintaxis, `node --test`, archivos fundamentales)
   - `database` (migración SQL y RLS en PostgreSQL 16)
   - `browser` (Chromium: sitio, panel, registro y branding)
   - `public-package` (paquete público con allowlist)
5. **Require branches to be up to date before merging**: opcional; recomendado desactivado al inicio para no añadir fricción.
6. **Bypass list:** vacía (ni siquiera el propietario) para que la regla sea real.

## Comprobaciones y advertencias
- GitHub solo ofrece como «required» los checks que se hayan ejecutado recientemente en el repositorio; los cuatro corren en cada PR hacia `main` y en cada push a `main`, ver el workflow.
- Tras aplicar la regla, comprobar con un PR de prueba que (a) no se puede empujar directo a `main`, (b) no se puede fusionar con un job en rojo y (c) sí se puede fusionar con todo en verde.
- Los despliegues de Pages salen de la rama `gh-pages`, que **no** queda cubierta por esta regla. Valorar una segunda regla para `gh-pages` (restringir quién empuja) sin romper el despliegue actual; no cambiar Pages ni permisos sin decisión expresa (ADR-004).
- Esta regla no sustituye la revisión humana ni el resto de puertas de `docs/RELEASE-GATES.md` (Gate 0 sigue incompleto hasta aplicarla y auditar accesos).

Al aplicarla, registrar fecha y evidencia (captura o respuesta de `GET /repos/{owner}/{repo}/branches/main` con `protected: true`) en `docs/PROGRESO.md` y marcar ADR-010 como ejecutada.
