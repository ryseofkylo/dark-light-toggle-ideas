# Progreso

Estados: `VERIFICADO`, `FALLA`, `NO VERIFICABLE ACÁ`. Las pruebas se corrieron en Chromium sin placa de video.

## Etapa actual

El interruptor funciona y los tiempos coinciden con la referencia. **El parecido de las chispas y de la explosión todavía
no pasa la rúbrica completa.** Falta que la persona decida si alcanza.

## Funcionamiento

| Criterio | Estado | Evidencia |
|---|---|---|
| Clic, dedo, Espacio y Enter | VERIFICADO | Playwright, con la página en una subcarpeta |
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

Después de la ronda 6 solo se afinaron los aros y se quitaron motas sobre el sol. Ese cambio no pasó por un revisor.

Diferencias que quedan, de más a menos visible:

1. **Vuelta +0,68**: el centro de la explosión tiene un borde liso. En la referencia es deshilachado y con más rayos.
2. **Vuelta +0,42 a +0,52**: las chispas son más rectas y nítidas, con menos bruma entre ellas.
3. **Ida +0,70 a +1,40**: hay menos chispas cerca del agujero, y son más largas.
4. **Vuelta +0,63**: la bola es más blanca, con menos textura naranja.
5. **Ida +0,43**: la llama gruesa está abajo. En la referencia está arriba.

## Decisiones

- WebGL 2 directo, sin bibliotecas: alcanza con un dibujo de fondo y uno de partículas.
- El sonido arranca apagado, a pedido.
- No hay arrastre: la referencia solo muestra clics.
- El contorno del papel quemado sale de una tabla de medidas. Ajustarlo a ojo no daba la misma forma.
