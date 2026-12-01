"""Génère desktop/icon.icns : carré arrondi sombre, courbe de tendance blanche."""
import os, subprocess, sys, tempfile
from PIL import Image, ImageDraw

out = sys.argv[1]
S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
m = 100  # marge type macOS
d.rounded_rectangle([m, m, S - m, S - m], radius=185, fill=(20, 20, 22, 255))
# lignes « journal »
for i, y in enumerate((330, 410, 490)):
    d.rounded_rectangle([250, y, 774 - i * 120, y + 34], radius=17, fill=(255, 255, 255, 70))
# courbe de tendance
pts = [(250, 760), (420, 610), (540, 690), (774, 540)]
d.line(pts, fill=(255, 255, 255, 255), width=56, joint="curve")
for x, y in (pts[0], pts[-1]):
    d.ellipse([x - 28, y - 28, x + 28, y + 28], fill=(255, 255, 255, 255))
d.ellipse([774 - 46, 540 - 46, 774 + 46, 540 + 46], fill=(74, 222, 128, 255))

tmp = tempfile.mkdtemp()
iconset = os.path.join(tmp, "icon.iconset")
os.mkdir(iconset)
for size in (16, 32, 128, 256, 512):
    img.resize((size, size), Image.LANCZOS).save(f"{iconset}/icon_{size}x{size}.png")
    img.resize((size * 2, size * 2), Image.LANCZOS).save(f"{iconset}/icon_{size}x{size}@2x.png")
img.save(os.path.join(os.path.dirname(out), "icon.png"))
subprocess.run(["iconutil", "-c", "icns", iconset, "-o", out], check=True)
print("icône :", out)
