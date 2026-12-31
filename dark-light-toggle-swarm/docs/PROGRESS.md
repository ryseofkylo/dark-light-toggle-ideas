# Progreso

Memoria del proyecto. Leer al empezar cada vuelta y actualizar al terminarla.
Estados: `VERIFICADO`, `FALLA`, `NO VERIFICABLE ACÁ`.

## Etapa actual

**Terminado, sin publicar.** Vive en la rama `claude/stoic-cori-3wk7g3`. Pasa a la rama principal cuando la persona escriba "publicá".
Queda lo que solo se puede comprobar en equipos reales.

## Criterios y evidencia

Medido en un entorno sin placa de video, con dibujo por software. Las capturas se miraron una por una.

| # | Criterio | Cómo se comprueba | Estado | Evidencia |
|---|---|---|---|---|
| 1 | En reposo la luna se reconoce: mares y Tycho en su lugar | `image.spec.ts`, en los píxeles; captura al lado de la de Eclipse | VERIFICADO | Brillo sobre 255: tierras altas 195; Serenidad 100, Tranquilidad 92, Crisis 106, Nubes 72, Fecundidad 117. Tycho 190 contra 169 a su alrededor. Coincide con el mapa de NASA y no con el mapa espejado |
| 2 | El sol tiene textura en todo el disco y nada queda en blanco puro | `image.spec.ts`, 61 zonas | VERIFICADO | Blanco puro: 0 píxeles. El canal azul no pasa de 229. Desvío de brillo de la zona más lisa: 15,7. El lienzo no pide HDR |
| 2b | Cómo se ve en una pantalla HDR | — | **NO VERIFICABLE ACÁ** | Se comprobó la configuración del lienzo, no una pantalla |
| 3 | De cerca se distinguen los granos | `image.spec.ts` cuenta granos con zoom 6; captura con zoom 5 | VERIFICADO | "Parece una foto" detectado |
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
| 14 | La perilla llega en 0,35 s, se pasa 9 %, se estira, y al soltar cuenta el envión | `toggle.test.ts` | VERIFICADO | El enjambre se rearma en cerca de 0,9 s |
| 15 | La tira va de abajo a arriba por fuera del vidrio, de azul violáceo a ámbar | `image.spec.ts`, cinco posiciones | VERIFICADO | "Siempre abajo" y "mismo color de día" detectados |
| 16 | Es un viaje y no un fundido | `swarm.test.ts` | VERIFICADO | Toda partícula recorre al menos 0,7 radios. "Fundido en vez de viaje" detectado |
| 17 | Si se pierde la placa, se rearma y conserva el estado | `robust.spec.ts`, pérdida doble y quíntuple | VERIFICADO | Pérdida simulada, no real |
| 18 | Los otros experimentos no cambian; tarjeta, README, créditos y captura listos | `git diff` y copia limpia con `npm ci` y todos los pasos de `verify` | VERIFICADO | Fuera de la carpeta solo cambian `index.html` y `README.md` de la raíz. Copia limpia: 44 pruebas unitarias y 92 en navegador, 46 por motor. El build anda dentro de una subcarpeta |
| 19 | Fluidez | — | **NO VERIFICABLE ACÁ** | Sin placa de video. Acá da 6 cuadros/s por software, que no dice nada de una placa real |

`node scripts/break-verify.mjs` mete 52 errores a propósito, cada uno en una copia. Los 52 se detectan.
La primera vuelta detectó 49 de 51: la prueba del vidrio y la de Tycho eran flojas. Se reforzaron y se sumó un caso.

## Decisiones

- **Una sola lista de partículas.** Cada una guarda su lugar, tamaño y color en la luna y en el sol. No hay imagen detrás.
- **Dos capas.** Un 24 % arma el cuerpo, más oscuro y apenas por debajo de la superficie. Tapa el fondo entre los granos.
- **Parejas por ángulo con la distancia barajada.** Así ninguna partícula tiene su lugar del sol donde ya estaba.
- **El enjambre persigue a la perilla** en vez de estar atado a ella. Con un clic tarda 0,9 s y la perilla 0,35. Quieta, la iguala.
- **Menos partículas en pantallas chicas:** 7.000 en un celular. Con 18.000 el grano mediría menos de un píxel.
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
| Cada cambio de tamaño volvía a reducir los mapas | Las reducciones se guardan |

## Pendiente

- En la PC con la RTX 5070 Ti: fluidez, WebGPU en pantalla, HDR.
- En un celular: fluidez y sensación con el dedo.
