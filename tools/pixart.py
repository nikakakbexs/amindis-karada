# საერთო ხელსაწყოები ტანსაცმლის შაბლონების დასახატად (draw-basics.py, draw-dress.py): გლუვი წირები, ჩრდილები, ნაკერები.
import numpy as np
from PIL import Image, ImageDraw
import colorsys, os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'clothes')
OUTLINE = (26, 22, 37)
BASE = (219, 198, 171)
BH, BL, BS = colorsys.rgb_to_hls(*[c / 255 for c in BASE])
SOLE_A = 253


def spline(pts, closed=False, n=14):
    """გლუვი წირი წერტილებზე (Catmull-Rom)"""
    p = [np.array(q, float) for q in pts]
    g = (lambda i: p[i % len(p)]) if closed else (lambda i: p[min(max(i, 0), len(p) - 1)])
    out = []
    for i in range(len(p) if closed else len(p) - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(p[-1])
    return [tuple(q) for q in out]


class Art:
    """სიკაშკაშის რუკა (L) + ნიღაბი + მუქი ხაზები; ბოლოს იხატება შაბლონის ბეჟ ტონებში"""
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.m = np.zeros((h, w), bool)
        self.L = np.full((h, w), BL)
        self.dark = np.zeros((h, w), bool)
        self.sole = np.zeros((h, w), bool)
        self.Y, self.X = np.mgrid[0:h, 0:w].astype(float)

    def poly(self, pts):  # 4-ჯერ დიდზე იხატება, რომ კიდე გლუვი იყოს
        im = Image.new('L', (self.w * 4, self.h * 4), 0)
        ImageDraw.Draw(im).polygon([(x * 4 + 2, y * 4 + 2) for x, y in pts], fill=255)
        a = np.array(im).reshape(self.h, 4, self.w, 4).mean((1, 3))
        return a > 127

    def dist(self, pts):  # მანძილი ტეხილ წირამდე
        d = np.full((self.h, self.w), 1e9)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            vx, vy = x1 - x0, y1 - y0
            t = np.clip(((self.X - x0) * vx + (self.Y - y0) * vy) / max(1e-9, vx * vx + vy * vy), 0, 1)
            d = np.minimum(d, np.hypot(self.X - x0 - t * vx, self.Y - y0 - t * vy))
        return d

    def soft(self, pts, width, amount, area=None):  # რბილი ნაკეცი: + ნათელი, - ჩრდილი
        k = amount * np.exp(-(self.dist(pts) / width) ** 2)
        self.L += k if area is None else np.where(area, k, 0)

    def cells(self, pts):  # 1 პიქსელიანი ხაზი
        im = Image.new('L', (self.w, self.h), 0)
        ImageDraw.Draw(im).line([(round(x), round(y)) for x, y in pts], fill=255)
        return np.array(im) > 0

    def ink(self, pts, area=None):  # მუქი ნაკერი (კონტურის ფერი)
        c = self.cells(pts)
        self.dark |= c if area is None else c & area

    def seam(self, pts, d=-0.17, hi=0.05, area=None):  # რბილი ნაკერი + ნათელი კიდე ქვეშ
        c = self.cells(pts)
        if area is not None: c &= area
        low = np.roll(c, 1, 0) & ~c
        self.L[low] += hi
        self.L[c] += d

    def stitch(self, pts, d=-0.12, area=None):  # წყვეტილი გვირისტი
        c = self.cells(pts) & ((self.X + self.Y).astype(int) % 3 != 0)
        if area is not None: c &= area
        self.L[c] += d

    def edge(self):
        p = np.pad(self.m, 1)
        return self.m & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])

    def image(self):
        out = np.zeros((self.h, self.w, 4), np.uint8)
        dk = self.dark | self.edge()
        for y, x in zip(*np.where(self.m)):
            if dk[y, x]: out[y, x] = (*OUTLINE, 255); continue
            l = BL + round((min(0.94, max(0.3, self.L[y, x])) - BL) / 0.022) * 0.022   # ტონების საფეხურები
            s = min(0.62, BS + max(0, BL - l) * 0.35)                                 # ჩრდილი ოდნავ თბილი
            r, g, b = colorsys.hls_to_rgb(BH, l, s)
            out[y, x] = (round(r * 255), round(g * 255), round(b * 255), SOLE_A if self.sole[y, x] else 255)
        return out


def save(name, arr):
    Image.fromarray(arr).save(os.path.join(ROOT, name + '.png'))
    print(name, arr.shape[1], arr.shape[0])
