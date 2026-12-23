# პერანგის და შორტის პიქსელური შაბლონები (ჩვენი, ორიგინალური ნახატები) — public/clothes/
#   shirt    გრძელმკლავიანი ღილებიანი პერანგი: sweater.png-ის ფორმა + საყელო, ღილების ზოლი, ჯიბე, მანჟეტები
#   shorts   შორტი მუხლს ზემოთ: ქამრის ადგილი, ღილი, ირიბი ჯიბეები, გადაკეცილი ბოლო
# გაშვება: python3 tools/draw-basics.py [ტიპი ...]   (საჭიროა numpy, Pillow)
import numpy as np
from PIL import Image, ImageDraw
import colorsys, os, sys

from pixart import *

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


ALL = {'shirt': shirt, 'shorts': shorts}
for k in sys.argv[1:] or ALL: ALL[k]()
