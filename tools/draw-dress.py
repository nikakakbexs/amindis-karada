# კაბის და ქვედაბოლოს პიქსელური შაბლონები (ჩვენი, ორიგინალური ნახატები) — public/clothes/
#   dress      უსახელო კაბა (სარაფანი): მომრგვალებული ყელი, წელში გამოყვანილი, ქვემოთ გაშლილი
#   dresstee   იგივე მოკლე სახელოებით
#   dresslong  იგივე გრძელი სახელოებით და მანჟეტებით
#   skirt      გაშლილი ქვედაბოლო (A-line), სარტყელით
#   pencil     ვიწრო ქვედაბოლო (ფანქარი, ჯინსის, ტყავის): ნაკერები და პატარა ჭრილი
#   pleated    ნაოჭებიანი (პლისე, ჩოგბურთის)
# ზომა ქალის სხეულზეა (tools/draw-woman.py), შუა ხაზი x = CX; ადგილი: public/pxman.js TPL_FIT. ნახატი მუხლამდეა,
# მოკლე და გრძელი ვარიანტი რიგების გამეორებით კეთდება (garments.js stretch).
# გაშვება: python3 tools/draw-dress.py [ტიპი ...]   (საჭიროა numpy, Pillow)
import numpy as np
import os, sys

from pixart import *


def curve(tab):  # [(y, ნახევარსიგანე)] -> გლუვი კიდე
    ys = np.arange(tab[0][0], tab[-1][0] + .01, .5)
    p = spline([(w, y) for y, w in tab], n=16)
    py = [q[1] for q in p]; px = [q[0] for q in p]
    return [(float(np.interp(y, py, px)), float(y)) for y in ys]


def shade(a, m, c=.42, dark=.2, flat=.035):  # ცილინდრი: ნათელი ოდნავ მარცხნივ, კიდეები მუქი
    for y in range(a.h):
        xs = np.where(m[y])[0]
        if len(xs): a.L[y, xs] = BL + flat - dark * np.abs((xs - xs.min()) / max(1, xs.max() - xs.min()) - c) ** 1.7


def flare(a, CX, folds, y0, y1, area):  # კალთის ნაკეცები: ზემოთ ვიწრო, ქვემოთ გაშლილი
    for x0, x1, w, k in folds:
        q = spline([(CX + x0, y0), (CX + (x0 * .55 + x1 * .45), (y0 + y1) / 2), (CX + x1, y1)])
        a.soft(q, w, -.10 * k, area); a.soft([(x - 2.6, y) for x, y in q], w, .075 * k, area)


# ---------- კაბა ----------
def dress(sleeve):
    CX = 28 if sleeve == 'none' else 34 if sleeve == 'short' else 36
    W, H, T = 2 * CX + 1, 141, 2                       # T: სხეულის y = 0 ამ რიგშია
    a = Art(W, H)
    f = lambda pts: [(CX + x, y + T) for x, y in pts]
    mir = lambda pts: [(-x, y) for x, y in pts]
    side = curve([(20, 18.8), (28, 18.8), (36, 17.2), (45, 15.2), (51, 15.6), (59, 18.6), (68, 21), (84, 22.8), (110, 25.2), (136, 27.4)])
    arm = [(8.6, 1.4), (14.2, 4), (14.4, 9), (15.8, 15), (18.6, 20)] if sleeve == 'none' else [(8.6, 1.4), (14, 4), (17.4, 8), (18.6, 14), (18.8, 20)]
    neck = spline([(0, 10.4), (3.4, 9.4), (5.4, 6), (6, 1), (6.2, -.6)])
    hem = [(27.4, 136), (18, 137.6), (0, 138.2)]
    half = neck + [(8.6, 1.2)] + spline(arm) + side + hem
    body = a.poly(f(half + mir(half)[::-1]))
    a.m = body.copy(); shade(a, body)
    # სახელოები ტანის უკან
    if sleeve != 'none':
        c = ([(16, 5.4), (21.4, 9), (23.6, 14), (25, 22), (26.4, 28), (18.6, 30.4), (17.6, 18)] if sleeve == 'short'
             else [(16, 5.4), (21.4, 9), (23.4, 14), (25, 28), (26.8, 41), (28.8, 53), (31, 67), (33, 79), (27.4, 80.4), (24.8, 67), (21.8, 52), (19.4, 40), (17.8, 26), (17.6, 18)])
        n = len(c) - 1
        pts = spline(c[:5 if sleeve == 'short' else 8]) + spline(c[5 if sleeve == 'short' else 8:])
        for s, g in ((0, mir), (1, lambda p: p)):
            m = a.poly(f(g(pts))); only = m & ~body
            a.m |= m
            for y in range(H):
                xs = np.where(only[y])[0]
                if len(xs): a.L[y, xs] = BL + .02 - .03 * s - .16 * np.abs((xs - xs.min()) / max(1, xs.max() - xs.min()) - .4) ** 1.6
            a.ink(f(g(spline([(14, 4), (17.2, 9), (18.2, 15), (18.6, 21)]))), a.m)            # სახელოს ნაკერი
            if sleeve == 'short':
                a.seam(f(g([(18.6, 27.4), (25.8, 25.4)])), -.16, .05, only)
                a.soft(f(g([(20, 14), (23, 21)])), 1.5, .05, only)
            else:
                for y, d in ((32, 2.6), (39, 3), (45, 2.4), (58, 2), (67, 2)):                # ნაკეცები იდაყვთან
                    x = float(np.interp(y, [28, 41, 53, 67], [21.6, 23.2, 25.4, 28]))
                    a.soft(f(g([(x - 2.6, y + d), (x + 2.4, y)])), 1.1, -.075, only); a.soft(f(g([(x - 2.6, y + d - 2.2), (x + 2.4, y - 2.2)])), 1.1, .055, only)
                a.seam(f(g([(26, 74.6), (32.4, 73.4)])), -.2, .06, only)
    # ყელის კანტი და შიდა მხარე (უკანა ყელი)
    inside = a.poly(f([(-6.2, 0), (0, -1.6), (6.2, 0), (5.4, 6), (3.4, 9.4), (0, 10.4), (-3.4, 9.4), (-5.4, 6)])) & ~body
    back = inside & (a.Y <= T + 2.2)
    a.m |= back; a.L[back] = BL - .2
    for g in (lambda p: p, mir):
        a.seam(f(g([(x + 1.6, y + 1.4) for x, y in neck[:-6]])), -.13, .05, body)
        # საკინძი მკერდიდან წელამდე (პრინცესა ნაკერი) და წელის ნაკერი
        a.seam(f(g(spline([(12.4, 17), (10.6, 26), (8.4, 36), (7.6, 45)]))), -.1, 0, body)
        a.soft(f(g(spline([(13.6, 27.6), (8.6, 29.6), (3.4, 28.4)]))), 1.7, -.05, body)
        a.soft(f(g([(9, 19), (8, 23)])), 3, .04, body)
        a.soft(f(g([(14.6, 41), (9, 44.4)])), 1.2, -.06, body); a.soft(f(g([(15, 38.6), (9.6, 41.6)])), 1.2, .045, body)
    waist = spline([(-15.4, 47), (0, 48.4), (15.4, 47)])
    a.ink(f(waist), body)
    a.soft(f([(x, y + 2) for x, y in waist]), 1.4, -.07, body)
    # კალთა
    skirt = body & (a.Y > T + 49)
    flare(a, CX, [(-10, -19.6, 2, 1), (-5.4, -9.6, 2.2, .9), (-.6, 1.6, 2, .8), (5.4, 11.4, 2.2, 1), (10.4, 20.6, 2, 1)], T + 50, T + 137, skirt)
    for x0 in (-9, -5, 0, 5, 9):                                                              # წვრილი ნაოჭები წელთან
        a.soft(f([(x0, 49.6), (x0 * 1.12, 57)]), .8, -.08, skirt)
    a.stitch(f([(-26, 133.4), (-14, 134.6), (0, 135), (14, 134.6), (26, 133.4)]), -.14, body)
    save({'none': 'dress', 'short': 'dresstee', 'long': 'dresslong'}[sleeve], a.image())


# ---------- ქვედაბოლო ----------
def skirt(kind):
    CX, H = (22, 84) if kind == 'pencil' else (28, 84)
    a = Art(2 * CX + 1, H)
    f = lambda pts: [(CX + x, y) for x, y in pts]
    mir = lambda pts: [(-x, y) for x, y in pts]
    edge = {'pencil': [(0, 17), (4, 18.6), (8, 20), (12, 21), (20, 21.8), (34, 21.8), (56, 20.6), (82, 19)],
            'skirt': [(0, 17), (4, 18.6), (8, 20), (12, 21), (20, 22.2), (40, 24.4), (82, 27.4)],
            'pleated': [(0, 17), (4, 18.6), (8, 20), (12, 21), (20, 22.4), (40, 24.6), (82, 27.4)]}[kind]
    e = curve(edge); w = edge[-1][1]
    hem = spline([(w, 82), (w * .6, 82.9), (0, 83.2), (-w * .6, 82.9), (-w, 82)])
    a.m = a.poly(f(e + hem + mir(e)[::-1])); body = a.m.copy()
    shade(a, body, .42, .21, .035)
    low = body & (a.Y > 7)
    if kind == 'skirt':
        flare(a, CX, [(-12, -20.6, 2, 1), (-6.4, -11, 2.2, .9), (-1, .6, 2.1, .85), (6, 11.4, 2.2, 1), (11.6, 20.4, 2, 1)], 9, 83, low)
        for x0 in (-12, -8, -4, 0, 4, 8, 12): a.soft(f([(x0, 8), (x0 * 1.1, 15)]), .8, -.08, low)
    elif kind == 'pleated':
        n = 12
        for i in range(n):
            u0, u1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
            for y in range(8, H):
                hw = float(np.interp(y, [p[1] for p in e], [p[0] for p in e])) + .5
                x0, x1 = CX + u0 * hw, CX + u1 * hw
                xs = np.arange(int(np.ceil(x0)), int(np.ceil(x1)))
                xs = xs[(xs >= 0) & (xs < a.w)]
                if not len(xs): continue
                a.L[y, xs] += .06 - .17 * ((xs - x0) / (x1 - x0)) ** 1.5                      # თითო ნაოჭი: ნათელი კიდიდან ჩრდილში
                if i and body[y, xs[0]] and y > 9: a.L[y, xs[0]] -= .19 if y > 16 else .12
    else:
        for g in (lambda p: p, mir):
            a.seam(f(g(spline([(9.4, 8), (10.6, 16), (10.8, 26)]))), -.13, 0, low)             # საკინძი
            a.soft(f(g([(19, 24), (9, 29)])), 1.5, -.05, low); a.soft(f(g([(19, 21.4), (9, 26.4)])), 1.5, .045, low)
            a.soft(f(g([(17, 48), (10, 51)])), 1.5, -.04, low)
        a.soft(f([(-7, 14), (-8, 60)]), 3.4, .04, low)
        a.ink(f([(6, 66), (6, 83)]), low); a.soft(f([(7.6, 66), (8, 83)]), 1.2, -.09, low)    # ჭრილი
    # სარტყელი
    belt = body & (a.Y <= 5.6)
    a.L[belt] = (BL + .05 - .10 * (np.abs(a.X - CX + 3) / 18) ** 2)[belt]
    a.ink(f(spline([(-18.4, 5.6), (0, 6.6), (18.4, 5.6)])), body)
    a.soft(f([(-18, 8.4), (0, 9), (18, 8.4)]), 1.2, -.07, low)
    a.stitch(f([(-16, 4), (0, 4.8), (16, 4)]), -.09, belt)
    if kind != 'pleated': a.stitch(f([(-w + 1, 79), (0, 80), (w - 1, 79)]), -.14, body)
    save(kind, a.image())


ALL = {'dress': lambda: dress('none'), 'dresstee': lambda: dress('short'), 'dresslong': lambda: dress('long'),
       'skirt': lambda: skirt('skirt'), 'pencil': lambda: skirt('pencil'), 'pleated': lambda: skirt('pleated')}
for k in sys.argv[1:] or ALL: ALL[k]()
