# Progreso

Estados: `VERIFICADO`, `FALLA`, `NO VERIFICABLE ACÁ`. Las pruebas se corrieron en Chromium sin placa de video.

## Etapa actual

El tablero está completo y pasa las diez pruebas pedidas. **No se pudo comparar con la referencia**: las imágenes no llegaron
al entorno donde se hizo. Se siguieron las medidas, los colores y los tiempos escritos en el pedido.

## Funcionamiento

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | 48 registros que suman 2.418.306. La columna 28 mide 17 puntos | VERIFICADO | `estado()`. Con un valor cambiado a propósito, la prueba falla |
| 2 | 38 + 17 + 412 + 1.204 = 1.671 abiertos, y 1.633 retenidos | VERIFICADO | `estado()` |
| 3 | 87 %, mediana de 149 y exceso de 41 | VERIFICADO | `estado()` |
| 4 | Aplicar arreglos da 17, 55 y 97 %. Deshacer vuelve todo atrás | VERIFICADO | Cifras y textos iguales, e imagen idéntica a la inicial |
| 5 | En 7 días hay 42 columnas y las últimas 6 suman 2.418.306 | VERIFICADO | `estado()`, también con los arreglos aplicados |
| 6 | El mismo instante da la misma imagen | VERIFICADO | 6 instantes, dos cargas cada uno, archivos idénticos |
| 7 | En reposo solo se dibuja el banner | VERIFICADO | En 2 segundos: banner +60, lo demás +0. Con el banner fuera de la vista, nada |
| 8 | Consola limpia y ningún pedido a otro dominio | VERIFICADO | Todas las corridas. También abierto como archivo, sin servidor |
| 9 | Sin desplazamiento horizontal ni textos cortados o pisados | VERIFICADO | 360, 390, 768, 1024, 1200, 1440, 1600 y 1920 px, en tres estados |
| 10 | Cartel con ratón, toque y teclado | VERIFICADO | Con ratón, todas las columnas en seis anchos. Con toque, seis columnas en 360 y 390 px |
| | Contraste mínimo de 4,5 a 1 | VERIFICADO | Medido sobre la imagen, con el banner en 10 posiciones. El peor caso da 4,94 |
| | Zonas de toque de 44 px en celular | VERIFICADO | 360 y 390 px |
| | Movimiento reducido, y la elección se recuerda | VERIFICADO | Playwright |
| | Con la pestaña oculta no se dibuja | NO VERIFICABLE ACÁ | El código lo corta, pero no se probó con una pestaña oculta de verdad |
| | Fluidez en una placa real, y en un celular real | NO VERIFICABLE ACÁ | Calcular un cuadro del banner lleva 0,12 ms. Falta medir el desenfoque del derrame |
| | Firefox y Safari | NO VERIFICABLE ACÁ | Solo hay Chromium en el entorno |
| | Parecido con la referencia | NO VERIFICABLE ACÁ | No se contó con las imágenes |

## Revisión visual

| Vuelta | Diferencia encontrada | Arreglo |
|---|---|---|
| 1 | Quedaba una cifra fantasma apagada a la izquierda del `2.418K` | Solo se dibujan las cifras del número actual |
| 1 | El derrame lavaba los colores del centro del banner | La trama va por encima del derrame |
| 2 | La cabeza del medidor pisaba al punto vecino | Los vecinos se apagan |
| 2 | La página medía 901 px en una pantalla de 900 | Un píxel menos en el encabezado |

## Decisiones

- El número de puntos va a la derecha del título, en el mismo renglón. Así la grilla de 18 filas entra sin taparlo.
- El número de cada fila de controles es texto, no puntos: un `1.204` de puntos no entra junto a los 14 días.
- El paso de los números se redondea a píxeles enteros de la pantalla (3,6 pasa a 4 o a 3,5). Si no, las celdas salen desparejas.
- Los puntos prendidos del medidor son lavanda, porque el lavanda marca el avance.
- El reloj tiene además un aro de puntos casi invisibles, para que se note la grilla apagada.
- Las filas con problemas de la bandeja son botones. Así el dato se puede señalar también con el dedo y con el teclado.
- Los íconos de los problemas son grillas de 5×5 puntos, hechas para este experimento.
- Los 36 valores viejos de "7 días" son inventados, con menos registros en Navidad y el fin de semana.
- Los textos que llevan una cifra calculada los escribe `script.js` antes del primer cuadro. Los fijos están en `index.html`.
- Entre 760 y 1199 px la bandeja va arriba de todo, también antes del título.

## Pendientes

- Comparar con las imágenes de referencia.
- Completar la autoría del video en `CREDITS.md`.
