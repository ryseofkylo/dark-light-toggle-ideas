"""Convierte dos fotos del Sol de NASA (SDO/AIA, 304 Å) en la textura de su superficie.

Uso: python scripts/build-sun.py [carpeta con las fotos]   (sin carpeta, las descarga a .cache/)
Requiere numpy y Pillow.
Son del tránsito de Venus de 2012: el punto negro de Venus se tapa con la otra foto, donde está en otro lugar.

sun-surface.webp  brillo en gris, sin color. El disco toca los cuatro bordes y el promedio es 0,5.
"""
import pathlib
import sys
import urllib.request

import numpy as np
from PIL import Image

BASE = 'https://images-assets.nasa.gov/image/{0}/{0}~orig.jpg'
MAIN, PATCH = 'GSFC_20171208_Archive_e001736', 'GSFC_20171208_Archive_e001740'
# Medidos sobre las fotos, en píxeles.
CENTER, RADIUS = (2049.5, 2050), 1595
VENUS, VENUS_RADIUS = (2552, 1112), 75
SIZE = 1024

folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.cache')
folder.mkdir(exist_ok=True)


def load(name: str) -> np.ndarray:
    path = folder / f'{name}.jpg'
    if not path.exists():
        urllib.request.urlretrieve(BASE.format(name), path)
    image = Image.open(path).convert('RGB')
    assert image.size == (4096, 4096), f'tamaño inesperado: {image.size}'
    # La foto pinta el brillo de negro a rojo, amarillo y blanco: el promedio de los canales lo recupera.
    return np.asarray(image, dtype=np.float64).mean(-1) / 255


y, x = np.mgrid[:4096, :4096]
blend = np.clip((VENUS_RADIUS - np.hypot(x - VENUS[0], y - VENUS[1])) / 20, 0, 1)
light = load(MAIN) * (1 - blend) + load(PATCH) * blend

inside = np.hypot(x - CENTER[0], y - CENTER[1]) < RADIUS * 0.97
# Raíz: levanta las sombras y evita que las regiones activas se quemen.
light = np.sqrt(light)
light = np.clip(0.5 + (light - light[inside].mean()) / light[inside].std() * 0.17, 0, 1)

box = (CENTER[0] - RADIUS, CENTER[1] - RADIUS, CENTER[0] + RADIUS, CENTER[1] + RADIUS)
surface = Image.fromarray(np.round(light * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.LANCZOS, box=box)
out = pathlib.Path('src/data/sun-surface.webp')
surface.save(out, quality=80, method=6)
print(out.name, out.stat().st_size)
