# Genera los iconos de la app: faro con la tira "dragon" en rojo sobre negro.
# Uso: python3 tools/gen-icons.py
from PIL import Image, ImageDraw, ImageFilter
import os
S = 1024
base = Image.new('RGB', (S, S), (0, 0, 0))
# halo
halo = Image.new('RGB', (S, S), (0, 0, 0))
d = ImageDraw.Draw(halo)
d.ellipse((150, 330, 874, 700), fill=(140, 10, 10))
base = Image.blend(base, halo.filter(ImageFilter.GaussianBlur(120)), 1)
# carcasa del faro
d = ImageDraw.Draw(base)
casco = [(150, 640), (300, 380), (370, 330), (880, 340), (900, 380), (820, 600), (760, 650), (200, 680)]
d.polygon(casco, fill=(14, 15, 18), outline=(60, 64, 72), width=6)
for cx, cy, r in [(600, 500, 62), (735, 495, 48)]:
    d.ellipse((cx-r, cy-r, cx+r, cy+r), fill=(5, 5, 7), outline=(70, 74, 82), width=5)
    d.ellipse((cx-r*.55, cy-r*.6, cx+r*.45, cy+r*.4), fill=(150, 160, 180))
# tira dragon con brillo
tira = [(200, 620), (320, 410), (380, 375), (860, 380)]
glow = Image.new('RGB', (S, S), (0, 0, 0))
g = ImageDraw.Draw(glow)
g.line(tira, fill=(255, 30, 30), width=60, joint='curve')
base = Image.composite(base, base, Image.new('L', (S, S), 255))
from PIL import ImageChops
base = ImageChops.add(base, glow.filter(ImageFilter.GaussianBlur(40)))
d = ImageDraw.Draw(base)
d.line(tira, fill=(255, 60, 60), width=22, joint='curve')
d.line(tira, fill=(255, 220, 220), width=7, joint='curve')
out = os.path.join(os.path.dirname(__file__), '..', 'icons')
for n, s in [('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180)]:
    base.resize((s, s), Image.LANCZOS).save(os.path.join(out, n))
print('ok')
