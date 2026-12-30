# Progreso

Estados: `VERIFICADO`, `FALLA`, `NO VERIFICABLE ACÁ`. Las pruebas se corrieron en Chromium sin placa de video.

## Etapa actual

El interruptor funciona y los tiempos coinciden con la referencia. **El parecido de las chispas y de la explosión todavía
no pasa la rúbrica completa.** Falta que la persona decida si alcanza.

## Funcionamiento

| Criterio | Estado | Evidencia |
|---|---|---|
| Clic, dedo, Espacio y Enter | VERIFICADO | Playwright, con la página en una subcarpeta |
| Arrastre: la perilla sigue al dedo y suelta para el lado correcto | VERIFICADO | Playwright con ratón y táctil: antes y después de la mitad, ir y volver, tirones, soltar fuera, perder el foco, cambiar el tamaño y mezclar con clics |
| Al soltar nada salta | VERIFICADO | Perilla y partículas medidas paso a paso en 8 puntos del recorrido |
| Se puede agarrar la perilla en plena animación | VERIFICADO | Playwright: en la ida, en la vuelta, recién llegada la noche y al final de la vuelta. En la explosión espera |
| El cielo queda vacío de noche | VERIFICADO | 0 partículas a los 1,27 segundos en 960×720, 390×844 y 1920×1080 |
| Mantener una tecla cuenta una sola vez | VERIFICADO | Playwright |
| `aria-checked` coincide con lo que se ve en reposo | VERIFICADO | Cuatro ráfagas de 5 a 12 clics, también en plena animación |
| No se pone lento | VERIFICADO | 50 idas y vueltas: mismo tiempo por cuadro al principio y al final |
| Se recupera si se corta la placa de video | VERIFICADO | Corte simulado con `perder()` |
| Movimiento reducido, y la elección se recuerda | VERIFICADO | Playwright |
| Sin WebGL 2 el interruptor funciona | VERIFICADO | Playwright |
| Escritorio y celular, consola limpia | VERIFICADO | 480×360 y Pixel 7 en vivo. Aspecto revisado en 5 tamaños, de 390×844 a 1720×720 |
| Fluidez en una placa real | NO VERIFICABLE ACÁ | No hay placa de video en el entorno |
| Cómo suena | NO VERIFICABLE ACÁ | Se comparó el volumen en el tiempo y el espectro, pero nadie lo escuchó |

## Parecido con la referencia

Un revisor que solo ve pares de imágenes juzgó 23 instantes. Cada ronda la hizo un revisor nuevo, y el criterio varía
entre uno y otro.

| Ronda | Momento | Forma | Color y luz | Partículas |
|---|---|---|---|---|
| 4 | 23 | 18 | 17 | 11 |
| 5 | 23 | 15 | 18 | 11 |
| 6 | 23 | 16 | 14 | 9 |
| 7 | 22 | 19 | 14 | 12 |
| 8 | 23 | 11 | 12 | 10 |
| 9 | 21 | 15 | 12 | 14 |

Los puntajes suben y bajan aunque la imagen no cambie: cada revisor es más o menos estricto. Por eso se sumó una comparación
a ciegas. Un juez ve 20 instantes con la versión subida antes (`f3514c6`), la nueva y la referencia, sin saber cuál es cuál.

| Comparación a ciegas | Gana la nueva | Empate | Gana la anterior |
|---|---|---|---|
| Versión de la ronda 9 | 15 (7 claras) | 2 | 3 (1 clara) |
| Versión final | 10 (5 claras) | 5 | 5 (ninguna clara) |

La versión final corrige puntos de la ronda 9. No volvió a pasar por la rúbrica, solo por la comparación a ciegas.

Diferencias que quedan, de más a menos visible:

1. **Vuelta +0,52**: hay menos chispas y menos bruma. El centro es redondo; en la referencia es una mancha estirada.
2. **Vuelta +0,68**: el centro de la explosión es más liso y parejo, con rayos más regulares.
3. **Vuelta +0,63**: el núcleo blanco es más chico y la bola se ve más nítida.
4. **Vuelta +0,78 y +0,95**: el borde quemado es más marrón. El sol tiene menos grano y faltan chispas gruesas abajo a la izquierda.
5. **Ida +0,43**: la llama es más fina, sin el bulto grande de arriba a la izquierda.
6. **Ida +0,90 a +1,75**: la referencia tiene chispas blancas. Acá hay un remolino dorado, a pedido.

## Decisiones

- WebGL 2 directo, sin bibliotecas: alcanza con un dibujo de fondo y uno de partículas.
- El sonido arranca apagado, a pedido.
- El arrastre se agregó a pedido. La referencia solo muestra clics, así que ese movimiento es diseño propio.
- La explosión no se recorre con el dedo: dura una fracción de segundo y a mano parece una foto trabada.
- Todo va 1,5 veces más rápido que la referencia, a pedido. El orden y las formas son los mismos. Los segundos de las tablas
  de arriba y del modo de prueba son los de la referencia.
- Los dos cambios terminan en el mismo remolino dorado. En la ida, los granitos del papel se apagan mientras se enciende el
  polvo de la noche. Antes brillaban los granitos, que llegaban al agujero amontonados de dos lados.
- La absorción usa la misma curva con que las partículas salen del sol, dada vuelta.
- La perilla va a la posición del dedo en cada cuadro, sin suavizado. Antes quedaba hasta 40 píxeles atrás.
- El agujero absorbe todo el polvo, a pedido. En la referencia el polvo sigue cayendo sin fin. Por eso la noche en reposo y
  el primer cuarto de segundo de la vuelta ya no coinciden con ella. Las tablas de arriba son anteriores a este cambio.
- El contorno del papel quemado sale de una tabla de medidas. Ajustarlo a ojo no daba la misma forma.
- La dirección y la velocidad de las chispas salen de un campo medido en la referencia. Ajustarlas a ojo no mejoraba.
- La posición del agujero se midió cuadro por cuadro. En la ida estaba hasta 12 píxeles corrida y se corrigió.
