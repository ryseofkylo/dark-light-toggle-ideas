# Créditos

Páginas consultadas el 2026-12-31. Las fuentes de la Luna son las mismas que usa Eclipse, consultadas el 2026-12-29.

| Qué | Autoría | Licencia | Uso en este proyecto |
|---|---|---|---|
| [Glass Light Toggle](https://experiments.thisiswhitespace.com/glass-light-toggle) | Zsolt Kacso | Referencia visual. No se incluye ni se copió código ni archivos suyos | Concepto: perilla de vidrio, tira de luz y partículas que siguen a la perilla |
| [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/): color y relieve de la Luna | NASA's Scientific Visualization Studio. Visualización: Ernie Wright (USRA). Ciencia: Noah Petro (NASA/GSFC). Color: LRO/LROC WAC, Arizona State University. Relieve: LRO/LOLA | Material de NASA, en general sin derechos de autor en EE. UU. ([normas de uso](https://www.nasa.gov/nasa-brand-center/images-and-media/)). NASA no avala este proyecto | `src/data/moon-*` |
| Sol en ultravioleta, SDO/AIA 304 Å, 2026-12-31 20:29:06 UT | Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams | Sin derechos de autor salvo indicación ([normas de uso](https://sdo.gsfc.nasa.gov/data/rules.php)) | `src/data/sun-*` |
| [Three.js](https://threejs.org) | Autores de Three.js | MIT | Dibujo |

## Cambios sobre los datos de NASA

- **Luna:** mapas reducidos a 2048 píxeles de ancho, con las alturas convertidas en pendientes. Son los de Eclipse.
  En pantalla se baja la saturación, se exagera el relieve y se refuerza el contraste, más alrededor de Tycho.
- **Sol:** se pasó a gris, se recortó alrededor del disco y se borró el rótulo. Los colores los pone este proyecto.
  Un segundo mapa marca las llamaradas que asoman del borde. El proceso está en `scripts/build-sun.py`.
- Ninguna imagen se muestra: solo se leen para dar color y lugar a cada partícula.
