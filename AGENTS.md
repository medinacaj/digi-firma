# AGENTS.md — instrucciones para agentes (Digi-Firma Venezuela)

Este archivo rige a cualquier agente de IA o persona que continúe el desarrollo. Es específico de **este** repositorio: no importar reglas, decisiones ni configuraciones de otros productos.

## Protocolo de arranque (en este orden)
1. Leer este archivo (en especial «Un solo escritor de la memoria»), `README.md`, `docs/MEMORIA_OPERATIVA.md` y `docs/DECISIONES.md`.
2. Contrastar la memoria con el estado real: `git status`, ramas/commits, issues y PR abiertos, y CI del SHA relevante. **El estado real manda sobre la memoria**; si difieren, corregir la memoria.
3. Retomar la última tarea inconclusa que figura en `docs/MEMORIA_OPERATIVA.md` (sección «Siguiente acción»). No reiniciar ni reconstruir lo existente.

## Reglas no negociables
- **Mercado único: Venezuela (VE).** Marco legal: Decreto-Ley 1.204 y SUSCERTE. No aplicar categorías jurídicas de otros países.
- **Ninguna firma electrónica real ni certificado** hasta cumplir `docs/RELEASE-GATES.md` (hoy: BLOQUEADO). La interfaz nunca debe simular que una firma real está disponible.
- **Sin datos reales** en código, tests, issues, commits ni demos. Solo fixtures sintéticos (p. ej. `example.test`). Sin secretos ni credenciales en el repositorio.
- **Registro obligatorio** para toda función real (ver ADR-005). Nunca activar formularios públicos que capturen datos o contraseñas sin backend validado.
- **No cambiar automáticamente** visibilidad del repositorio, GitHub Pages, permisos, protección de ramas ni hosting. Requieren decisión expresa del propietario.
- **No fusionar** cambios sin pruebas en verde. No desplegar. No forzar push ni reescribir historia ajena.
- Los contratos de backend son **handlers puros con dependencias inyectadas y fail-closed**; no escuchan red, no emiten cookies/JWT y no se incluyen en `dist/public` (lista explícita en `scripts/build-public.mjs`).

## Comandos de verificación
```bash
node --check <archivo>.mjs        # sintaxis (CI lista cada archivo)
node --test                       # suite completa (sin dependencias de terceros, Node 22)
node scripts/build-public.mjs --out <dir-temporal-vacío>   # paquete público (17 archivos)
```
Los jobs `database` (PostgreSQL 16 efímero) y `browser` (Chromium) solo corren en GitHub Actions; no darlos por verificados localmente.

## Vocabulario de estado (usar siempre estos términos)
| Término | Significa |
|---|---|
| **Implementado** | El código/documento existe en una rama. |
| **Probado** | Hay pruebas ejecutadas con resultado registrado (local y/o CI, indicando SHA). |
| **Integrado** | Fusionado en `main` (o en la rama de entrega acordada). |
| **Desplegado** | Servido en un entorno verificado directamente (versión efectiva comprobada). |

Un commit, una demo o un CI verde **no** acreditan por sí solos un despliegue productivo ni cumplimiento legal.

## Un solo escritor de la memoria (ADR-019)
Los documentos de memoria son `docs/MEMORIA_OPERATIVA.md`, `docs/DECISIONES.md` y `docs/PROGRESO.md`. **Solo las sesiones de Claude Code editan estos tres archivos.** Así dos herramientas no reescriben a la vez los mismos párrafos y los PR no entran en conflicto entre sí.

Cualquier otra herramienta o agente (por ejemplo, Codex):
- **No modifica** esos tres archivos en sus ramas ni en sus PR.
- Escribe en la descripción del PR una sección `## Nota para la memoria` con lo que habría registrado: qué se implementó, qué pruebas corrieron (con SHA y resultado), qué decisión nueva propone y cuál es la siguiente acción.
- Si una tarea exige una decisión nueva, la propone en esa sección; no la da por confirmada.

Claude Code incorpora esas notas a la memoria tras la fusión del PR, citando su número. Si un PR ajeno trae cambios en los documentos de memoria, no se fusiona tal cual: se le pide a quien lo abrió que los retire y deje la nota.

## Cierre de cada tarea (obligatorio)
Sesiones de Claude Code: actualizar en el mismo cambio:
- `docs/MEMORIA_OPERATIVA.md`: estado, cambios, pruebas, commits, bloqueos y **siguiente acción concreta**.
- `docs/DECISIONES.md`: toda decisión nueva (con fecha, fuente y estado) o decisión que cambie.
- `docs/PROGRESO.md`: entrada de la iteración con lo implementado/probado/integrado/desplegado diferenciado.

Otras herramientas: dejar la `## Nota para la memoria` en la descripción del PR (ver sección anterior).

Un PR no puede conocer su propio SHA de fusión: la memoria registra las fusiones del PR **anterior**, y el estado real (`git`, GitHub, CI) manda sobre ella. Tras un squash, integrar `main` en la rama de trabajo con un merge normal; no reescribir historia.
