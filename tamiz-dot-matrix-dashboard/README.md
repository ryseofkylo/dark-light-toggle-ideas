# Tamiz

Un tablero oscuro de control de datos. Todo lo que mide está dibujado con puntos de luz: columnas, medidor, reloj y
números. Lo que pasa es blanco. Lo que se frena es naranja.

Un tamiz es una grilla de agujeros que deja pasar lo bueno y retiene lo malo. Eso hace el tablero con los registros.
Las empresas y los datos son inventados.

Créditos en [CREDITS.md](CREDITS.md). Estado, decisiones y pendientes en [docs/PROGRESS.md](docs/PROGRESS.md).

## Probarlo

No hay nada que instalar. Desde esta carpeta:

```powershell
start index.html
```

## Uso

- Al pasar por una columna de "Por el tamiz" aparece su detalle. El clic o el toque lo deja fijo. Otro toque afuera lo cierra.
- Con teclado: Tab hasta el gráfico, flechas para moverse, Inicio y Fin para los extremos, Escape para salir.
- **Hoy / 7 días** cambia el período de "Por el tamiz". Los puntos viajan de una forma a la otra.
- **Aplicar arreglos** resuelve los problemas de Faro y Bazar. Todo el tablero se recalcula. **Deshacer** lo vuelve atrás.
- Al pasar por un problema de la bandeja se enciende su dato en los gráficos. El clic o el toque lo deja encendido.
- La animación se ve siempre, también si el sistema pide menos movimiento (en Windows, "Efectos de animación" apagado).
  En ese caso aparece un botón, "Reducir movimiento", que deja el banner quieto y cambia la entrada por un fundido.
  La elección se recuerda.

## Modo de prueba

Con `?test=1` existe `window.__tamiz.estado()`. Devuelve las cifras calculadas y cuántas veces se dibujó cada lienzo.

| Parámetro | Qué hace |
|---|---|
| `t` | Congela la entrada y el banner en ese milisegundo, de 0 a 2000. Ejemplo: `index.html?test=1&t=900` |
| `reposo` | Muestra el final de la entrada, con el banner quieto: `index.html?test=1&reposo=1` |

## Cómo está armado

Tres archivos, sin dependencias ni compilación. Los puntos van en Canvas 2D, los textos en HTML y los íconos en SVG.

- `index.html`: la estructura y los textos fijos. Cada gráfico tiene al lado un texto oculto que dice lo mismo en palabras.
- `style.css`: colores, grilla y adaptación a pantallas.
- `script.js`, en seis partes:
  1. **Datos**: un solo objeto, `DATOS`. Lo que se puede calcular no está ahí.
  2. **Cuentas y textos**: `calcular()` saca todas las cifras, con los arreglos aplicados o sin aplicar.
  3. **Lienzos y medidas**: dónde cae cada punto según el ancho de la tarjeta.
  4. **Dibujo**: una función por tarjeta. Recibe el milisegundo de la entrada, así el mismo instante da siempre la misma imagen.
  5. **Reloj de animación**: dibuja solo las tarjetas que cambiaron. En reposo solo se mueve el banner.
  6. **Interacción**: ratón, dedo, teclado, período, arreglos y bandeja.
