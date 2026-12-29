"""Reduce los mapas de la Luna de NASA (CGI Moon Kit) a imágenes para la web.

Uso: python scripts/build-moon.py [carpeta con los TIFF]   (sin carpeta, los descarga a .cache/)
Requiere numpy y Pillow 11.3 o posterior.
El relieve va en AVIF 4:4:4: WebP guarda el color a media resolución y borraba parte de las pendientes.

moon-color-*.webp   color, sRGB, proyección equirectangular con la longitud 0 en el centro
moon-relief-*.avif  R: pendiente hacia el este, G: pendiente hacia el norte, B: altura
    pendiente s = 0,25 · v / (1 − |v|), con v = 2·canal − 1
    altura en km = −9,2 + 20 · canal
"""
import pathlib
import sys
import urllib.request

import numpy as np
from PIL import Image

BASE = 'https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/'
COLOR, HEIGHT = 'lroc_color_16bit_srgb_4k.tif', 'ldem_16.tif'
RADIUS_KM = 1737.4
SIZES = {'4k': 4096, '2k': 2048}

folder = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.cache')
folder.mkdir(exist_ok=True)
for name in (COLOR, HEIGHT):
    if not (folder / name).exists():
        urllib.request.urlretrieve(BASE + name, folder / name)

out = pathlib.Path('src/data')
color = Image.open(folder / COLOR).convert('RGB')
height = Image.open(folder / HEIGHT)
assert -9.3 < np.min(height) and np.max(height) < 10.8, 'alturas fuera de lo esperado'

for label, width in SIZES.items():
    size = (width, width // 2)
    color.resize(size, Image.LANCZOS).save(out / f'moon-color-{label}.webp', quality=84, method=6)

    h = np.asarray(height.resize(size, Image.LANCZOS), dtype=np.float64)
    latitude = (0.5 - (np.arange(size[1]) + 0.5) / size[1]) * np.pi
    step = 2 * np.pi / width * RADIUS_KM
    east = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * step * np.maximum(np.cos(latitude), 0.05))[:, None]
    padded = np.vstack([h[:1], h, h[-1:]])
    north = (padded[:-2] - padded[2:]) / (2 * step)
    encode = lambda s: 0.5 + 0.5 * s / (np.abs(s) + 0.25)
    relief = np.stack([encode(east), encode(north), (h + 9.2) / 20], -1)
    Image.fromarray(np.round(np.clip(relief, 0, 1) * 255).astype(np.uint8)).save(
        out / f'moon-relief-{label}.avif', quality=62, subsampling='4:4:4', speed=4)

for f in sorted(out.glob('moon-*')):
    print(f.name, f.stat().st_size)
