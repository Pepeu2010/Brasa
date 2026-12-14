"""Desenha o ícone do Brasa (uma chama de brasa sobre carvão) e grava icon.ico e icon.png.

Rodar daqui: python desenhar-icone.py
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

S = 1024          # tamanho final do maior
K = 4             # superamostragem para bordas lisas
N = S * K
HERE = Path(__file__).parent


def bezier(points, steps=64):
    """Uma curva cúbica (p0, c1, c2, p1) em pontos, já na escala de desenho."""
    p0, c1, c2, p1 = points
    out = []
    for i in range(steps + 1):
        t = i / steps
        u = 1 - t
        x = u**3 * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t**3 * p1[0]
        y = u**3 * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t**3 * p1[1]
        out.append((x * N, y * N))
    return out


def shape(curves):
    pts = []
    for c in curves:
        pts.extend(bezier(c))
    return pts


def vertical(top, bottom):
    """Um degradê vertical do tamanho da imagem."""
    grad = Image.new('RGBA', (1, 256))
    for y in range(256):
        t = y / 255
        grad.putpixel((0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(4)))
    return grad.resize((N, N))


def mask_of(pts):
    m = Image.new('L', (N, N), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return m


# Chama de fora: ponta alta inclinada, corpo redondo embaixo (coordenadas de 0 a 1).
OUTER = [
    ((0.53, 0.13), (0.60, 0.27), (0.75, 0.36), (0.76, 0.55)),
    ((0.76, 0.55), (0.77, 0.72), (0.65, 0.85), (0.50, 0.85)),
    ((0.50, 0.85), (0.35, 0.85), (0.24, 0.73), (0.25, 0.58)),
    ((0.25, 0.58), (0.26, 0.47), (0.32, 0.41), (0.37, 0.35)),
    ((0.37, 0.35), (0.37, 0.43), (0.40, 0.48), (0.44, 0.50)),
    ((0.44, 0.50), (0.42, 0.37), (0.47, 0.24), (0.53, 0.13)),
]
# Miolo: uma gota mais clara, baixa e no centro.
INNER = [
    ((0.52, 0.47), (0.56, 0.56), (0.64, 0.60), (0.63, 0.70)),
    ((0.63, 0.70), (0.62, 0.78), (0.56, 0.81), (0.50, 0.81)),
    ((0.50, 0.81), (0.43, 0.81), (0.38, 0.76), (0.38, 0.69)),
    ((0.38, 0.69), (0.38, 0.62), (0.44, 0.58), (0.47, 0.54)),
    ((0.47, 0.54), (0.48, 0.58), (0.50, 0.61), (0.52, 0.62)),
    ((0.52, 0.62), (0.51, 0.57), (0.51, 0.52), (0.52, 0.47)),
]

img = Image.new('RGBA', (N, N), (0, 0, 0, 0))

# Fundo: quadrado de cantos redondos em carvão, com o brilho da brasa vindo de baixo.
plate = Image.new('L', (N, N), 0)
ImageDraw.Draw(plate).rounded_rectangle((0.04 * N, 0.04 * N, 0.96 * N, 0.96 * N), radius=0.22 * N, fill=255)
bg = vertical((34, 25, 21, 255), (12, 10, 9, 255))
glow = Image.new('RGBA', (N, N), (0, 0, 0, 0))
ImageDraw.Draw(glow).ellipse((0.18 * N, 0.55 * N, 0.82 * N, 1.05 * N), fill=(255, 90, 31, 120))
glow = glow.filter(ImageFilter.GaussianBlur(0.09 * N))
bg = Image.alpha_composite(bg, glow)
img.paste(bg, (0, 0), plate)

# Halo da chama.
outer_mask = mask_of(shape(OUTER))
halo = Image.new('RGBA', (N, N), (255, 110, 30, 0))
halo.putalpha(outer_mask.filter(ImageFilter.GaussianBlur(0.05 * N)).point(lambda a: int(a * 0.55)))
img = Image.alpha_composite(img, Image.composite(halo, Image.new('RGBA', (N, N)), plate))

# Chama de fora: amarelo na ponta, laranja no corpo, brasa escura na base.
flame = vertical((255, 196, 92, 255), (214, 58, 12, 255))
img.paste(flame, (0, 0), outer_mask)

# Miolo claro.
core = vertical((255, 246, 214, 255), (255, 170, 60, 255))
img.paste(core, (0, 0), mask_of(shape(INNER)))

# A borda do quadrado sobre tudo (a chama não passa dela).
img.putalpha(ImageChops.multiply(img.getchannel('A'), plate))

final = img.resize((S, S), Image.LANCZOS)
final.save(HERE / 'icon.png')
final.save(HERE / 'icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print('ok', HERE / 'icon.ico')
