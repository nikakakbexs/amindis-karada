# საერთო ხელსაწყოები კაცის (draw-man.py) და ქალის (draw-woman.py) დასახატად: ტილო, ფორმები, ჩრდილები.
import os
import numpy as np
from PIL import Image, ImageDraw

OX, OY = 3, 44          # sweater.png-ის (0,0) კაცუნას ტილოზე
W, H = 87, 254
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'man')

OUTLINE = (26, 22, 37)
SKIN = [(122, 70, 52), (164, 101, 72), (196, 129, 95), (224, 160, 122), (240, 186, 147), (250, 211, 176)]  # მუქი -> ღია

def canvas():
    return Image.new('L', (W, H), 0)

def P(pts):  # sweater-ის კოორდინატები -> ტილო
    return [(x + OX, y + OY) for x, y in pts]

def mirror(pts):
    return [(80 - x, y) for x, y in pts]

def poly(img, pts):
    ImageDraw.Draw(img).polygon(P(pts), fill=255)

def ell(img, cx, cy, rx, ry):
    ImageDraw.Draw(img).ellipse([cx - rx + OX, cy - ry + OY, cx + rx + OX, cy + ry + OY], fill=255)

def limb(img, pts):
    # pts: [(x, y, width)] — მრგვალი სახსრებით
    d = ImageDraw.Draw(img)
    for (x0, y0, w0), (x1, y1, w1) in zip(pts, pts[1:]):
        dx, dy = x1 - x0, y1 - y0
        L = max(1e-6, (dx * dx + dy * dy) ** .5)
        nx, ny = -dy / L, dx / L
        q = [(x0 + nx * w0 / 2, y0 + ny * w0 / 2), (x1 + nx * w1 / 2, y1 + ny * w1 / 2),
             (x1 - nx * w1 / 2, y1 - ny * w1 / 2), (x0 - nx * w0 / 2, y0 - ny * w0 / 2)]
        d.polygon(P(q), fill=255)
    for x, y, w in pts[1:-1]:
        ell(img, x, y, w / 2 - .3, w / 2 - .3)

def arr(img):
    return np.array(img) > 127

# ---------- ჩრდილები ----------
def blur(a, r):
    a = a.astype(float)
    k = 2 * r + 1
    p = np.pad(a, r, mode='edge')
    c = np.cumsum(np.cumsum(p, 0), 1)
    c = np.pad(c, ((1, 0), (1, 0)))
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)

def lit(mask, r=3, light=(-.55, -.6), flat=1.0, bias=0.0):
    """ტონი 0..1 ფორმის მიხედვით: შუქი ზემოდან მარცხნიდან."""
    b = blur(mask, r)
    gy, gx = np.gradient(b)
    nx, ny = -gx * 6, -gy * 6
    nz = np.clip(b * flat, .2, 1)
    n = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    L = np.array([light[0], light[1], .58]); L = L / np.linalg.norm(L)
    v = (nx * L[0] + ny * L[1] + nz * L[2]) / n
    return np.clip(v + bias, 0, 1)

def cyl(mask, light=-.45, power=1.0):
    """ტონი ცილინდრივით (ხელი, ფეხი, ტანი): თითო რიგში მარცხენა მხარე ღიაა, მარჯვენა მუქი."""
    v = np.zeros(mask.shape)
    for y in range(mask.shape[0]):
        xs = np.where(mask[y])[0]
        if not len(xs): continue
        # ცალკეული მონაკვეთები (მაგ. ორი ფეხი ერთ რიგში)
        segs = np.split(xs, np.where(np.diff(xs) > 1)[0] + 1)
        for sg in segs:
            a, b = sg[0] - .5, sg[-1] + .5
            u = ((sg - a) / (b - a)) * 2 - 1
            nz = np.sqrt(np.clip(1 - u * u, 0, 1)) ** power
            l = np.array([light, .0, .9]); l /= np.linalg.norm(l)
            v[y, sg] = u * l[0] + nz * l[2]
    return np.clip(v, 0, 1)

def tone(v, pal, lo=.25, hi=.95):
    i = np.clip(((v - lo) / (hi - lo) * (len(pal) - 1)).round().astype(int), 0, len(pal) - 1)
    return i

img = np.zeros((H, W, 4), np.uint8)
def paint(mask, rgb):
    img[mask, :3] = rgb; img[mask, 3] = 255
def paint_tones(mask, v, pal, lo=.25, hi=.95):
    idx = tone(v, pal, lo, hi)
    for i, c in enumerate(pal):
        paint(mask & (idx == i), c)

def edge_of(mask):
    """mask-ის შიდა კიდის პიქსელები (4 მეზობელი)."""
    e = np.zeros_like(mask)
    e[1:, :] |= mask[1:, :] & ~mask[:-1, :]
    e[:-1, :] |= mask[:-1, :] & ~mask[1:, :]
    e[:, 1:] |= mask[:, 1:] & ~mask[:, :-1]
    e[:, :-1] |= mask[:, :-1] & ~mask[:, 1:]
    return e

def near(mask, d=1, dirs='all'):
    out = np.zeros_like(mask)
    for dy in range(-d, d + 1):
        for dx in range(-d, d + 1):
            if dirs == 'down' and dy > 0: continue   # მხოლოდ ზემოთ მყოფი
            out |= np.roll(np.roll(mask, dy, 0), dx, 1)
    return out

def Y(y): return y + OY
def X(x): return x + OX
def px(x, y, c):
    img[Y(y), X(x), :3] = c; img[Y(y), X(x), 3] = 255
