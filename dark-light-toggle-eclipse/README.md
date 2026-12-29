# Eclipse

Un interruptor claro/oscuro a pantalla completa. La luna rueda hasta tapar el sol, saltan chispas en espiral, y unas miles
quedan como las estrellas reales del cielo de Mendoza de esa noche. Al volver, se desprenden y caen al sol.

Basado en una [idea de Sergi Zal](https://x.com/sergizal/status/2137166712927592644). Fuentes y licencias en [CREDITS.md](CREDITS.md).
Estado, decisiones y pendientes en [docs/PROGRESS.md](docs/PROGRESS.md).

## Probarlo

Hace falta Node 22.13 o posterior de la rama 22, o Node 24 en adelante. Los comandos se corren dentro de esta carpeta.

```powershell
npm ci
```

```powershell
npm run dev
```

Para medir velocidad conviene la versión final:

```powershell
npm run build
```

```powershell
npm run preview
```

Para abrirlo desde un celular en la misma red, usá `npm run preview -- --host`. Por `http` y fuera de `localhost`,
el navegador no ofrece WebGPU y se usa WebGL 2.

## Uso

- Clic, arrastre, dedo, Espacio o Enter.
- La tecla **M** enciende o apaga el sonido. Arranca apagado. En un celular, abrí la página con `?sound=1`.
- `?stats=1` muestra cuadros por segundo, tiempo por cuadro, motor y calidad.
- La calidad baja sola si la página no llega a 50 cuadros por segundo. El cambio espera a que nada se mueva.
- La animación se ve siempre, también si el sistema pide menos movimiento (en Windows, "Efectos de animación" apagado).
  En ese caso aparece un botón, "Reducir movimiento", que cambia la animación por un fundido. La elección se recuerda.

## Modo de prueba

Con `?test=1` se pueden fijar valores. Ejemplo: `/?test=1&date=2026-07-09&time=23:30&progress=1&burst=0.4`

| Parámetro | Valores |
|---|---|
| `date`, `time` | `AAAA-MM-DD` y `HH:MM`, hora de Mendoza. Si a esa hora es de día, se usan las 22:00 |
| `progress`, `burst` | de 0 a 1 |
| `quality` | `low`, `medium`, `high`. Desactiva el ajuste automático |
| `seconds` | reloj de la superficie del sol |
| `backend` | `webgl` fuerza WebGL 2 |
| `hdr` | `1` o `0`, sin consultar a la pantalla |

## Cómo está armado

- `src/core/`: la lógica. No conoce el navegador ni Three.js, y se prueba con números.
  Toda la escena sale de `progress` (cuánto avanzó la luna) y `burst` (cuánto avanzó la explosión).
- `src/render/`: el dibujo. La trayectoria de cada chispa es la misma función que usan las pruebas.
- `src/main.ts`: une el botón, el reloj y el dibujo. El botón funciona aunque el dibujo falle.

## Verificar

```powershell
npx playwright install chromium
```

```powershell
npm run verify
```

- `node scripts/break-verify.mjs [filtro]` mete errores a propósito y confirma que las pruebas los detectan.
- `node scripts/build-stars.mjs` y `python scripts/build-moon.py` regeneran los datos.
