# Protección de `main` — configuración recomendada

**Estado (2026-11-29): aplicada por el propietario; verificación efectiva pendiente.** Ruleset `protect-main` en GitHub (Settings → Rules → Rulesets). **Visto en capturas del propietario:** Enforcement `Active`, lista de bypass vacía, objetivo `Default` (aplica solo a `main`), y marcadas *Restrict deletions*, *Block force pushes* y *Require a pull request before merging* (0 aprobaciones; métodos Merge, Squash y Rebase permitidos). En la última captura *Require status checks to pass* aparecía **sin marcar**; el propietario informó después que lo completó (`checks`, `database`, `browser`, `public-package`), **sin captura posterior**. Desde la sesión de desarrollo solo se ve `protected: true` en la API de ramas, que no distingue qué reglas hay. **Corrección:** las versiones anteriores de este documento y de la memoria decían «sin aplicar» a partir de una nota del 2026-11-14 que no se reverificó; el 2026-11-29 la API ya mostraba `protected: true` con una regla de solo dos casillas (borrado y force push), es decir, **sin** exigir solicitudes de revisión ni revisiones automáticas.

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
- Esta regla no sustituye la revisión humana ni el resto de puertas de `docs/RELEASE-GATES.md` (Gate 0 sigue incompleto hasta verificar la regla en un PR real y auditar accesos).

**Verificación efectiva (pendiente):** en el siguiente PR hacia `main`, GitHub debe mostrar `mergeable_state: blocked` mientras corren las revisiones y `clean` solo cuando las cuatro terminen en verde, y las cuatro deben aparecer como *Required*. Cuando ocurra, anotarlo en `docs/PROGRESO.md`. Los pasos de arriba quedan como referencia para reproducir o restaurar la regla.
