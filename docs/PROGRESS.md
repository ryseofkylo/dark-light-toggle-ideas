# Progreso

Memoria del proyecto. Leer al empezar cada vuelta y actualizar al terminarla.
Estados: `VERIFICADO`, `FALLA`, `NO VERIFICABLE ACÁ`.

## Etapa actual

**Etapa 1 — Interacción con formas planas.** En revisión. Etapa 0 cerrada.

## Criterios y evidencia

### Etapa 0

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 0.1 | `npm run verify` pasa | Correrlo y ver código de salida 0 | VERIFICADO | `npm run verify` → salida 0, 26 pruebas unitarias y 32 en navegador (cuenta al cerrar la etapa 1) |
| 0.2 | `verify` falla con un error a propósito en cada paso: tipos, lint, unidad, build, consola | `scripts/break-verify.mjs` mete cada error, corre el paso y restaura | VERIFICADO | `node scripts/break-verify.mjs` → 8 casos de base detectados, cada uno por el motivo esperado |
| 0.3 | La página dibuja con WebGPU y con WebGL 2 | Prueba en navegador que lee el backend activo y los píxeles dibujados | VERIFICADO | `tests/e2e/smoke.spec.ts`: color exacto (236, 228, 212) en ambos |
| 0.3b | El canvas WebGPU llega a la pantalla | Captura del navegador | **NO VERIFICABLE ACÁ** | Sale negra en este Chromium, incluso con la API cruda y sin Three.js |
| 0.4 | Mirar los cuadros del video | Abrir el video | **NO VERIFICABLE ACÁ** | X responde 403 a este entorno, también desde Chromium |

### Etapa 1

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 1.1 | Clic, teclado (Enter y Espacio) y toque cambian el estado | Navegador: `aria-checked`, estado interno y píxeles | VERIFICADO | `toggle.spec.ts`, con ratón, Tab + Espacio + Enter y toque |
| 1.2 | Arrastre completo cambia; arrastre cancelado vuelve sin disparar `burst` | Navegador, con ratón y con táctil | VERIFICADO | `toggle.spec.ts`: en el cancelado, `burst` máximo registrado = 0 |
| 1.3 | Cambiar el tamaño, incluso durante un arrastre, no rompe la posición | Navegador: el botón sigue sobre el hueco y la luna bajo el dedo | VERIFICADO | `toggle.spec.ts`: 640×360 → 390×844 → 800×400; la luna se mueve menos de 0,02 |
| 1.4 | 20 toques rápidos terminan donde empezaron, y 21 en el opuesto | Navegador y unidad | VERIFICADO | `toggle.spec.ts`: 20 → claro, 21 → oscuro |
| 1.5 | El estado visual y `aria-checked` coinciden siempre en reposo | Unidad con secuencias al azar con semilla; navegador con píxeles | VERIFICADO | `toggle.test.ts`: 200 rondas de 12 acciones al azar; en navegador se lee el píxel del centro del sol |
| 1.6 | Con movimiento reducido no hay explosión: `burst` nunca toma valores intermedios | Unidad y navegador | VERIFICADO | `toggle.test.ts` y `toggle.spec.ts` |

Las 7 roturas a propósito de esta etapa se detectan (`node scripts/break-verify.mjs interacción`).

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

- Umbral de ida 0,8 y de vuelta 0,5. Al cruzarlo se confirma y la luna sigue sola, aunque el dedo no suelte.
- `aria-checked` cambia al confirmar; la escena llega después. En reposo siempre coinciden.
- Movimiento reducido: la escena se oculta, salta y reaparece (0,35 s por lado). Arrastrar sigue moviendo la luna, porque ese movimiento lo hace la persona.

## Revisiones

- **Etapa 0.** El revisor halló 10 puntos y se corrigieron todos. Los más serios: la lógica podía usar el navegador sin que lint avisara (ahora `src/core/tsconfig.json` compila sin DOM), ninguna prueba abría la página normal, y las pruebas salteadas pasaban.
- **Pruebas cambiadas en la etapa 1.** "Salto al interrumpir" tomaba la referencia después de la acción y "cambio de tamaño" no movía el dedo: ninguna detectaba su rotura. Ahora sí. La captura de color de `smoke.spec.ts` mide una esquina, porque el centro ya no es fondo liso.

## Intentos fallidos

- Leer píxeles dos veces descartando la textura entre medio: Three.js 0.188 falla. Se reutiliza una sola textura.

- WebGPU con las 3 opciones del pedido: hay adaptador, pero presentar el canvas destruye el dispositivo (`Instance dropped in popErrorScope`). Reproducido sin Three.js. Agregar `--use-angle=vulkan` lo evita.
- Captura de pantalla del canvas WebGPU: negra en las 6 configuraciones con adaptador (Chromium completo y reducido, con y sin ventana, con y sin superficie Vulkan).

- Video de X: 403 con `curl` y con Chromium. No se intentó disfrazar el navegador.
- SIMBAD: la URL de consulta devolvió una página 404. Se reemplazó por la API de USNO.

## Pendientes

- Cuadros del video de referencia. Hacen falta antes de cerrar la etapa 3.
