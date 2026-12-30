# Flux

El consumo eléctrico de una casa a lo largo de un día, hecho con 3.600 fibras de luz dentro de una esfera de vidrio.
Las fibras responden al mouse y al dedo. Los datos son de ejemplo, no son mediciones.

## Qué se puede hacer

- **Mover las fibras.** Se abren al paso del mouse o del dedo y vuelven a su lugar.
- **Elegir un consumo.** Queda resaltado y el centro muestra sus kWh. Otro toque lo suelta.
- **Cambiar la hora.** Se arrastra la luz del anillo, se toca otro punto o se usan los botones. La luz de la esfera llega desde esa hora.
- **Reproducir el día.** Arranca solo y pasa las 24 horas en 20 segundos. Se detiene al elegir una hora o un consumo; mover las fibras no lo frena.

- **Apagar y prender consumos.** Las fibras se retraen y la página dice cuántos kWh se ahorran en el día.
- **Mover la carga del auto.** Se elige a qué hora empieza. La energía del día no cambia, pero sí el pico.

## El desafío

La casa arranca con un pico de 4,7 kW a las 20, cuando coinciden el auto, la cocina y la calefacción.
Hay que bajarlo a 3 kW sin apagar nada. La línea punteada del anillo marca esa meta.
Se logra si el auto empieza a cargar entre las 22 y las 2, o a las 13.

## Cómo se lee

- **Ancho de cada porción:** qué parte del consumo de ese momento le toca.
- **Largo de las fibras:** cuánto usa la casa entera en ese momento. De madrugada son cortas y a la noche, largas.
- **Rayas del anillo:** el consumo de cada cuarto de hora. Las claras ya pasaron. En ámbar, el consumo elegido.
- **Centro:** kW, lo que se usa ahora, y kWh, lo que se juntó desde la medianoche.

Con teclado: Tab para llegar a los consumos, flechas para recorrerlos, Enter para elegir y Escape para soltar. En la perilla de la hora, las flechas mueven 15 minutos, Re Pág y Av Pág una hora, e Inicio y Fin van a los extremos.

Si el sistema pide menos movimiento, la página se anima igual y aparece el botón "Reducir movimiento". La elección se recuerda.

## Correrlo

```powershell
npm install
npm run dev
```

`npm run build` deja la versión publicable en `dist/`.

## Cómo funciona

WebGL dibuja tres pasadas: fondo y esfera, fibras, y puntas con chispas. La forma de cada fibra se calcula en la placa de video.
Cada porción tiene una reserva de fibras y muestra las que le tocan por su tamaño. Así la densidad es siempre pareja.
Los textos son HTML encima del lienzo. Si el equipo no llega a un ritmo fluido, la página baja sola la resolución y la cantidad de fibras.

- `src/datos.js`: kW de cada consumo por hora, nombres y colores.
- `src/anillo.js`: el anillo de 24 horas y la luz de cada momento.
- `src/geometria.js`: ángulos, porciones y separación de los textos.
- `src/fibras.js`: shaders y dibujo.
- `src/main.js`: estado, interacción, desafío y tamaño de pantalla.

Con `?rec` el reloj no corre: `window.__render(t)` dibuja el segundo `t`: 2 de apertura y después el día, desde las 7. El mismo `t` da siempre el mismo dibujo. `?rec&q=2` dibuja al doble de resolución.

## Licencias

La tipografía es Geist, con licencia SIL OFL 1.1: `public/assets/OFL-Geist.txt`.
