"""Prepara los datos del Sol a partir de una imagen de NASA SDO (AIA 304 Å, 2048 px).

Uso: python scripts/build-sun.py imagen.jpg
Requiere numpy y Pillow. La imagen usada es la del 31/12/2026 a las 20:29:06 UT:
https://sdo.gsfc.nasa.gov/assets/img/latest/latest_2048_0304.jpg (esa dirección cambia cada pocos minutos).

sun-304.webp     brillo en gris, 620×620. El disco mide 500 px: el borde de la imagen queda a 1,24 radios.
sun-flares.webp  dónde hay llamaradas fuera del disco, 310×310, mismo encuadre.
"""
import pathlib
import sys

import numpy as np
from PIL import Image, ImageFilter

EDGE = 1.24
SIZE = 1240

photo = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)
assert photo.shape == (2048, 2048, 3), 'se espera la imagen de 2048×2048'
light = (photo @ [0.45, 0.45, 0.1]) / 255
light[1930:, :1100] = 0  # el rótulo con la fecha


def blur(a, sigma):
    n = int(sigma * 3)
    k = np.exp(-0.5 * (np.arange(-n, n + 1) / sigma) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        a = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), axis, a)
    return a


# El borde del disco: en cada dirección, el lugar donde el brillo cae más rápido. Después, el círculo que mejor calza.
soft = np.asarray(Image.fromarray((light * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))).astype(float)
points = []
for angle in np.linspace(0, 2 * np.pi, 360, endpoint=False):
    r = np.arange(740, 900)
    line = soft[(1024 - r * np.sin(angle)).astype(int), (1024 + r * np.cos(angle)).astype(int)]
    edge = r[np.argmin(np.diff(line))]
    points.append((edge * np.cos(angle), edge * np.sin(angle)))
x, y = np.array(points).T
for _ in range(6):
    a, b, c = np.linalg.lstsq(np.c_[2 * x, 2 * y, np.ones(len(x))], x * x + y * y, rcond=None)[0]
    radius = np.sqrt(c + a * a + b * b)
    error = np.abs(np.hypot(x - a, y - b) - radius)
    good = error < max(6, np.percentile(error, 85))
    x, y = x[good], y[good]
cx, cy, half = 1024 + a, 1024 - b, radius * EDGE
print(f'centro {cx:.1f}, {cy:.1f}; radio {radius:.1f}')

crop = Image.fromarray((np.clip(light, 0, 1) * 255).astype('uint8')).transform(
    (SIZE, SIZE), Image.EXTENT, (cx - half, cy - half, cx + half, cy + half), Image.BICUBIC)
sun = np.asarray(crop).astype(float) / 255

# Las llamaradas son lo que sobresale del resplandor parejo que rodea al disco.
py, px = np.mgrid[0:SIZE, 0:SIZE]
r = np.hypot(px - SIZE / 2 + 0.5, py - SIZE / 2 + 0.5) / 500
smooth = blur(sun, 2)
ring = (r * 400).astype(int)
glow = np.zeros(ring.max() + 1)
for k in range(396, 520):
    glow[k] = np.percentile(smooth[ring == k], 50)
flares = np.clip(smooth - glow[ring] * 1.35 - 0.022, 0, None)
flares[(r < 0.998) | (r > 1.2)] = 0
# Se compensa la zona más intensa: si no, se llevaría casi todas las partículas.
flares = np.clip(flares / (blur(flares, 26) * 1.15 + 0.028), 0, 1.6) / 1.6
flares = flares ** 1.25 * np.clip((1.19 - r) / 0.07, 0, 1)

out = pathlib.Path(__file__).resolve().parent.parent / 'src/data'
crop.resize((620, 620), Image.BOX).save(out / 'sun-304.webp', quality=92, method=6)
Image.fromarray(np.round(np.clip(flares, 0, 1) * 255).astype('uint8')).resize((310, 310), Image.BOX).save(
    out / 'sun-flares.webp', quality=92, method=6)
for f in sorted(out.glob('sun-*')):
    print(f.name, f.stat().st_size)
