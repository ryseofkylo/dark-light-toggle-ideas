# Tamiz

Un tablero oscuro de control de datos. Todo lo que mide está dibujado con puntos de luz: columnas, medidor, reloj y
números. Lo que pasa es blanco. Lo que se frena es naranja.

Un tamiz es una grilla de agujeros que deja pasar lo bueno y retiene lo malo. Eso hace el tablero con los registros.
Las empresas y los datos son inventados. El momento que muestra es el 1 de enero de 2027 a las 12:00.

Créditos en [CREDITS.md](CREDITS.md). Estado, decisiones y pendientes en [docs/PROGRESS.md](docs/PROGRESS.md).

## Probarlo

No hay nada que instalar. Desde esta carpeta:

```powershell
start index.html
```

## Uso

- Al pasar por una columna de "Por el tamiz" aparece su detalle. El clic o el toque lo deja fijo. Tocar afuera lo cierra.
- Con teclado: Tab hasta el gráfico, flechas para moverse, Inicio y Fin para los extremos, Enter para fijar y Escape para salir.
- **Hoy / 7 días** cambia el período de "Por el tamiz".
- **Aplicar arreglos** resuelve los problemas de Faro y Bazar, y todo el tablero se recalcula. **Deshacer** lo vuelve atrás.
- Al pasar por un problema de la bandeja se enciende su dato en los gráficos. El clic o el toque lo deja encendido.
- La animación se ve siempre, también si el sistema pide menos movimiento (en Windows, "Efectos de animación" apagado).
  En ese caso aparece un botón, "Reducir movimiento", que deja el banner quieto y cambia la entrada por un fundido.
  La elección se recuerda.

## Modo de prueba

| Dirección | Qué muestra |
|---|---|
| `index.html?test=1&t=900` | La entrada y el banner congelados en el milisegundo 900 |
| `index.html?test=1&reposo=1` | El final de la entrada, con el banner congelado en el milisegundo 1200 |

En ese modo existe `window.__tamiz.estado()`. Devuelve las cifras calculadas y cuántas veces se dibujó cada lienzo.
El agregado (`?test=1…`) se escribe en la barra del navegador, con la página ya abierta.

## Cómo está armado

Tres archivos, sin dependencias ni compilación. Los puntos van en Canvas 2D, los textos en HTML y los íconos en SVG.

- `index.html`: la estructura, los íconos y los textos. Cada lienzo tiene al lado un texto oculto que dice lo mismo en palabras.
- `style.css`: colores, grilla, franja de luz de la bandeja y adaptación a pantallas.
- `script.js`, en cinco partes:
  1. **Datos**: un solo objeto, `DATOS`. Lo que se puede calcular no está ahí.
  2. **Cuentas y textos**: `calcular()` saca todas las cifras, con los arreglos aplicados o sin aplicar.
  3. **Dibujo**: una función por pieza. Recibe los milisegundos de la entrada, así el mismo instante da siempre la misma imagen.
  4. **Lienzos y animación**: redibuja solo las tarjetas que cambian. En reposo solo se mueve el banner, a 30 cuadros por segundo.
  5. **Interacción**: ratón, dedo, teclado, período, arreglos, bandeja y movimiento reducido.
