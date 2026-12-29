# Progreso

Memoria del proyecto. Leer al empezar cada vuelta y actualizar al terminarla.
Estados: `VERIFICADO`, `FALLA`, `NO VERIFICABLE ACÁ`.

## Etapa actual

**Etapas 3 y 4 — Modo claro y eclipse finales.** En revisión independiente conjunta: comparten el mismo sombreado. La idea de la etapa 2 fue aprobada por la persona, que además subió el video de referencia.

## Criterios y evidencia

### Etapa 0

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 0.1 | `npm run verify` pasa | Correrlo y ver código de salida 0 | VERIFICADO | `npm run verify` → salida 0, 58 pruebas unitarias y 64 en navegador (32 por motor) al llegar a la pausa |
| 0.2 | `verify` falla con un error a propósito en cada paso: tipos, lint, unidad, build, consola | `scripts/break-verify.mjs` mete cada error, corre el paso y restaura | VERIFICADO | `node scripts/break-verify.mjs` → 8 casos de base detectados, cada uno por el motivo esperado |
| 0.3 | La página dibuja con WebGPU y con WebGL 2 | Prueba en navegador que lee el backend activo y los píxeles dibujados | VERIFICADO | `tests/e2e/smoke.spec.ts`: color exacto (236, 228, 212) en ambos |
| 0.3b | El canvas WebGPU llega a la pantalla | Captura del navegador | **NO VERIFICABLE ACÁ** | Sale negra en este Chromium, incluso con la API cruda y sin Three.js |
| 0.4 | Mirar los cuadros del video | Abrir el video | VERIFICADO | X responde 403 acá, pero la persona subió el archivo: 2304×1728, 60 cuadros/s, 745 cuadros. Medidas abajo. No se guarda en el repo |

### Etapa 1

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 1.1 | Clic, teclado (Enter y Espacio) y toque cambian el estado | Navegador: `aria-checked`, estado interno y píxeles | VERIFICADO | `toggle.spec.ts`, con ratón, Tab + Espacio + Enter y toque |
| 1.2 | Arrastre completo cambia; arrastre cancelado vuelve sin disparar `burst` | Navegador, con ratón y con táctil | VERIFICADO | `toggle.spec.ts`: en el cancelado, `burst` máximo registrado = 0 |
| 1.3 | Cambiar el tamaño, incluso durante un arrastre, no rompe la posición | Navegador: el botón sigue sobre el hueco y la luna bajo el dedo | VERIFICADO | `toggle.spec.ts`: 640×360 → 390×844 → 800×400; la luna se mueve menos de 0,02 |
| 1.4 | 20 toques rápidos terminan donde empezaron, y 21 en el opuesto | Navegador y unidad | VERIFICADO | `toggle.spec.ts`: 20 → claro, 21 → oscuro |
| 1.5 | El estado visual y `aria-checked` coinciden siempre en reposo | Unidad con secuencias al azar con semilla; navegador con píxeles | VERIFICADO | `toggle.test.ts`: 200 rondas de 12 acciones al azar; en navegador se lee el píxel del centro del sol |
| 1.6 | Con movimiento reducido no hay explosión: `burst` nunca toma valores intermedios | Unidad y navegador | VERIFICADO | `toggle.test.ts` y `toggle.spec.ts` |

Las 21 roturas a propósito de esta etapa se detectan (`node scripts/break-verify.mjs` con `interacción`, `gestos` e `imagen`).

### Etapa 2

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 2.1 | El polo sur celeste queda al sur, a unos 32,9° | Unidad, en 200 fechas | VERIFICADO | `astro.test.ts`: 32,89° y acimut 180° con 6 decimales, en 200 momentos |
| 2.2 | La Estrella Polar nunca sale | Unidad: cada 10 minutos durante un año | VERIFICADO | `astro.test.ts`: máximo del año menor a −31° |
| 2.3 | Sirio culmina al norte, a unos 73,8° | Unidad: máximo de altura en un día | VERIFICADO | `astro.test.ts`: entre 73,7° y 73,9°, acimut norte |
| 2.4 | Al menos 5 estrellas a menos de 0,5° de una fuente independiente | Unidad: `stars.bin` → cálculo → comparación con USNO en 3 fechas | VERIFICADO | `astro.test.ts`: 91 comparaciones con USNO, todas a menos de 0,05° |
| 2.5 | Con `burst` en 1, cada chispa asignada está sobre su estrella | Unidad para todas; navegador buscando el punto en los píxeles | VERIFICADO | `sparks.test.ts`: las 13.430 estrellas sobre el horizonte, error < 0,000002 de media pantalla. `sky.spec.ts`: estrellas de USNO encontradas en los píxeles a menos de 1,5 px, en ambos motores |
| 2.6 | Sin saltos al recorrer `burst` ni al interrumpir | Unidad: desplazamiento por paso; navegador: interrupción a mitad | VERIFICADO | `sparks.test.ts` y `sky.spec.ts` |
| 2.7 | De día se usa la noche de esa fecha, a las 22:00 de Mendoza | Unidad | VERIFICADO | `astro.test.ts` y `sky.spec.ts` |

Las 13 roturas a propósito de esta etapa se detectan (`cielo` y `chispas`).

### Etapa 3

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 3.1 | Proporciones del original: luna 0,874 y sol 0,826 del radio del hueco, relación de aspecto del hueco 2,11 | Medidas sobre el cuadro 1 y unidad de `layout.ts` | VERIFICADO | Superposición con el cuadro 1 |
| 3.2 | Color y relieve de la Luna salen de NASA, orientados como se ven desde Mendoza (sur arriba) | `moon.spec.ts`: Tycho, cuatro mares y tierras altas por su latitud y longitud | VERIFICADO | 2 pruebas × 2 motores. Error a propósito "mapa invertido" detectado |
| 3.3 | La luna rueda sin patinar sobre la bandeja | Unidad del ángulo y `moon.spec.ts` con `progress` 0,2 | VERIFICADO | "Rueda al revés" detectado |
| 3.4 | Una luz coherente: el sol ilumina la luna, el hueco y el fondo; la luna proyecta sombra | Captura en 0, 0,25 y 0,4 | VERIFICADO | El costado derecho de la luna se enciende, la sombra cae a la izquierda y abajo |
| 3.5 | Superficie solar viva y sobria | Diferencia entre `seconds=0` y `3` | VERIFICADO | Cambia solo dentro del disco, hasta 21/255. La sensación en movimiento queda en NO VERIFICABLE ACÁ |
| 3.6 | Cerámica mate, sin bandas de color | Captura ecualizada | VERIFICADO | Solo se ve ruido parejo |
| 3.7 | Comparación con los cuadros 1 y 75 del video | Tabla de abajo | VERIFICADO | Ver "Diferencias con el original" |
| 3.8 | Igual en WebGPU y WebGL 2 | Diferencia de píxeles | VERIFICADO | Media 0,01/255, máximo 19 en bordes |

#### Diferencias con el original, modo claro

| Diferencia | Clase |
|---|---|
| Luna con mapas reales en vez de manchas y cráteres genéricos | Mejora intencional |
| Sur arriba, como se la ve desde Mendoza | Impronta propia |
| Fondo un poco más crema y menos rosado | Intencional: el pedido dice crema |
| Escena 7 % más grande en pantalla | Intencional: se aprecia mejor la luna |
| Sol con granulación y borde oscurecido como el real | Mejora intencional |
| Al cruzar por delante del sol, la luna pierde la luz frontal | Corrección: en el original el borde se funde con el sol y la luna parece recortada |
| Pared del hueco: era una banda gris pareja | Corregida: cae a pique y se curva |
| El resplandor se sumaba sobre la luna y la hacía transparente | Corregida |

### Etapa 4

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 4.1 | Capturas en 0, 0,25, 0,5, 0,75, 0,9 y 1 se sostienen por separado | Abrirlas una por una | VERIFICADO | Vistas a 1440×900 |
| 4.2 | Sin cortes ni bandas de color | Captura nocturna ecualizada, y unidad: el ambiente no salta más de 0,02 por milésima de `progress` | VERIFICADO | `ambience.test.ts` |
| 4.3 | El ambiente depende del sol tapado, no de la posición a secas | Unidad contra conteo de puntos | VERIFICADO | "Área tapada" y "anochecer lineal" detectados |
| 4.4 | Corona fina con filamentos | Captura | VERIFICADO | Anillo, filamentos hasta 1,5 radios y plumas cortas en los polos |
| 4.5 | La luz pasa por valles lunares reales | El borde usa la altura de NASA en ese ángulo de giro | VERIFICADO | Perlas en las puntas de la medialuna con 0,9 |
| 4.6 | Igual en los dos motores | Diferencia de píxeles | VERIFICADO | Media 0,004/255 |

## Medidas del video de referencia

- Hueco: 63 % del ancho en 4:3, con borde superior en sombra e inferior iluminado. Hay una luz suave desde arriba además del sol.
- `progress` ≈ 0,28: fondo todavía claro. ≈ 0,61: (176, 182, 200). ≈ 0,86: (78, 88, 115). Total: (16, 18, 23).
- Las chispas salen con `progress` cerca de 0,8. Son trazos, no puntos, y giran en sentido antihorario.
- En la noche la luna no es negra pura: gris azulado muy oscuro, con un anillo fino.
- Al volver, el sol aparece naranja apagado y se aclara a amarillo mientras caen las chispas.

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

- **Encuadre del cielo.** Mirada al sur, con el polo sur celeste exactamente detrás del eclipse: el cielo real gira alrededor de ese punto, y las chispas frenan girando en el mismo sentido. Media pantalla son 28°. Es una decisión estética mía, a confirmar en la pausa.
- Proyección estereográfica: conserva la forma de las constelaciones.
- Se corrige la precesión. No se corrigen refracción, nutación ni movimiento propio. Los dos últimos no llegan a 0,05° en las estrellas comparadas; la refracción alcanza unos 0,5° solo junto al horizonte.
- "De día" significa Sol sobre el horizonte. En el crepúsculo se muestra el cielo de ese momento.
- La trayectoria se escribe una sola vez (`src/core/trajectory.ts`) y corre con números en las pruebas y con nodos en la placa de video. No pueden diferir.
- Si se vuelve a elegir oscuro con el sol destapado, las chispas en el aire siguen cayendo hasta que la luna tapa el sol.
- El catálogo pesa 151 KB y llega a magnitud 7,5: más de lo que ve el ojo, para que en pantalla queden miles.

## Revisiones

- **Etapa 0.** El revisor halló 10 puntos y se corrigieron todos. Los más serios: la lógica podía usar el navegador sin que lint avisara (ahora `src/core/tsconfig.json` compila sin DOM), ninguna prueba abría la página normal, y las pruebas salteadas pasaban.
- **Etapa 1.** El revisor halló 3 fallas graves, todas reproducidas antes de corregir: agarrar la luna en viaje invertía la elección; un arrastre veloz se cancelaba; soltar con velocidad completaba el eclipse sin chispas. También 5 medias y 3 menores. Sus mutaciones no detectadas quedaron como roturas permanentes.
- **Etapa 2.** Sin fallas graves. El revisor comparó por su cuenta 4.000 posiciones contra `astronomy-engine`: error máximo 0,0083°. Se corrigió: chispas mal escaladas al rotar la pantalla, catálogo dañado aceptado (ahora lleva cabecera y suma de control), catálogo lento que bloqueaba la escena, chispas congeladas al activar movimiento reducido en pleno arrastre, `smoothstep` con bordes invertidos y fechas fuera de rango. Las mutaciones que sobrevivían tienen prueba; quedaron 6 como roturas permanentes.
- **Pruebas cambiadas en la etapa 1.** "Salto al interrumpir" tomaba la referencia después de la acción y "cambio de tamaño" no movía el dedo: ninguna detectaba su rotura. Ahora sí. La captura de color de `smoke.spec.ts` mide una esquina, porque el centro ya no es fondo liso.

## Intentos fallidos

- Leer píxeles dos veces descartando la textura entre medio: Three.js 0.188 falla. Se reutiliza una sola textura.

- WebGPU con las 3 opciones del pedido: hay adaptador, pero presentar el canvas destruye el dispositivo (`Instance dropped in popErrorScope`). Reproducido sin Three.js. Agregar `--use-angle=vulkan` lo evita.
- Captura de pantalla del canvas WebGPU: negra en las 6 configuraciones con adaptador (Chromium completo y reducido, con y sin ventana, con y sin superficie Vulkan).

- Video de X: 403 con `curl` y con Chromium. No se intentó disfrazar el navegador.
- SIMBAD: la URL de consulta devolvió una página 404. Se reemplazó por la API de USNO.

- Cuadros acumulados en WebGPU sin presentación: las lecturas tardaban más de un minuto. En modo de prueba se espera a que la placa termine cada cuadro.
- La lectura de píxeles en WebGL 2 salía invertida en vertical; la prueba de Canopus lo detectó.

## Pendientes

- Confirmar en la pausa: encuadre del cielo con el polo detrás del eclipse, y umbrales 0,8 y 0,5.

- Etapa 5: en imágenes fijas la espiral casi no se nota, porque los puntos no dejan estela.
- Etapa 5: WebGPU por software rinde bastante menos que WebGL 2 por software (1 contra 12 cuadros por segundo con 100.000 chispas). No dice nada sobre una placa real, pero hay que medirlo en la PC.

- Cuadros del video de referencia. Hacen falta antes de cerrar la etapa 3.

## Pruebas adaptadas en las etapas 3 y 4

Los gráficos dejaron de ser planos, así que estas pruebas partían de supuestos falsos. Ninguna se quitó.

- Color de esquina: pedía un valor exacto. Ahora pide crema (claro y más rojo que verde, más verde que azul) en dos esquinas, y que la pantalla muestre lo mismo que la textura.
- Luna oscura: el límite pasó de 40 a 60 sobre 765. La luna de noche conserva textura, como en el original.
- Posición de la luna: buscaba lo más oscuro del hueco. Ahora mide dónde empieza y termina la medialuna del sol, con menos de 1,6 píxeles de error.
- Chispas ausentes: ahora mira fuera de la corona y exige cero, antes toleraba 30.
- Chispas sobre la luna: excluye el 10 % exterior, donde se derrama la corona. El límite pasó de 40 a 90; una chispa suma más de 300.
- "Cambio de tamaño" fallaba 1 de cada 16 veces: medía el botón antes de que la página se enterara del tamaño nuevo. El registro de eventos mostró que el arrastre nunca tocaba el botón. Ahora espera.
- "La escena se oculta" encontró un error real: el fundido esperaba a la placa de video. Corregido en `main.ts`.
