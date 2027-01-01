# Progreso

Estados: `VERIFICADO`, `FALLA`, `NO VERIFICABLE ACÁ`. Las pruebas se corrieron con Playwright en Chromium, sin placa de video
y desde una carpeta temporal fuera del repositorio.

## Etapa actual

El tablero está completo y pasa las diez pruebas pedidas. Falta verlo en una computadora y en un celular reales.

## Pruebas pedidas

| # | Prueba | Estado | Evidencia |
|---|---|---|---|
| 1 | 48 registros que suman 2.418.306. La columna 28 mide 17 puntos | VERIFICADO | `estado()`. Con 26.411 en lugar de 26.410 la prueba falla, como corresponde |
| 2 | 38 + 17 + 412 + 1.204 = 1.671, y 1.671 − 38 = 1.633 | VERIFICADO | `estado()` |
| 3 | 26/30 da 87. Mediana de 149 y exceso de 41 | VERIFICADO | `estado()`, con 13 noches anteriores |
| 4 | Con los arreglos: 17, 55 y 97 %. "Deshacer" vuelve todo atrás | VERIFICADO | Cifras, textos y los cinco lienzos idénticos a los del inicio |
| 5 | En 7 días hay 42 columnas y las últimas 6 suman 2.418.306 | VERIFICADO | Naranjas: 39 y 41. Con los arreglos, solo 41 |
| 6 | El mismo `t` da la misma imagen dos veces | VERIFICADO | 6 instantes, dos cargas cada uno, capturas idénticas |
| 7 | En reposo solo se dibuja el banner | VERIFICADO | En 2 segundos: banner +60, lo demás +0 |
| 8 | Consola sin errores y ningún pedido a otro dominio | VERIFICADO | Todas las corridas |
| 9 | Sin desplazamiento horizontal ni textos cortados o pisados | VERIFICADO | 360, 390, 768, 1024, 1200, 1440, 1600 y 1920 px, en tres estados cada uno |
| 10 | Cartel con ratón, toque y teclado | VERIFICADO | Ratón: todas las columnas, en 4 anchos y los dos períodos. Toque: 6 columnas, extremos incluidos, en 360 y 390 px |

## Otras comprobaciones

| Criterio | Estado | Evidencia |
|---|---|---|
| El dibujo es igual al del código del pedido | VERIFICADO | Las dos funciones ampliadas, píxel a píxel contra las originales, en 9 instantes |
| Contraste mínimo de 4,5 a 1 | VERIFICADO | Medido sobre la imagen con el banner en 10 posiciones y 4 anchos. El peor caso da 4,66 |
| Zonas de toque de 44 px en celular | VERIFICADO | 360 y 390 px |
| Movimiento reducido, y la elección se recuerda | VERIFICADO | También sin `localStorage` |
| Con el banner fuera de la vista no se dibuja nada | VERIFICADO | Contadores quietos, y retoma al volver |
| Con la pestaña oculta no se dibuja nada | NO VERIFICABLE ACÁ | Pasa con el aviso de pestaña oculta simulado. No se probó con una pestaña oculta de verdad |
| Funciona abierto como archivo, sin servidor | VERIFICADO | Chromium en Linux |
| Fluidez en una placa de video y en un celular reales | NO VERIFICABLE ACÁ | No hay en el entorno. Lo más pesado debería ser el desenfoque del derrame |
| Firefox y Safari | NO VERIFICABLE ACÁ | Solo hay Chromium |
| Lector de pantalla | NO VERIFICABLE ACÁ | Los textos ocultos y los atributos están, pero nadie los escuchó |

## Revisión visual

A 1600×900 en reposo y en 300, 700, 1100 y 1400 ms, y a 390×844. Alcanzó con una vuelta.

| # | Pregunta | Respuesta |
|---|---|---|
| 1 | ¿El naranja es lo primero que salta a la vista en los gráficos? | Sí |
| 2 | ¿La grilla apagada se nota sin molestar? | Sí |
| 3 | ¿Las puntas se distinguen del cuerpo? | Sí |
| 4 | ¿La banda está inclinada, con puntos sueltos a los dos lados? | Sí en los seis instantes. La inclinación cambia durante el ciclo, y cerca de los 3 segundos queda casi vertical |
| 5 | ¿La luz del banner tiñe el encabezado y las tarjetas de abajo? | Sí |
| 6 | ¿Los números parecen un panel de luces, con celdas cuadradas? | Sí |
| 7 | ¿Los halos se ven como luz y no como discos? | Sí |
| 8 | ¿Hay algún texto pisado, cortado o pegado a un punto? | No. En celular, "31 dic" quedaba muy cerca de "Ahora" y se corrió |
| 9 | ¿Coincide cada instante con la tabla de tiempos? | Sí |

## Decisiones

- `porElTamiz` y `controles` reciben valores intermedios de 0 a 1. Sin eso, el encendido de 150 ms y el paso de naranja a blanco serían saltos.
- Si una columna de 7 días tiene dos motivos, el cartel muestra una línea naranja por cada uno. Pasa en la última: Giral y Bazar.
- El pedido no dice cuántas cuentas libera cada arreglo, solo el total. `DATOS` guarda 3 para los dos juntos.
- Las filas con problemas son botones. El clic deja su dato encendido y, en pantallas chicas, lo trae a la vista.
- El botón del banner va entre el texto y la trama en celular. Así la luz queda lejos de la bajada.
- El gris de algunos textos sube un poco: el detalle de la fila marcada, y la bajada con menos de 1440 px. Con `--suave` no llegaban a 4,5 a 1.
- En tarjetas de menos de 300 px el número usa un paso de 3 en lugar de 3,6, para que entre al lado del título.
- Entre 1200 y 1440 px la bandeja se angosta hasta 280 px.
- El orden del HTML es el de celular: encabezado, banner, bandeja y gráficos. En escritorio, el teclado recorre en ese mismo orden.

## Pendientes

- Verlo en Firefox, en Safari y en un celular real.
- Identificar la autoría del video, si aparece.
