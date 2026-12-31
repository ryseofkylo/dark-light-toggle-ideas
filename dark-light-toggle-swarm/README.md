# Enjambre

Un interruptor claro/oscuro. La perilla es una gota de agua con 40.000 partículas adentro: de noche forman la Luna y de día el Sol.
Al moverla, las mismas partículas se sueltan, viajan y se funden en la otra forma. Si la dejás a mitad de camino, quedan suspendidas.

La gota también se comporta como tal. Si llegás al final y seguís empujando, se aplasta contra la pared y crece a lo alto.
Al soltarla rebota y ondula hasta quedar quieta.

Inspirado en [Glass Light Toggle](https://experiments.thisiswhitespace.com/glass-light-toggle), de Zsolt Kacso.
Fuentes y licencias en [CREDITS.md](CREDITS.md). Estado, decisiones y pendientes en [docs/PROGRESS.md](docs/PROGRESS.md).

Usa Vite y TypeScript porque dibuja con Three.js, que hay que empaquetar.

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

- Clic, arrastre, dedo, Espacio o Enter. Las flechas eligen el lado: izquierda noche, derecha día.
- Al soltar decide la posición y el envión: un tirón corto alcanza. Soltarla apretada contra la pared nunca cambia de lado.
- `?stats=1` muestra cuadros por segundo, tiempo por cuadro, motor, calidad y cantidad de partículas.
- La calidad baja sola si la página no llega a 50 cuadros por segundo. El cambio espera a que nada se mueva.
- Si el sistema pide menos movimiento (en Windows, "Efectos de animación" apagado), la animación se ve igual y
  aparece un botón, "Reducir movimiento", que la cambia por un fundido. La elección se recuerda.

## Modo de prueba

Con `?test=1` se pueden fijar valores. Ejemplo: `/?test=1&progress=0.5&seconds=0`

| Parámetro | Valores |
|---|---|
| `progress` | de 0 (noche) a 1 (día). Fija la gota y el enjambre. Desde −0,17 y hasta 1,17 la muestra apretada contra la pared |
| `seconds` | reloj de la superficie del sol |
| `quality` | `low`, `medium`, `high`. Desactiva el ajuste automático |
| `backend` | `webgl` fuerza WebGL 2 |
| `zoom`, `x`, `y` | acercamiento de 1 a 8, y punto al que mira en píxeles desde el centro |

## Cómo está armado

- `src/core/`: la lógica. No conoce el navegador ni Three.js, y se prueba con números.
  Todo sale de `progress` (la gota), `swarm` (las partículas, que la persiguen) y tres deformaciones, que son resortes.
- `src/core/drop.ts`: el contorno de la gota. Garantiza que ocupe siempre la misma superficie y que no atraviese la pared.
- `src/render/`: el dibujo, en dos pasadas. Primero la página, el hueco, la luz y las partículas, en una imagen que no se
  muestra. Después la gota, que mira esa imagen, la dobla y le suma el reflejo de la tira.
- `src/core/trajectory.ts`: el camino de cada partícula. Es la misma función en las pruebas y en la placa de video.
- `src/main.ts`: une el botón, el reloj y el dibujo. El botón funciona aunque el dibujo falle.

## Verificar

```powershell
npx playwright install chromium
```

```powershell
npm run verify
```

- `node scripts/break-verify.mjs [filtro]` mete errores a propósito y confirma que las pruebas los detectan.
- `python scripts/build-sun.py imagen.jpg` regenera los datos del Sol.
