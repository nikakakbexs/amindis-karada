# კედის, პერანგის და შორტის პიქსელური შაბლონები (ჩვენი, ორიგინალური ნახატები) — public/clothes/
#   sneaker  კედი გვერდიდან, ცხვირი მარცხნივ. ძირის პიქსელებს alpha 253 აქვს (ფოტოს გარეშე თეთრი რჩება)
#   shirt    გრძელმკლავიანი ღილებიანი პერანგი: sweater.png-ის ფორმა + საყელო, ღილების ზოლი, ჯიბე, მანჟეტები
#   shorts   შორტი მუხლს ზემოთ: ქამრის ადგილი, ღილი, ირიბი ჯიბეები, გადაკეცილი ბოლო
# გაშვება: python3 tools/draw-basics.py [ტიპი ...]   (საჭიროა numpy, Pillow)
import numpy as np
from PIL import Image, ImageDraw
import colorsys, os, sys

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


# ---------- კედი ----------
def sneaker():
    a = Art(88, 43)
    up = spline([(2.6, 35), (1.8, 29.5), (4, 24.5), (10, 21), (18, 19.6), (25, 18), (32, 14), (39, 9), (44.5, 5), (46.5, 1.6), (50.5, .3),
                 (55, 1.6), (57.5, 6), (62, 9.8), (68, 11), (74, 9.8), (78, 6.8), (81.5, 5.6), (84, 7.4), (84.4, 12), (83.4, 18), (84.4, 26), (85.5, 35)])
    upper = a.poly(up)
    sole = a.poly(spline([(1, 34), (.6, 37.5), (3.5, 41.2), (12, 42), (45, 42), (80, 42), (86, 41), (87, 36), (86, 31.6)])
                  + spline([(86, 31.6), (70, 33), (45, 34), (20, 33.6), (7, 31.8), (1, 34)]))
    up_only = upper & ~sole
    a.m = upper | sole
    # მოცულობა: ზემოდან-მარცხნიდან ნათდება, ძირთან და ქუსლთან მუქი
    a.L[up_only] += (0.05 - 0.13 * np.clip((a.Y - 12) / 22, 0, 1) ** 1.6 - 0.05 * np.clip((a.X - 60) / 26, 0, 1))[up_only]
    a.soft(spline([(6, 25.5), (12, 23), (20, 22)]), 2.6, 0.10, up_only)       # ცხვირის ანარეკლი
    a.soft([(6, 32), (20, 32.5), (45, 32.5), (84, 31)], 2.2, -0.08, up_only)  # ჩრდილი ძირთან

    # ენა
    tongue = a.poly(spline([(41, 9), (45.5, 2), (50, .3), (54.5, 1.8), (56, 5.5), (50, 9), (45, 12)]))
    a.L[tongue & up_only] -= 0.09
    a.soft([(47, 3), (52, 2)], 1.4, 0.12, tongue)
    # თასმების პანელი
    stay = a.poly(spline([(24, 18.5), (33, 13.5), (42, 7), (47, 7.5), (57, 7), (54, 13), (45, 18), (36, 23), (29, 24.5), (24, 22)], True)) & up_only
    # ცხვირის გადასაკრავი (toe cap)
    cap_line = spline([(23.5, 20), (24, 25), (20, 29), (13, 30.2), (4, 30)])
    a.ink(cap_line, up_only)
    a.soft([(x + 1.5, y + 1.5) for x, y in cap_line], 1.4, 0.06, up_only)
    for x, y in ((11, 26), (14, 25), (17, 24), (12, 28), (15, 27), (18, 26)):  # სასუნთქი ნახვრეტები
        a.L[y, x] -= 0.24
    # თასმების პანელის კიდე
    low = spline([(24, 24.6), (31, 24.6), (39, 21.5), (48, 16.5), (55, 11.5), (57.5, 7)])
    a.ink(low, up_only)
    a.soft([(x, y - 2) for x, y in low], 1.3, 0.05, up_only)
    # თასმები: ნათელი ზოლები მუქი ჩრდილით
    for i in range(5):
        t = i / 4
        x, y = 28.5 + 17 * t, 17.6 - 10.6 * t
        ln = [(x, y), (x + 5.5, y + 3.4)]
        a.ink([(p, q + 1) for p, q in ln], up_only)
        c = a.cells(ln) & a.m
        a.dark &= ~c; a.L[c] = 0.93
        a.L[min(42, round(y + 4.6)), round(x + 7)] -= 0.24                    # ნახვრეტი
    # ქუსლის პანელი და რბილი საყელო
    heel = spline([(69, 11), (70, 16), (73, 21), (72, 27), (66, 33)])
    a.ink(heel, up_only)
    a.soft([(x + 2, y) for x, y in heel], 1.5, 0.06, up_only)
    a.seam(spline([(58, 11.5), (63, 14), (69, 14.6)]), area=up_only)
    a.soft(spline([(58, 8.5), (63, 11.5), (69, 12.8), (75, 11.5)]), 1.3, 0.08, up_only)
    a.seam(spline([(76, 10.5), (79.5, 11.8), (84, 11.5)]), area=up_only)
    a.soft([(80, 7), (81, 10)], 1.2, 0.07, up_only)
    a.soft([(82, 12), (82.5, 30)], 1.8, -0.09, up_only)
    # გვერდი: ერთი რბილი ნაკერი და ნაკეცი მოხრის ადგილას (ლოგოს ადგილი ცარიელია)
    a.stitch(spline([(26, 27), (38, 25), (50, 19.5), (58, 14)]), area=up_only)
    a.soft([(29, 26.5), (26, 31)], 1.5, -0.07, up_only)
    a.soft(spline([(46, 28), (56, 25), (66, 19)]), 4.5, 0.05, up_only)

    # ძირი: ნათელი შუა ძირი, ხაზი, მუქი ქვედა ფენა ზოლებით
    a.sole = sole
    top = np.array([np.argmax(sole[:, x]) if sole[:, x].any() else 99 for x in range(a.w)])
    a.L[sole] = BL + 0.06
    for x in range(a.w):
        t = top[x]
        if t > 90: continue
        a.dark[t, x] = True                                                   # ზედასა და ძირს შორის ნაკერი
        a.L[t + 1:t + 3, x] = BL + 0.13
        a.L[38:42, x] = BL - 0.06
        a.L[39, x] = BL - 0.17
        if x % 3 == 0: a.L[40:42, x] = BL - 0.24
    a.soft([(80, 36), (86, 36)], 3, -0.07, sole)
    a.stitch([(5, 36), (82, 36)], -0.10, sole)
    save('sneaker', a.image())


# ---------- პერანგი ----------
def shirt():
    PY, CX = 6, 40                       # sweater.png-ის (0,0) ტილოზე; TPL_FIT.shirt y = -PY
    sw = np.array(Image.open(os.path.join(ROOT, 'sweater.png')).convert('RGBA'))
    a = Art(sw.shape[1], sw.shape[0] + PY)
    a.m[PY:] = sw[..., 3] > 127
    for y in range(sw.shape[0]):
        for x in range(sw.shape[1]):
            if sw[y, x, 3] < 128: continue
            l = colorsys.rgb_to_hls(*(sw[y, x, :3] / 255))[1]
            if l < 0.16: a.dark[y + PY, x] = True
            a.L[y + PY, x] = l
    P = lambda pts: [(x, y + PY) for x, y in pts]
    mir = lambda pts: [(2 * CX - x, y) for x, y in pts]
    # სვიტერის მრგვალი საყელო ქრება
    neck = a.poly(P([(26, 1), (30, -2), (50, -2), (54, 1), (54, 12), (26, 12)]))
    a.m |= neck; a.dark &= ~neck
    a.L[neck] = BL + 0.02
    body = a.m.copy()
    # მხრის ნაკერი (კოკეტკა)
    for f in (lambda p: p, mir):
        a.seam(P(f(spline([(33, 12), (27, 13.5), (21.5, 14)]))), -0.14, area=body)
    # საყელოს შიდა მხარე და უკანა კიდე
    inside = a.poly(P(spline([(31, 0), (32, -4.6), (40, -5.8), (48, -4.6), (49, 0), (45, 5), (40, 9), (35, 5)], True)))
    a.m |= inside; a.dark &= ~inside
    a.L[inside] = (BL - 0.17 - 0.010 * np.clip(a.Y - 2, 0, 9))[inside]
    a.soft(P([(32, -4), (40, -5), (48, -4)]), 1.2, 0.16, inside)              # უკანა საყელოს კიდე
    a.ink(P(spline([(33, -1.5), (40, -.2), (47, -1.5)])), inside)             # საყელოს ძირი უკან
    # ღილების ზოლი
    top, bot = 9 + PY, a.h
    for y in range(top, bot):
        for x in range(CX - 3, CX + 4):
            if a.m[y, x]: a.L[y, x] = a.L[y, x] * 0.4 + (BL + 0.045) * 0.6
        for x, d in ((CX - 4, -0.05), (CX - 3, -0.19), (CX + 3, -0.10), (CX + 4, -0.24), (CX + 5, -0.05)):
            if a.m[y, x]: a.L[y, x] = BL + d
    # საყელოს ფრთები
    for side, f in enumerate((lambda p: p, mir)):
        w = a.poly(P(f([(31.5, -5.2), (29.4, -3), (26, 4), (25.5, 7), (30.8, 15.2), (39.8, 8.6), (36, 5), (33.2, 0)])))
        a.m |= w; a.dark &= ~w
        a.L[w] = (BL + (0.09 if side == 0 else 0.055) - 0.006 * np.clip(a.Y - PY, 0, 14))[w]
        pad = np.pad(w, 1)
        rim = w & ~(pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:])
        a.dark |= rim
        a.stitch(P(f([(28, 6), (31.2, 12.2), (37, 8)])), -0.13, w & ~rim)     # გვირისტი კიდის გასწვრივ
        a.soft(P(f([(27, 11), (31, 17.5), (39, 11.5)])), 1.6, -0.11, a.m & ~w)  # ჩრდილი საყელოს ქვეშ
    # ღილები
    def button(x, y):
        a.dark[y:y + 3, x - 1:x + 2] = True
        a.dark[y + 1, x] = False; a.L[y + 1, x] = 0.9
        a.dark[y, x - 1] = False; a.L[y, x - 1] = 0.9
    for y in range(14, 82, 12): button(CX, y + PY)
    # მკერდის ჯიბე (მნახველის მარჯვნივ)
    pk = P([(49, 25), (59, 25), (59, 35), (54, 38), (49, 35), (49, 25)])
    pm = a.poly(pk)
    a.L[pm] += 0.03
    a.seam(pk, -0.24, 0.0)
    a.seam(P([(50, 27), (58, 27)]), -0.12, 0.06)
    a.soft(P([(50, 39), (54, 41), (60, 37)]), 1.2, -0.06)
    # მანჟეტები: ნაკერი, ღილი, სახელოს ჭრილი
    for s in (0, 1):
        for y in range(74, 85):
            xs = [x for x in range(a.w) if a.m[y + PY, x] and (x < 18 if s == 0 else x > 62)]
            for x in xs:
                u = (x - min(xs)) / max(1, max(xs) - min(xs))
                if y == 74: a.dark[y + PY, x] = True
                else: a.L[y + PY, x] = BL + 0.075 - 0.16 * abs(u - 0.35) ** 1.5 - (0.10 if y == 82 else 0)
        bx = 8 if s == 0 else 2 * CX - 9
        a.dark[78 + PY:80 + PY, bx:bx + 2] = True; a.dark[78 + PY, bx] = False; a.L[78 + PY, bx] = 0.9
        a.seam(P([(bx, 73), (bx + (1 if s == 0 else -1), 65)]), -0.2, 0)
    # რბილი ნაკეცები ღილებიდან
    for y in (32, 46, 58, 70):
        a.soft(P([(35, y), (28, y + 4)]), 1.3, -0.05); a.soft(P([(35, y - 2), (28, y + 2)]), 1.1, 0.04)
        a.soft(P([(46, y + 3), (53, y + 7)]), 1.3, -0.045)
    # ბოლოს გვირისტი
    for x in range(a.w):
        ys = np.where(a.m[:, x])[0]
        if 19 < x < 61 and len(ys) and x % 3: a.L[ys.max() - 3, x] -= 0.13
    save('shirt', a.image())


# ---------- შორტი ----------
def shorts():
    W, H, CX = 57, 60, 28
    a = Art(W, H)
    mir = lambda pts: [(2 * CX - x, y) for x, y in pts]
    leg = spline([(6.5, 0), (5.4, 8), (3.6, 20), (2, 36), (.4, 52)], n=8) + spline([(.4, 52), (1, 57.4), (12, 59.2), (25.4, 58)], n=8) \
        + [(25.8, 52), (26.6, 44), (27.6, 37), (28.5, 36), (28.5, 0)]
    L_, R_ = a.poly(leg), a.poly(mir(leg))
    a.m = L_ | R_
    # თითო ფეხი ცილინდრია: ნათელი ოდნავ მარცხნივ, კიდეებზე მუქი
    for y in range(H):
        for m, c in ((L_, .40), (R_, .36)):
            xs = np.where(m[y])[0]
            if not len(xs): continue
            u = (xs - xs.min()) / max(1, xs.max() - xs.min())
            k = min(1, y / 22)
            a.L[y, xs] = BL + 0.045 - (0.05 + 0.24 * k) * np.abs(u - c) ** 1.9
    # ფეხების შიდა ჩრდილი და ნაკეცები მუხლთავიდან
    a.soft([(27, 38), (25.5, 57)], 2.4, -0.08); a.soft(mir([(27, 38), (25.5, 57)]), 2.4, -0.08)
    for f, k in ((lambda p: p, 1), (mir, .85)):
        for p0, p1, w in (((26, 32), (13, 27), 1.5), ((26, 36), (11, 35), 1.6), ((25.5, 41), (15, 44), 1.7)):
            q = spline([p0, ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - 1), p1])
            a.soft(f(q), w, -0.085 * k); a.soft(f([(x, y - 2.4) for x, y in q]), w, 0.07 * k)
        a.soft(f(spline([(9, 30), (8, 40), (8.5, 49)])), 2.6, 0.055 * k)
        a.soft(f(spline([(18, 47), (16.5, 51)])), 1.6, -0.05 * k)
    # სარტყელი
    belt = a.m & (a.Y <= 6)
    a.L[belt] = (BL + 0.055 - 0.0012 * (a.X - 26) ** 2 * 0.2)[belt]
    a.L[1, 8:49] = BL - 0.12                                                  # უკანა მხარის შიდა კიდე
    a.ink([(5, 7), (CX * 2 - 5, 7)], a.m)
    a.soft([(5, 9), (51, 9)], 1.3, -0.07, a.m & (a.Y > 7))
    a.stitch([(7, 5), (49, 5)], -0.1, a.m)
    for x in (12, 42):                                                        # ქამრის მარყუჟები
        a.dark[1:9, x - 1] = True; a.dark[1:9, x + 3] = True; a.dark[9, x - 1:x + 4] = True
        a.L[1:9, x:x + 3] = BL + 0.10; a.L[1:9, x + 2] = BL + 0.02
    # ღილი და ელვის ფარდა
    a.dark[1:7, CX + 3] = True
    a.dark[2:6, CX - 1:CX + 2] = True; a.dark[3:5, CX - 1:CX + 2] = False
    a.L[3:5, CX - 1:CX + 2] = 0.9; a.L[4, CX + 1] = 0.6; a.dark[3:5, CX - 2] = True; a.dark[3:5, CX + 2] = True
    a.ink([(CX, 8), (CX, 37)], a.m)
    a.stitch(spline([(CX + 5, 8), (CX + 5, 20), (CX + 3, 25), (CX + 1, 27)]), -0.2, a.m)
    a.soft([(CX + 2.5, 9), (CX + 2.5, 24)], 1.4, 0.06, a.m)
    # ირიბი ჯიბეები
    for f in (lambda p: p, mir):
        p = spline([(14, 8), (11.5, 14), (6.5, 20.5), (3.4, 22)])
        a.ink(f(p), a.m)
        a.stitch(f([(x + 2, y + .6) for x, y in p]), -0.13, a.m)
        inner = a.poly(f(p + [(3, 8)])) & a.m & (a.Y > 7)
        a.L[inner] -= 0.045
        a.soft(f([(x - 1.6, y - .6) for x, y in p]), 1.1, -0.07, inner)
    # გადაკეცილი ბოლო
    for f in (lambda p: p, mir):
        hem = spline([(0, 51), (12, 52.8), (26, 52)])
        cuff = a.poly(f(hem + [(26, 60), (0, 60)])) & a.m
        a.L[cuff] += 0.05
        a.soft(f([(x, y - 1.6) for x, y in hem]), 1.2, -0.09, a.m & ~cuff)
        a.ink(f(hem), a.m)
        a.stitch(f([(x, y + 4.4) for x, y in hem]), -0.1, cuff)
    save('shorts', a.image())


ALL = {'sneaker': sneaker, 'shirt': shirt, 'shorts': shorts}
for k in sys.argv[1:] or ALL: ALL[k]()
