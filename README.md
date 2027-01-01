# UI Lab

Experimentos de interfaz, uno por carpeta. Galería: https://ryseofkylo.github.io/ui-lab/

## Experimentos

### [Eclipse](dark-light-toggle-eclipse/)

[![La luna tapa el sol y saltan chispas en espiral](dark-light-toggle-eclipse/captura.jpg)](https://ryseofkylo.github.io/ui-lab/dark-light-toggle-eclipse/)

Un interruptor claro/oscuro a pantalla completa. [Probarlo](https://ryseofkylo.github.io/ui-lab/dark-light-toggle-eclipse/) · [Código](dark-light-toggle-eclipse/)

### [Flux](flux-energy-fibre-donut/)

[![Fibras luminosas salen de un núcleo oscuro dentro de una esfera de vidrio](flux-energy-fibre-donut/captura.jpg)](https://ryseofkylo.github.io/ui-lab/flux-energy-fibre-donut/)

Un gráfico de dona del consumo eléctrico, hecho con 3.600 fibras de luz. [Probarlo](https://ryseofkylo.github.io/ui-lab/flux-energy-fibre-donut/) · [Código](flux-energy-fibre-donut/)

### [Agujero negro](dark-light-toggle-black-hole/)

[![Un agujero negro se abre en un papel que se quema sobre el cielo de noche](dark-light-toggle-black-hole/captura.jpg)](https://ryseofkylo.github.io/ui-lab/dark-light-toggle-black-hole/)

Un interruptor claro/oscuro entre un sol y un agujero negro. [Probarlo](https://ryseofkylo.github.io/ui-lab/dark-light-toggle-black-hole/) · [Código](dark-light-toggle-black-hole/)

### [Enjambre](dark-light-toggle-swarm/)

[![Una gota de agua se estira al viajar, con una luna adentro que se deshace en granos](dark-light-toggle-swarm/captura.jpg)](https://ryseofkylo.github.io/ui-lab/dark-light-toggle-swarm/)

Un interruptor claro/oscuro con forma de gota de agua, y partículas que forman la luna y el sol. [Probarlo](https://ryseofkylo.github.io/ui-lab/dark-light-toggle-swarm/) · [Código](dark-light-toggle-swarm/)

### [Tamiz](tamiz-dot-matrix-dashboard/)

[![Un tablero oscuro con columnas, un medidor y un reloj hechos de puntos blancos, con algunos en naranja](tamiz-dot-matrix-dashboard/captura.jpg)](https://ryseofkylo.github.io/ui-lab/tamiz-dot-matrix-dashboard/)

Un tablero de control de datos dibujado con puntos de luz. [Probarlo](https://ryseofkylo.github.io/ui-lab/tamiz-dot-matrix-dashboard/) · [Código](tamiz-dot-matrix-dashboard/)

## Agregar un experimento

1. Crear una carpeta en la raíz, en minúsculas y con guiones. El nombre queda en la dirección de la página.
2. Poner adentro `index.html` y `captura.jpg` (1200×675).
3. Sumar una tarjeta en `index.html` de la raíz y una entrada en este README.

Hay dos tipos de carpeta, y la publicación los distingue sola:

- **Sin `package.json`**: HTML, CSS y JavaScript planos. Se publica tal cual.
- **Con `package.json`**: se corre `npm ci` y `npm run build`, y se publica `dist/`. Las rutas del build tienen que ser
  relativas (en Vite, `base: './'`). Necesita su `package-lock.json`.

Cada carpeta es independiente: tiene sus dependencias, sus pruebas y su README.
