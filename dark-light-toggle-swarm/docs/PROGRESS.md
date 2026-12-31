# Progreso

Memoria del proyecto. Leer al empezar cada vuelta y actualizar al terminarla.
Estados: `VERIFICADO`, `FALLA`, `NO VERIFICABLE ACÁ`.

## Etapa actual

**Segunda vuelta terminada, sin publicar.** Está en la rama `claude/stoic-cori-3wk7g3`: la perilla es una gota de agua, la luna y el sol
quedan macizos al llegar, y la gota se comprime contra la pared.

La primera vuelta está publicada en https://ryseofkylo.github.io/ui-lab/dark-light-toggle-swarm/

## Criterios y evidencia

Medido en un entorno sin placa de video, con dibujo por software. Las capturas se miraron una por una.

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 1 | En reposo la luna se reconoce: mares y Tycho en su lugar | `image.spec.ts`, en los píxeles | VERIFICADO | Brillo sobre 255: tierras altas 214; Serenidad 119, Tranquilidad 107, Crisis 121, Nubes 93, Fecundidad 130. Tycho 211 contra 181 a su alrededor. Coincide con el mapa de NASA y no con el mapa espejado |
| 2 | El sol tiene textura en todo el disco y nada queda en blanco puro | `image.spec.ts`, 61 zonas | VERIFICADO | Blanco puro: 0 píxeles. El canal azul no pasa de 185. Desvío de brillo de la zona más lisa: 7,8. El lienzo no pide HDR |
| 2b | Cómo se ve en una pantalla HDR | — | **NO VERIFICABLE ACÁ** | Se comprobó la configuración del lienzo, no una pantalla |
| 3 | En viaje se cuentan los granos | `image.spec.ts` los cuenta con zoom 8 en tres lugares del recorrido | VERIFICADO | Granos contados por cada uno esperable en esa superficie: 1,01, 0,69 y 0,55 |
| 3b | En reposo, un cuerpo macizo: sin huecos, borde limpio y volumen de esfera | `image.spec.ts`; `swarm.test.ts` | VERIFICADO | Sin huecos en el sol. El borde varía 0,3 % del radio en el sol y 0,7 % en la luna. Cerca del borde brilla 18 % y 14 % menos que en el centro |
| 3c | Son las mismas partículas, sin imagen detrás | Una sola lista. "El dibujo no lo funde" y "con huecos" detectados | VERIFICADO | Al llegar, cada grano crece 35 % y pierde su sombra y su borde |
| 4 | Misma cantidad de partículas en los dos lados | `swarm.test.ts` | VERIFICADO | Es una sola lista: cada partícula guarda sus dos lugares |
| 5 | Con la perilla quieta el enjambre queda suspendido, y la misma posición da la misma imagen | `toggle.test.ts` y `toggle.spec.ts`: arrastre de ida y de vuelta a 0,5 y 0,3 | VERIFICADO | Diferencia máxima entre ida y vuelta: 1/255 |
| 6 | Partículas y tira se ven bien sobre fondo claro | `image.spec.ts` | VERIFICADO | Color que cubre. "Suma luz en vez de cubrir" y "tira invisible de día" detectados |
| 7 | Clic, arrastre, dedo, Espacio, Enter y flechas; `role="switch"` y `aria-checked` coinciden con la imagen | `toggle.spec.ts` compara atributo, estado y píxeles | VERIFICADO | "aria-checked fijo" y "flechas al revés" detectados |
| 7b | Sensación con el dedo en un celular | — | **NO VERIFICABLE ACÁ** | Se probó con toques simulados |
| 8 | 20 clics rápidos terminan donde empezaron y 21 del otro lado | `toggle.test.ts` y `toggle.spec.ts` | VERIFICADO | |
| 9 | Bien en 1440×900 y 390×844; cambiar el tamaño no rompe nada | Capturas; `toggle.spec.ts` y `robust.spec.ts`, seis tamaños y cambio en pleno arrastre | VERIFICADO | |
| 10 | WebGPU, WebGL 2, y sin ninguno un interruptor simple | Toda la batería en los dos motores; `robust.spec.ts` | VERIFICADO | |
| 10b | El dibujo con WebGPU llega a la pantalla | Captura del navegador | **NO VERIFICABLE ACÁ** | Sale negra en este Chromium, igual que en Eclipse. Los píxeles se leen desde una textura |
| 11 | "Reducir movimiento" y baja automática de calidad, como en Eclipse | `toggle.spec.ts`, `adapt.spec.ts`, `governor.test.ts` | VERIFICADO | Con un reloj falso. Con una placa real: **NO VERIFICABLE ACÁ** |
| 12 | `?stats=1` muestra los cuadros por segundo | `robust.spec.ts` y captura | VERIFICADO | |
| 13 | Consola sin errores | `fixtures.ts`: toda prueba falla si hay un error o una advertencia | VERIFICADO | "Error tardío en consola" detectado |
| 14 | La gota llega en 0,35 s, se pasa 9 %, y al soltar cuenta el envión | `toggle.test.ts` | VERIFICADO | El enjambre se rearma en cerca de 0,9 s. Después de un clic, todo queda quieto a los 2,5 s |
| 15 | La tira va de abajo a arriba por fuera del vidrio, de azul violáceo a ámbar | `image.spec.ts`, cinco posiciones | VERIFICADO | "Siempre abajo" y "mismo color de día" detectados |
| 16 | Es un viaje y no un fundido | `swarm.test.ts` | VERIFICADO | Toda partícula recorre al menos 0,7 radios. "Fundido en vez de viaje" detectado |
| 17 | Si se pierde la placa, se rearma y conserva el estado | `robust.spec.ts`, pérdida doble y quíntuple | VERIFICADO | Pérdida simulada, no real |
| 18 | Los otros experimentos no cambian | `git diff` | VERIFICADO | Fuera de la carpeta solo cambian los textos de Enjambre en `index.html` y `README.md` de la raíz |
| 19 | Fluidez | — | **NO VERIFICABLE ACÁ** | Sin placa de video. Acá da 4 cuadros/s por software, con 40.000 partículas y calidad alta, que no dice nada de una placa real |

### La gota

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 20 | Conserva el agua: lo que pierde a lo ancho lo gana a lo alto | `drop.test.ts`, 6.000 cuadros de clics, tirones y apretones al azar | VERIFICADO | La superficie varía menos de 0,6 % |
| 21 | Nunca atraviesa la pared | El mismo recorrido, medido contra la forma del hueco | VERIFICADO | Siempre queda una película de más de 1,5 px |
| 22 | Toca, se aplasta y toma la curva de la pared, también arriba y abajo | `drop.test.ts`; `drop.spec.ts` busca el contorno en los píxeles; capturas | VERIFICADO | "Se hace cintura" detectado |
| 23 | Más empuje, más compresión, con resistencia creciente y un límite | `toggle.test.ts`; `drop.spec.ts` con el mouse | VERIFICADO | Cada tramo igual de mano rinde menos del 70 % del anterior |
| 24 | Quieta y apretada cede un poco más, y se asienta sin temblar | Lo mismo | VERIFICADO | Después de 6 s la imagen no cambia en ningún píxel |
| 25 | Al soltar rebota y ondula hasta quedar quieta, y no cambia de lado | `toggle.test.ts`, con tirones de vuelta de 1 a 3 cuadros; `drop.spec.ts` | VERIFICADO | "Soltar comprimida cambia de lado" detectado |
| 26 | Los dos extremos se comportan igual | `toggle.test.ts` y `drop.test.ts`, en espejo | VERIFICADO | |
| 27 | En viaje se estira, la cola llega tarde y al frenar bambolea | `toggle.test.ts`; cuadros mirados uno por uno | VERIFICADO | |
| 28 | Si se la agarra mientras rebota, no salta | `toggle.test.ts` | VERIFICADO | Antes saltaba hasta 60 px |
| 29 | Transparente, con el reflejo del lado de la tira y la luz junta en el opuesto | `drop.spec.ts`, en tres posiciones | VERIFICADO | "Reflejo simétrico, como un botón" detectado |
| 30 | Sin manchas rosadas de día | `drop.spec.ts`, 120 direcciones, en reposo y apretada | VERIFICADO | |
| 31 | Que se sienta como agua en la mano | — | **NO VERIFICABLE ACÁ** | Es una sensación: hay que probarla |

Pruebas: 65 unitarias y 112 en navegador, 56 por motor.

`node scripts/break-verify.mjs` mete 80 errores a propósito, cada uno en una copia. Los 80 se detectan.
La primera corrida dejó pasar 5. Se reforzaron tres pruebas. Los otros dos errores no producían un defecto visible y se cambiaron por otros que sí.

### Criterios que cambiaron

- **3.** Antes pedía contar los granos en reposo. Lo cambió el pedido de la segunda vuelta.
- **2.** La zona más lisa del sol pedía un desvío de 9 y ahora pide 5. Buena parte de ese desvío era la sombra de cada grano.
- **Llamaradas.** Ya no hay: con el cuerpo macizo quedaban como polvo suelto alrededor. Sus partículas están en el disco.

## Decisiones

- **Una sola lista de partículas.** Cada una guarda su lugar, tamaño y color en la luna y en el sol. No hay imagen detrás.
- **Dos capas.** Un 24 % arma el cuerpo, más oscuro y apenas por debajo de la superficie. Tapa el fondo entre los granos.
- **Fundir en vez de sumar granos.** Con más partículas, pero sueltas, el astro seguía pareciendo arena.
- **Sol más luminoso que en la foto.** Las formas son de NASA; el brillo y el dorado, no. Si no, sobre fondo claro parecía una brasa apagada.
- **El contorno se calcula en el procesador,** en 128 direcciones, y viaja a la placa como una textura. Así las garantías se prueban con números.
- **La superficie se conserva buscando el tamaño,** no con una fórmula aproximada: vale para cualquier forma y cualquier pared.
- **El brillo es la tira reflejada.** Es la única fuente de luz. Está corrida del eje: con simetría exacta parecía un botón.
- **El resplandor de la luna es una licencia.** Ilumina apenas el agua para que no quede recortada.
- **Parejas por ángulo con la distancia barajada.** Así ninguna partícula tiene su lugar del sol donde ya estaba.
- **El enjambre persigue a la perilla** en vez de estar atado a ella. Con un clic tarda 0,9 s y la perilla 0,35. Quieta, la iguala.
- **40.000 partículas en escritorio y 15.500 en un celular.** Con las mismas en los dos, en el celular el grano mediría menos de un píxel.
- **Granos más finos alrededor de Tycho**, con más contraste. Con granos parejos el cráter no se distinguía.
- **Sin HDR**, para que ninguna pantalla lleve el sol al blanco.
- **La luz tiñe, no se suma.** Sobre un fondo claro, sumar luz no se nota.
- **Sur arriba**, como se ve la Luna desde Mendoza y como en Eclipse.
- `aria-checked` cambia al decidir; la escena llega después. En reposo siempre coinciden. La etiqueta es "Modo claro".
- `@playwright/test` fijo en 1.63.0, la versión del Chromium de este entorno.

## Problemas encontrados

| Problema | Arreglo |
|---|---|
| El remolino tapaba el rebote de llegada | El remolino se apaga antes: el último tramo queda para el rebote |
| Tycho resaltaba menos de lo pedido | En el sur, el brillo se mide contra el de Tycho: él queda igual y lo demás se oscurece |
| La prueba del vidrio pasaba aunque no deformara nada | Ahora mide en el borde lo que trae la lente y cómo se separan los colores |
| La ida y la vuelta diferían en 5/255 por redondeo | La posición arrastrada se redondea a 1/100.000 del recorrido |
| Con la máquina cargada, una prueba leía las esferas lisas antes de que llegaran los datos | La página avisa con `data-surface` qué datos usa |
| Apretada, la gota se hacía un reloj de arena | La base es más llena que una elipse, y una prueba vigila el lado libre |
| El borde del sol quedaba ralo | Los granos del cuerpo llegan justo al borde |
| Un grano que salía del centro y volvía al centro casi no se movía | Toma una órbita más amplia |
| Cada cambio de tamaño volvía a reducir los mapas | Las reducciones se guardan |

## Pendiente

- En la PC con la RTX 5070 Ti: fluidez con 40.000 partículas, WebGPU en pantalla, HDR.
- En un celular: fluidez y sensación con el dedo, sobre todo al apretar contra la pared.
