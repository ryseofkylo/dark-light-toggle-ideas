# Progreso

Memoria del proyecto. Leer al empezar cada vuelta y actualizar al terminarla.
Estados: `VERIFICADO`, `FALLA`, `NO VERIFICABLE ACÁ`.

## Etapa actual

**Etapa 0 — Base.** En curso.

## Criterios y evidencia

### Etapa 0

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 0.1 | `npm run verify` pasa | Correrlo y ver código de salida 0 | VERIFICADO | `npm run verify` → salida 0, 5 pruebas unitarias y 4 en navegador |
| 0.2 | `verify` falla con un error a propósito en cada paso: tipos, lint, unidad, build, consola | `scripts/break-verify.mjs` mete cada error, corre el paso y restaura | VERIFICADO | `node scripts/break-verify.mjs` → los 5 casos detectados; `verify` vuelve a dar 0 |
| 0.3 | La página dibuja con WebGPU y con WebGL 2 | Prueba en navegador que lee el backend activo y los píxeles dibujados | VERIFICADO | `tests/e2e/smoke.spec.ts`: color exacto (236, 228, 212) en ambos |
| 0.3b | El canvas WebGPU llega a la pantalla | Captura del navegador | **NO VERIFICABLE ACÁ** | Sale negra en este Chromium, incluso con la API cruda y sin Three.js |
| 0.4 | Mirar los cuadros del video | Abrir el video | **NO VERIFICABLE ACÁ** | X responde 403 a este entorno, también desde Chromium |

## Fuentes y versiones comprobadas (2026-12-29)

- three 0.188.0. `WebGPURenderer` usa WebGPU y cae solo a WebGL 2; `forceWebGL` fuerza el segundo; hay que llamar `await renderer.init()`. HDR: `outputType: HalfFloatType`, solo con WebGPU. Fuente: https://threejs.org/docs/pages/WebGPURenderer.html
- WebGPU activo por defecto: Chrome y Edge 113 en Windows y macOS, Chrome 121 en Android 12 con ARM o Qualcomm, Firefox 141 en Windows, Safari 26. Fuente: https://github.com/gpuweb/gpuweb/wiki/Implementation-Status
- HYG 4.2, CC BY-SA 4.0. Codeberg bloqueó la IP de este entorno. Se usa la copia del mismo autor: https://www.astronexus.com/projects/hyg
- Comparación independiente de estrellas: API `celnav` del Observatorio Naval de EE. UU., https://aa.usno.navy.mil/api/celnav

## Decisiones

- TypeScript 6.0 y no 7: `typescript-eslint` 8.79 pide `<6.1.0`.
- `@playwright/test` fijo en 1.63.0: es la versión que corresponde al Chromium instalado en este entorno.
- La lógica vive en `src/core`. ESLint le prohíbe importar Three.js, usar `window` o llamar a `Math.random`.

- En WebGPU las pruebas leen los píxeles desde una textura (`readFrame`). Ejecuta los mismos shaders, pero no prueba la presentación en pantalla.

## Intentos fallidos

- WebGPU con las 3 opciones del pedido: hay adaptador, pero presentar el canvas destruye el dispositivo (`Instance dropped in popErrorScope`). Reproducido sin Three.js. Agregar `--use-angle=vulkan` lo evita.
- Captura de pantalla del canvas WebGPU: negra en las 6 configuraciones con adaptador (Chromium completo y reducido, con y sin ventana, con y sin superficie Vulkan).

- Video de X: 403 con `curl` y con Chromium. No se intentó disfrazar el navegador.
- SIMBAD: la URL de consulta devolvió una página 404. Se reemplazó por la API de USNO.

## Pendientes

- Cuadros del video de referencia. Hacen falta antes de cerrar la etapa 3.
