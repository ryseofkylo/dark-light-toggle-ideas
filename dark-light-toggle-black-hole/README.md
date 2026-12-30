# Agujero negro

Un interruptor claro/oscuro a pantalla completa. De día la perilla es un sol. Al apretar, el papel se quema, el sol se
apaga y queda un agujero negro. Al volver, el agujero se traga el polvo, explota y nace otra vez el sol.

Basado en una idea de [GeekyVaishnavi](https://x.com/GeekyVaishnavi). Créditos en [CREDITS.md](CREDITS.md).
Estado, decisiones y pendientes en [docs/PROGRESS.md](docs/PROGRESS.md).

## Probarlo

No hay nada que instalar. Desde esta carpeta:

```powershell
start index.html
```

## Uso

- Clic, dedo, Espacio o Enter sobre el interruptor.
- Arrastrar: la animación sigue al dedo, para adelante y para atrás. Al soltar pasada la mitad, el cambio se completa.
  Antes de la mitad, vuelve atrás. Un tirón rápido decide según su dirección. La explosión sale sola al soltar.
- La perilla se puede agarrar en plena animación. Solo espera durante la explosión, menos de medio segundo.
- De noche el agujero se traga todas las partículas, con la salida del sol al revés. A los 1,2 segundos no queda ninguna.
- Con `?fps=1` aparece un medidor: cuadros por segundo, el cuadro más lento y la resolución del dibujo.
- Se puede apretar en plena animación. El cambio contrario empieza cuando termina lo principal del que está en curso, y
  siempre se llega al último estado pedido.
- La tecla **M** enciende o apaga el sonido. Arranca apagado. En un celular, abrí la página con `?sound=1`.
- La animación se ve siempre, también si el sistema pide menos movimiento (en Windows, "Efectos de animación" apagado).
  En ese caso aparece un botón, "Reducir movimiento", que cambia la animación por un fundido. La elección se recuerda.
  Con el fundido, arrastrar solo decide el estado al soltar.
- La calidad baja sola si la página no llega a un ritmo fluido.
- Sin WebGL 2 queda un interruptor simple, hecho con CSS, que funciona igual.

## Modo de prueba

Con `?test=1` se congela un instante. Ejemplo: `index.html?test=1&ida=0.60`

| Parámetro | Valores |
|---|---|
| `ida` | segundos de la referencia desde el clic, del día a la noche. La página va 1,5 veces más rápido. De 0 a 2 |
| `vuelta` | igual, de la noche al día. De 0 a 2.35 |
| `reposo` | `dia` o `noche` |

En ese modo existe `window.__agujero`: `congelar(modo, t)`, `arrastrar(modo, avance)` con avance de 0 a 1, `estado()`, `grabar(modo, segundos)` devuelve el sonido como
muestras, y `perder()` simula que se corta la placa de video.

## Cómo está armado

Tres archivos, sin dependencias ni compilación. Todo se dibuja y suena desde cero: no hay imágenes ni audios.

- `index.html`: el botón (`role="switch"`) y el lienzo.
- `style.css`: la página y el interruptor simple de respaldo.
- `script.js`, en siete partes:
  1. **Línea de tiempo**: tablas con cada valor (tamaño, posición, luz) según los segundos desde el clic.
  2. **Estado**: día, ida, noche o vuelta, y qué pasa si se aprieta en el medio.
  3. **Partículas**: granitos del papel, polvo de la noche y chispas. Avanzan a pasos fijos, así dos corridas dan lo mismo.
  4. **Arrastre**: filma o anota el recorrido de las partículas, para poder ir y volver con el dedo.
  5. **Dibujo**: WebGL 2 directo. El disco del agujero sale de seguir rayos de luz que la gravedad dobla.
  6. **Sonido**: sintetizado con Web Audio.
  7. **Interacción**: ratón, dedo, teclado, tamaño de ventana y pérdida de la placa de video.
