# Progreso

Memoria del proyecto. Leer al empezar cada vuelta y actualizar al terminarla.
Estados: `VERIFICADO`, `FALLA`, `NO VERIFICABLE ACÁ`.

## Etapa actual

**Las seis etapas están cerradas.** Queda lo que solo se puede comprobar en equipos reales.

## Criterios y evidencia

### Etapa 0

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 0.1 | `npm run verify` pasa | Correrlo y ver código de salida 0 | VERIFICADO | `npm run verify` → salida 0. Al cierre: 71 pruebas unitarias y 134 en navegador, 67 por motor |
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
| 1.6 | Con movimiento reducido, si la persona elige el fundido, no hay explosión: `burst` nunca toma valores intermedios | Unidad y navegador | VERIFICADO | `toggle.test.ts` y `toggle.spec.ts` |

Las roturas a propósito de esta etapa se detectan (`node scripts/break-verify.mjs` con `interacción`, `gestos` e `imagen`).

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

Las roturas a propósito de esta etapa se detectan (`cielo` y `chispas`).

### Etapa 3

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 3.1 | Proporciones del original: luna 0,874 y sol 0,826 del radio del hueco, relación de aspecto del hueco 2,11 | Medidas sobre el cuadro 1 y unidad de `layout.ts` | VERIFICADO | Superposición con el cuadro 1 |
| 3.2 | Color y relieve de la Luna salen de NASA, orientados como se ven desde Mendoza (sur arriba) | `moon.spec.ts`: Tycho, cuatro mares y tierras altas por su latitud y longitud | VERIFICADO | 2 pruebas × 2 motores. Error a propósito "mapa invertido" detectado |
| 3.3 | La luna rueda sin patinar sobre la bandeja | Unidad del ángulo y `moon.spec.ts` con `progress` 0,2 | VERIFICADO | "Rueda al revés" detectado |
| 3.4 | Una luz coherente: el sol ilumina la luna, el hueco y el fondo; la luna proyecta sombra | `shading.spec.ts`, en píxeles | VERIFICADO | Estuvo mal marcado como verificado: el revisor midió que la sombra caía hacia el sol. Corregido. Ahora a la izquierda hay 11/255 menos que a la derecha, y tres roturas de luz se detectan |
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
| Sol con manchas difusas (antes, un grano que en rojo se veía cuadriculado) y borde oscurecido como el real | Mejora intencional |
| Al cruzar por delante del sol, la luz de la luna se retira a una franja angosta del borde | Corrección: en el original el borde se funde con el sol y la luna parece recortada |
| Pared del hueco: era una banda gris pareja | Corregida: cae a pique y se curva |
| El resplandor se sumaba sobre la luna y la hacía transparente | Corregida |

### Etapa 4

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 4.1 | Capturas en 0, 0,25, 0,5, 0,75, 0,9 y 1 se sostienen por separado | Abrirlas una por una | VERIFICADO | Vistas a 1440×900 |
| 4.2 | Sin cortes ni bandas de color | Captura nocturna ecualizada, y unidad: el ambiente no salta más de 0,02 por milésima de `progress` | VERIFICADO | `ambience.test.ts` |
| 4.3 | El ambiente depende del sol tapado, no de la posición a secas | Unidad contra conteo de puntos | VERIFICADO | "Área tapada" y "anochecer lineal" detectados |
| 4.4 | Corona fina con filamentos | Captura y `shading.spec.ts` | VERIFICADO | Anillo, filamentos hasta 1,5 radios y plumas cortas en los polos. "Sin corona" y "sin filamentos" detectados |
| 4.5 | La luz pasa por valles lunares reales | El borde usa la altura de NASA en ese ángulo de giro | VERIFICADO | Perlas redondas en las puntas de la medialuna con 0,95. Con terreno liso desaparecen: `shading.spec.ts` |
| 4.6 | Igual en los dos motores | Diferencia de píxeles | VERIFICADO | Media 0,004/255 |

### Etapa 5

Los criterios de las etapas 5 y 6 se escribieron junto con el código y no antes, como pedía el ciclo de trabajo.

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 5.1 | 100.000 chispas en calidad alta, 40.000 en media y 14.000 en baja | `particles.ts` | VERIFICADO | El ajuste fino según velocidad real queda para la PC |
| 5.2 | Las chispas son trazos y giran en espiral, iguales a la ida y a la vuelta | Capturas; el trazo une dos instantes de la misma función | VERIFICADO | Película de ida y vuelta mirada cuadro a cuadro |
| 5.3 | Dorado, rosa y violeta, en ese orden | `shading.spec.ts`, contando píxeles | VERIFICADO | "Rosa y violeta cambiados" detectado. La luz sobre la cerámica también cambia de dorado a violeta |
| 5.4 | Las chispas iluminan la cerámica, la luna y el sol | `shading.spec.ts` y capturas | VERIFICADO | "Chispas iluminando al revés" y "no iluminan la cerámica" detectados |
| 5.5 | 50 ciclos no aumentan la memoria de forma sostenida | Medición aparte y `robust.spec.ts` | VERIFICADO | Con 60 ciclos: 5,49 → 6,11 MB. Sin ciclos, el mismo tiempo: 5,50 → 6,00. Objetos en la placa: constantes. "Una fuga por noche" detectado |
| 5.6 | Igual en los dos motores | Diferencia de píxeles | VERIFICADO | Media 0,006/255, máximo 13 |
| 5.7 | Al volver se distingue el disco del sol | `shading.spec.ts` con `burst` 0,1 a 0,28 en calidad alta | VERIFICADO | El revisor midió que se quemaba. Corregido. "El sol se quema al volver" detectado |
| 5.8 | La explosión empieza sin compilar nada nuevo | `robust.spec.ts` | VERIFICADO | "Compilar recién al explotar" detectado |
| 5.9 | Fluidez | — | **NO VERIFICABLE ACÁ** | Sin placa de video |

### Etapa 6

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 6.1 | Sonido propio, apagado por defecto, con la tecla M | `robust.spec.ts`, `soundscape.test.ts` | VERIFICADO | Cómo suena: **NO VERIFICABLE ACÁ** |
| 6.2 | Pantallas chicas y raras | `robust.spec.ts`: cinco tamaños; captura 390×844 y 844×390 | VERIFICADO | La sensación con el dedo: **NO VERIFICABLE ACÁ** |
| 6.3 | Si se pierde la placa de video, se rearma y conserva el estado | `robust.spec.ts`, pérdida doble y quíntuple | VERIFICADO | Pérdida simulada, no real. Tras cinco seguidas queda el interruptor simple |
| 6.4 | Con la pestaña oculta no salta ni suena | `robust.spec.ts` | VERIFICADO | |
| 6.5 | Sin placa ni motor, el interruptor se ve y funciona | `robust.spec.ts`, `adapt.spec.ts` | VERIFICADO | Formas simples en CSS |
| 6.6 | Mapas que tardan o fallan | `robust.spec.ts` | VERIFICADO | Espera 2 s como máximo y sigue con la luna lisa |
| 6.7 | La calidad baja sola si la placa no llega | `governor.test.ts` y `adapt.spec.ts` con reloj falso | VERIFICADO | Con una placa real: **NO VERIFICABLE ACÁ** |
| 6.8 | HDR solo si la pantalla lo soporta | `robust.spec.ts` lo fuerza; `adapt.spec.ts` comprueba que solo no se enciende | VERIFICADO | Cómo se ve: **NO VERIFICABLE ACÁ** |
| 6.9 | Una instalación limpia pasa `verify` | Clon nuevo desde GitHub, `npm ci`, `npm run verify` | VERIFICADO | Salida 0: 71 unitarias y 134 en navegador |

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

- Umbral de ida 0,8: al cruzarlo se confirma y la luna sigue sola, aunque el dedo no suelte. De vuelta es distinto: se decide al soltar, según de qué lado de 0,5 quedó la luna.
- `aria-checked` cambia al confirmar; la escena llega después. En reposo siempre coinciden.
- Si el sistema pide menos movimiento, la animación se ve igual y aparece un botón para elegir el fundido. Antes el fundido era automático, y en una PC con los efectos de Windows apagados parecía que la animación estaba rota.
- Fundido de movimiento reducido: la escena se oculta, salta y reaparece (0,35 s por lado). Arrastrar sigue moviendo la luna, porque ese movimiento lo hace la persona.

- **Encuadre del cielo.** Mirada al sur, con el polo sur celeste exactamente detrás del eclipse: el cielo real gira alrededor de ese punto, y las chispas frenan girando en el mismo sentido. Media pantalla son 28°. Es una decisión estética mía, a confirmar en la pausa.
- Proyección estereográfica: conserva la forma de las constelaciones.
- Se corrige la precesión. No se corrigen refracción, nutación ni movimiento propio. Los dos últimos no llegan a 0,05° en las estrellas comparadas; la refracción alcanza unos 0,5° solo junto al horizonte.
- "De día" significa Sol sobre el horizonte. En el crepúsculo se muestra el cielo de ese momento.
- La trayectoria se escribe una sola vez (`src/core/trajectory.ts`) y corre con números en las pruebas y con nodos en la placa de video. No pueden diferir.
- Si se vuelve a elegir oscuro con el sol destapado, las chispas en el aire siguen cayendo hasta que la luna tapa el sol.
- El catálogo pesa 151 KB y llega a magnitud 7,5: más de lo que ve el ojo, para que en pantalla queden miles.

## El regreso (después del cierre)

El dueño dijo que pasar de oscuro a claro no se sentía orgánico. Medido contra el video de referencia:

| | Referencia | Antes | Ahora |
|---|---|---|---|
| Con clic, el fondo empieza a aclarar | cerca de 0,8 s, con la luna en viaje | cerca de 1,2 s, con la luna quieta desde 0,7 s | cerca de 0,8 s, con la luna en viaje |
| Chispas sobre el fondo claro | naranjas y rosas | casi blancas | naranjas, rosas y violetas |
| Con la luna en la mano | las estrellas ya se desprenden | esperan al umbral | se desprenden apenas asoma el sol |

Se probaron cuatro prototipos fuera del repo. El dueño eligió A (ritmo) más C (acompaña a la mano) con el color de B.

Criterios:

- **A.** A la vuelta amanece mientras la luna termina de rodar. `ambience.test.ts`.
- **B.** De día la chispa es color que cubre, no luz que se suma. `shading.spec.ts`.
- **C.** Mientras se arrastra desde oscuro, `burst` sigue a la luna para los dos lados, con velocidad limitada. `toggle.test.ts`.

Si la persona se arrepiente:

- Volver antes de soltar, o soltar con la luna pasando la mitad hacia el sol: queda oscuro y cada estrella vuelve a su lugar.
- `aria-checked` cambia recién al soltar.
- Si el sistema corta el gesto (`pointercancel`), no decide nada: queda oscuro.
- Después de soltar vale la regla de siempre: otro toque invierte.
- Agarrar la luna en plena explosión no la apura, y agarrarla camino al eclipse no suelta chispas antes de tiempo.

El prototipo tenía un error que encontró una prueba vieja: ayudar a la luna camino al eclipse y soltarla temprano invertía la elección. Tres pruebas unitarias cambiaron porque exigían decidir la vuelta al cruzar; siguen comprobando lo mismo, al soltar.

Revisión independiente: una falla seria y tres menores, todas reproducidas con una prueba antes de corregir. Soltar con un tirón hacia el sol lo volvía a tapar aunque ya se hubiera elegido el día; una explosión que empezaba con la luna en la mano salía al doble de velocidad; tirar hacia el día al comienzo de la explosión seguía sacando chispas; y las estrellas rebotaban al detener la mano. La explosión de ida no es idéntica: cambian unos 180 de 360.000 píxeles en el borde de la luna.

La vieja atenuación de chispas delante del sol se quitó: de día la luz de las chispas ya no se suma, y medido entre `burst` 0,2 y 0,6 no aportaba nada.

## Publicación

Cada push a `claude/funny-meitner-ug4sp5` publica en https://ryseofkylo.github.io/ui-lab/dark-light-toggle-eclipse/ con `.github/workflows/deploy.yml`, en la raíz del repositorio. El flujo compila, pero no corre las pruebas: hay que correrlas antes.

## Revisiones

- **Etapa 0.** El revisor halló 10 puntos y se corrigieron todos. Los más serios: la lógica podía usar el navegador sin que lint avisara (ahora `src/core/tsconfig.json` compila sin DOM), ninguna prueba abría la página normal, y las pruebas salteadas pasaban.
- **Etapa 1.** El revisor halló 3 fallas graves, todas reproducidas antes de corregir: agarrar la luna en viaje invertía la elección; un arrastre veloz se cancelaba; soltar con velocidad completaba el eclipse sin chispas. También 5 medias y 3 menores. Sus mutaciones no detectadas quedaron como roturas permanentes.
- **Etapa 2.** Sin fallas graves. El revisor comparó por su cuenta 4.000 posiciones contra `astronomy-engine`: error máximo 0,0083°. Se corrigió: chispas mal escaladas al rotar la pantalla, catálogo dañado aceptado (ahora lleva cabecera y suma de control), catálogo lento que bloqueaba la escena, chispas congeladas al activar movimiento reducido en pleno arrastre, `smoothstep` con bordes invertidos y fechas fuera de rango. Las mutaciones que sobrevivían tienen prueba; quedaron 6 como roturas permanentes.
- **Pruebas cambiadas en la etapa 1.** "Salto al interrumpir" tomaba la referencia después de la acción y "cambio de tamaño" no movía el dedo: ninguna detectaba su rotura. Ahora sí. La captura de color de `smoke.spec.ts` mide una esquina, porque el centro ya no es fondo liso.

- **Etapas 3 y 4.** Tres fallas graves, todas reproducidas con los mismos números: la sombra de la luna caía hacia el sol; al acercarse, el borde que mira al sol se apagaba y el relieve quedaba iluminado al revés; y casi nada del sombreado tenía prueba. También: perlas con forma de barra, brasa que no teñía la luna, estrellas dibujadas sobre el sol, 5 segundos de espera con red lenta, relieve dañado por WebP y `smoothstep` con bordes invertidos. Todo corregido. `shading.spec.ts` tiene 7 pruebas nuevas y hay 10 roturas permanentes.
- **Relieve.** Guardado en AVIF 4:4:4 en vez de WebP. Contra las pendientes del TIFF original, la correlación este-oeste en 4K pasó de 0,90 a 0,94 y la amplitud de 73 % a 100 %, con el mismo peso.

- **Etapas 5 y 6.** Sin fallas graves; 8 medias y 7 menores, todas atendidas menos la primera de la lista de abajo. Las principales: la calidad automática se salteaba el nivel medio y de noche no se aplicaba; con menos de 4 cuadros por segundo no bajaba nunca; el sol se quemaba al volver; tras cinco pérdidas quedaba un canvas roto; sin placa no se veía el interruptor; la explosión compilaba su programa en el primer cuadro; y 8 de 12 mutaciones sobrevivían. Hay 15 roturas permanentes nuevas.
- **Prueba inestable.** "La escena se oculta" medía cuánto tardaba Playwright y no si había salto. Con la máquina cargada falló 3 de 16 veces. Ahora mide antes y después del clic en el mismo instante, y el límite bajó de 110 a 5.

- **Control final de las roturas.** De las 83, cuatro no se detectaban, y este registro ya daba dos por detectadas. "Se saltea el nivel medio": la prueba no pasaba suficientes cuadros en movimiento. "Las chispas no iluminan la cerámica": medía junto a la corona, que cambia sola. "El sol se quema": usaba calidad baja, donde no ocurre. "Una fuga por noche": la rotura quedó vieja al reutilizar el material. Se corrigieron las pruebas y ahora se detectan las 83.

## Intentos fallidos

- Leer píxeles dos veces descartando la textura entre medio: Three.js 0.188 falla. Se reutiliza una sola textura.

- WebGPU con las 3 opciones del pedido: hay adaptador, pero presentar el canvas destruye el dispositivo (`Instance dropped in popErrorScope`). Reproducido sin Three.js. Agregar `--use-angle=vulkan` lo evita.
- Captura de pantalla del canvas WebGPU: negra en las 6 configuraciones con adaptador (Chromium completo y reducido, con y sin ventana, con y sin superficie Vulkan).

- Video de X: 403 con `curl` y con Chromium. No se intentó disfrazar el navegador.
- SIMBAD: la URL de consulta devolvió una página 404. Se reemplazó por la API de USNO.

- Cuadros acumulados en WebGPU sin presentación: las lecturas tardaban más de un minuto. En modo de prueba se espera a que la placa termine cada cuadro.
- La lectura de píxeles en WebGL 2 salía invertida en vertical; la prueba de Canopus lo detectó.

## Pendientes

- Todo lo marcado NO VERIFICABLE ACÁ: fluidez, HDR, sonido, tacto y presentación de WebGPU en pantalla.
- Una pantalla limitada a 30 cuadros por segundo, por ejemplo por ahorro de batería, baja la calidad aunque la placa sobre. Desde la página no se distingue de una placa lenta.
- Sin probar: Firefox, Safari y rotar el teléfono en plena explosión.
- Las chispas frenan en sentido horario, como gira el cielo austral. En el original giran al revés. Es intencional.

## Pruebas adaptadas en las etapas 3 y 4

Los gráficos dejaron de ser planos, así que estas pruebas partían de supuestos falsos. Ninguna se quitó.

- Color de esquina: pedía un valor exacto. Ahora pide crema (claro y más rojo que verde, más verde que azul) en dos esquinas, y que la pantalla muestre lo mismo que la textura.
- Luna oscura: el límite pasó de 40 a 60 sobre 765. La luna de noche conserva textura, como en el original.
- Posición de la luna: buscaba lo más oscuro del hueco. Ahora mide dónde empieza y termina la medialuna del sol, con menos de 1,6 píxeles de error.
- Chispas ausentes: ahora mira fuera de la corona y exige cero, antes toleraba 30.
- Chispas sobre la luna: excluye el 10 % exterior, donde se derrama la corona. El límite pasó de 40 a 90; una chispa suma más de 300.
- "Cambio de tamaño" fallaba 1 de cada 16 veces: medía el botón antes de que la página se enterara del tamaño nuevo. El registro de eventos mostró que el arrastre nunca tocaba el botón. Ahora espera.
- "La escena se oculta" encontró un error real: el fundido esperaba a la placa de video. Corregido en `main.ts`.

## Pruebas adaptadas en las etapas 5 y 6

- Chispas sobre la luna: ahora mira el 60 % central. Las chispas iluminan el borde a propósito. El límite de 90 sigue igual.
- "La luna dibujada y el botón": medía la sombra de la pared izquierda, que desapareció al corregir la dirección de la luz. Ahora ubica el borde dibujado y exige que esté a 3 píxeles del botón o menos. "Botón corrido del hueco" se sigue detectando.
- Mapas lentos: el máximo de espera bajó de 5 a 2 segundos.
