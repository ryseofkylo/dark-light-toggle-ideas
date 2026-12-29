# Créditos

Licencias consultadas el 2026-12-29 en las páginas enlazadas.

| Qué | Autoría | Licencia | Uso en este proyecto |
|---|---|---|---|
| Idea original del interruptor eclipse | [Sergi Zal](https://x.com/sergizal/status/2137166712927592644) | Referencia visual. No se incluye ningún archivo suyo | Concepto, proporciones y tiempos |
| [HYG Database 4.2](https://www.astronexus.com/projects/hyg) | The Astronomy Nexus (astronexus.com), a partir de Hipparcos, Yale Bright Star Catalog y Gliese | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es) | `src/data/stars.bin` y `tests/fixtures/star-names.json` |
| [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/): color y relieve de la Luna | NASA's Scientific Visualization Studio. Visualización: Ernie Wright (USRA). Ciencia: Noah Petro (NASA/GSFC). Color: LRO/LROC WAC, Arizona State University. Relieve: LRO/LOLA | Material de NASA, en general sin derechos de autor en EE. UU. ([normas de uso](https://www.nasa.gov/nasa-brand-center/images-and-media/)). NASA no avala este proyecto | `src/data/moon-*` |
| Superficie del Sol: tránsito de Venus de 2012 en 304 Å, fotos [e001736](https://images.nasa.gov/details/GSFC_20171208_Archive_e001736) y [e001740](https://images.nasa.gov/details/GSFC_20171208_Archive_e001740) | NASA/SDO, AIA | Material de NASA, en general sin derechos de autor en EE. UU. ([normas de uso](https://www.nasa.gov/nasa-brand-center/images-and-media/)). NASA no avala este proyecto | `src/data/sun-surface.webp` |
| [Almanaque de navegación, API celnav](https://aa.usno.navy.mil/data/api) | U.S. Naval Observatory | Dato publicado por un organismo del gobierno de EE. UU. | `tests/fixtures/usno.json`, solo para pruebas |
| [Three.js](https://threejs.org) | Autores de Three.js | MIT | Dibujo |
| [astronomy-engine](https://github.com/cosinekitty/astronomy) | Don Cross | MIT | Solo para pruebas |

## Cambios sobre los mapas de NASA

Se redujeron a 4096 y 2048 píxeles de ancho. Las alturas se convirtieron en pendientes. El proceso está en `scripts/build-moon.py`.
En pantalla se baja la saturación del color y se exagera el relieve 3,4 veces.

## Cambios sobre las fotos del Sol

Se recortó el disco, se redujo a 1024 píxeles, se pasó a gris y se niveló el brillo. Venus se tapó con la otra foto.
El proceso está en `scripts/build-sun.py`. En pantalla se le vuelve a dar color y se deforma despacio para que parezca viva.

## Cambios sobre HYG

`stars.bin` y `star-names.json` son obras derivadas y se distribuyen con la misma licencia, CC BY-SA 4.0.
Cambios: se quitó el Sol, se dejaron las estrellas hasta magnitud 7,5, y se conservaron solo posición, magnitud y color,
redondeados a 6 bytes por estrella. El proceso completo está en `scripts/build-stars.mjs`.
