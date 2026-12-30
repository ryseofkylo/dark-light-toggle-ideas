# UI Lab

Experimentos de interfaz, uno por carpeta. Galería: https://ryseofkylo.github.io/ui-lab/

## Experimentos

### [Eclipse](dark-light-toggle-eclipse/)

[![La luna tapa el sol y saltan chispas en espiral](dark-light-toggle-eclipse/captura.jpg)](https://ryseofkylo.github.io/ui-lab/dark-light-toggle-eclipse/)

Un interruptor claro/oscuro a pantalla completa. [Probarlo](https://ryseofkylo.github.io/ui-lab/dark-light-toggle-eclipse/) · [Código](dark-light-toggle-eclipse/)

### [Flux](flux-energy-fibre-donut/)

[![Fibras luminosas dentro de una esfera de vidrio, con un anillo de 24 horas alrededor](flux-energy-fibre-donut/captura.jpg)](https://ryseofkylo.github.io/ui-lab/flux-energy-fibre-donut/)

Un día de consumo eléctrico en 3.600 fibras de luz que responden a la mano, con un desafío: bajar el pico sin apagar nada. [Probarlo](https://ryseofkylo.github.io/ui-lab/flux-energy-fibre-donut/) · [Código](flux-energy-fibre-donut/)

## Agregar un experimento

1. Crear una carpeta en la raíz, en minúsculas y con guiones. El nombre queda en la dirección de la página.
2. Poner adentro `index.html` y `captura.jpg` (1200×675).
3. Sumar una tarjeta en `index.html` de la raíz y una entrada en este README.

Hay dos tipos de carpeta, y la publicación los distingue sola:

- **Sin `package.json`**: HTML, CSS y JavaScript planos. Se publica tal cual.
- **Con `package.json`**: se corre `npm ci` y `npm run build`, y se publica `dist/`. Las rutas del build tienen que ser
  relativas (en Vite, `base: './'`). Necesita su `package-lock.json`.

Cada carpeta es independiente: tiene sus dependencias, sus pruebas y su README.
