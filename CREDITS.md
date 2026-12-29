# Créditos

Licencias consultadas el 2026-12-29 en las páginas enlazadas.

| Qué | Autoría | Licencia | Uso en este proyecto |
|---|---|---|---|
| Idea original del interruptor eclipse | [Sergi Zal](https://x.com/sergizal/status/2137166712927592644) | Referencia visual. No se incluye ningún archivo suyo | Concepto y tiempos |
| [HYG Database 4.2](https://www.astronexus.com/projects/hyg) | The Astronomy Nexus (astronexus.com), a partir de Hipparcos, Yale Bright Star Catalog y Gliese | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es) | `src/data/stars.bin` y `tests/fixtures/star-names.json` |
| [Almanaque de navegación, API celnav](https://aa.usno.navy.mil/data/api) | U.S. Naval Observatory | Dato publicado por un organismo del gobierno de EE. UU. | `tests/fixtures/usno.json`, solo para pruebas |
| [Three.js](https://threejs.org) | Autores de Three.js | MIT | Dibujo |
| [astronomy-engine](https://github.com/cosinekitty/astronomy) | Don Cross | MIT | Solo para pruebas |

## Cambios sobre HYG

`stars.bin` y `star-names.json` son obras derivadas y se distribuyen con la misma licencia, CC BY-SA 4.0.
Cambios: se quitó el Sol, se dejaron las estrellas hasta magnitud 7,5, y se conservaron solo posición, magnitud y color,
redondeados a 6 bytes por estrella. El proceso completo está en `scripts/build-stars.mjs`.
