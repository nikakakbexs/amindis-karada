# პიქსელური კაცუნა (ჩვენი, ორიგინალური ნახატი) — public/man/*.png
# სხეული დახატულია ტანსაცმლის შაბლონების (public/clothes) ზომაზე: 1 პიქსელი = sweater.png-ის 1 პიქსელი,
# ამიტომ ზედა ტანსაცმელი, შარვალი და სხვა ზუსტად ჯდება (ჩასაცმელი ყუთები: public/pxman.js, FIT).
# აქ მხოლოდ წინა ხედია; გვერდიდან და ზურგიდან იგივე კაცის 3D ფორმას public/body3d.js ხატავს.
# გაშვება: python3 tools/draw-man.py   (საჭიროა numpy, Pillow)
import numpy as np
from PIL import Image, ImageDraw
import json, sys, os

OX, OY = 3, 44          # sweater.png-ის (0,0) კაცუნას ტილოზე
W, H = 87, 254
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'man')

OUTLINE = (26, 22, 37)
SKIN = [(122, 70, 52), (164, 101, 72), (196, 129, 95), (224, 160, 122), (240, 186, 147), (250, 211, 176)]  # მუქი -> ღია
HAIR = [(30, 20, 18), (52, 34, 26), (78, 52, 36), (106, 74, 50), (134, 98, 66)]
BRIEF = [(24, 30, 58), (36, 48, 92), (52, 70, 128), (72, 96, 160)]
BAND = [(150, 156, 170), (196, 202, 214), (232, 236, 242)]
EYE_W, IRIS, PUPIL = (246, 244, 240), (86, 62, 44), (20, 16, 24)
LIP = [(150, 78, 70), (192, 112, 98)]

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

# ---------- ნაწილები ----------
def head_mask():
    im = canvas()
    # თავი: ზემოთ მრგვალი, ქვემოთ ყბა ვიწროვდება ნიკაპამდე
    rows = {}
    for y in range(-41, -4):
        if y <= -24:
            t = (y + 24) / 17.0
            hw = 13.2 * (1 - t * t) ** .5
        else:
            k = (y + 24) / 19.0
            hw = 13.2 - 3.5 * k - 6.5 * k ** 2.4
        rows[y] = hw
        ImageDraw.Draw(im).line(P([(40 - hw + .5, y), (40 + hw - .5, y)]), fill=255)
    return arr(im)

def ears_mask():
    im = canvas()
    ell(im, 26.6, -22, 2.3, 4.2)
    ell(im, 80 - 26.6, -22, 2.3, 4.2)
    return arr(im)

def neck_mask():
    im = canvas()
    poly(im, [(34, -12), (46, -12), (46, -1), (48, 3), (32, 3), (34, -1)])
    return arr(im)

def torso_mask():
    im = canvas()
    left = [(33, -2), (26, 1.8), (20, 5.4), (16, 10), (17, 21), (18.2, 34), (20.6, 47), (22, 58), (21, 66), (21, 74), (30, 80)]
    poly(im, left + [(40, 82)] + mirror(left)[::-1])
    return arr(im)

ARM = [(17.3, 15.2, 12), (14, 28, 11.8), (11.6, 42, 9), (10.2, 52, 10), (8.4, 66, 7.8), (6.4, 81, 6.5)]
LEG = [(30, 72, 19), (28.6, 100, 17.5), (27.2, 124, 15.2), (26.2, 140, 12), (25.4, 154, 14.4), (25.2, 174, 10.6), (25.2, 186, 7.6), (25.2, 192, 7)]

def arm_mask(side):
    im = canvas()
    pts = ARM if side == 'l' else [(80 - x, y, w) for x, y, w in ARM]
    limb(im, pts)
    sx = 17.5 if side == 'l' else 62.5
    ell(im, sx, 14.6, 6.2, 7.2)          # მხარი (დელტა)
    return arr(im)

def hand_mask(side):
    im = canvas()
    m = (lambda x: x) if side == 'l' else (lambda x: 80 - x)
    pts = [(3.4, 79), (9.4, 79), (10.2, 86), (9.6, 92), (8.4, 96), (4.6, 96), (2.8, 92), (2.4, 87)]
    poly(im, [(m(x), y) for x, y in pts])
    return arr(im)

def leg_mask(side):
    im = canvas()
    pts = LEG if side == 'l' else [(80 - x, y, w) for x, y, w in LEG]
    limb(im, pts)
    return arr(im)

def foot_mask(side):
    im = canvas()
    m = (lambda x: x) if side == 'l' else (lambda x: 80 - x)
    pts = [(21.6, 189), (28.2, 189), (28.8, 193), (30.6, 198), (31, 202.4), (30, 204), (19, 204), (16.6, 202.8), (17.4, 199.4), (20.4, 194.5), (21.4, 191.5)]
    poly(im, [(m(x), y) for x, y in pts])
    return arr(im)

def hair_mask(head):
    im = canvas()
    d = ImageDraw.Draw(im)
    # თავის ზედა ნაწილი + თმის „ქოჩორი“ მარჯვნივ, ბაკენბარდები
    for y in range(-43, -26):
        pass
    ell(im, 40, -30, 14.4, 12.6)
    poly(im, [(25.5, -31), (27.5, -23), (29.5, -25), (31, -30), (40, -31), (50, -31), (51, -25), (52.5, -23), (54.6, -31)])
    m = arr(im)
    # ქვედა ზღვარი: შუბლი ჩანს (ღია), ქოჩორი ოდნავ ჩამოდის მარცხნიდან მარჯვნივ
    out = m.copy()
    for x in range(W):
        sx = x - OX
        if 29 <= sx <= 51:
            # შუბლის ზედა ზღვარი: მარცხნივ მაღლა, მარჯვნივ ოდნავ დაბლა (თმის ტალღა)
            edge = -32 + (sx - 29) * 0.1 + [0, 1, 2, 1, 0, 1, 2, 3, 2, 1, 2, 3, 2, 1, 0, 1, 2, 1, 0, 1, 0, 0, 0][sx - 29]
            out[int(round(edge + OY)):, x] = False
    out[:, :] &= ~(np.arange(H)[:, None] > -20 + OY)
    return out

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

head = head_mask(); ears = ears_mask(); neck = neck_mask(); torso = torso_mask()
arml, armr = arm_mask('l'), arm_mask('r'); handl, handr = hand_mask('l'), hand_mask('r')
legl, legr = leg_mask('l'), leg_mask('r'); footl, footr = foot_mask('l'), foot_mask('r')
hair = hair_mask(head)
legs = (legl | legr) & (np.arange(H)[:, None] >= Y(70))
arms = arml | armr; hands = handl | handr; feet = footl | footr

# ტრუსი (ბოქსერი): წელიდან ბარძაყის ზედა ნაწილამდე
brief = np.zeros((H, W), bool)
bi = canvas(); poly(bi, [(21, 60), (59, 60), (59.6, 74), (60, 90), (41.5, 90), (40, 84), (38.5, 90), (20, 90), (20.4, 74)])
brief = arr(bi) & (torso | legs)

skin_back = legs | feet | torso | neck
# 1) ფეხები და ტერფები
paint_tones(legs, .7 * cyl(legs) + .3 * (lit(legl, 3) * legl + lit(legr, 3) * legr), SKIN[1:], .2, .97)
# ტერფი წვივიდან რბილად გადადის (საერთო ჩრდილი კოჭის ზემოთ)
low = legs | feet; ry = np.arange(H)[:, None] - OY
vl = .55 * cyl(low) + .45 * lit(low, 3)
k = np.clip((ry - 178) / 10, 0, 1) * np.ones((1, W))
paint_tones(legs & (ry >= 178), (.7 * cyl(legs) + .3 * (lit(legl, 3) * legl + lit(legr, 3) * legr)) * (1 - k) + vl * k, SKIN[1:], .2, .97)
paint_tones(feet, vl + .04, SKIN[1:], .2, .97)
# 2) ტანი
v = .55 * cyl(torso, power=.6) + .45 * lit(torso, 5, flat=1.3)
paint_tones(torso, v, SKIN[1:], .25, .97)
paint_tones(neck, lit(neck, 2) * .85, SKIN[1:])
# 3) ტრუსი
vb = .6 * cyl(brief, power=.6) + .4 * lit(brief, 4, flat=1.2)
paint_tones(brief, vb, BRIEF, .3, .95)
band = brief & (np.arange(H)[:, None] <= Y(63))
paint_tones(band, lit(band, 2, flat=2), BAND, .3, .95)
for x in range(21, 60): px(x, 64, BRIEF[0])
# 4) ხელები (ტანის წინ): ტანზე მუქი კიდე
# მხართან ხელი და ტანი ერთი ფორმაა: ჩრდილი საერთოა, იღლიისკენ თანდათან ცალკევდება
upper = torso | arms
vu = .55 * cyl(upper, power=.6) + .45 * lit(upper, 5, flat=1.3)
ry = np.arange(H)[:, None] - OY; rx = np.abs(np.arange(W)[None, :] - OX - 40)
join = np.clip((27 - ry) / 13, 0, 1) * np.ones((1, W))
paint_tones(torso & (ry < 27) & (rx > 10), v * (1 - join * np.clip((rx - 10) / 8, 0, 1)) + vu * join * np.clip((rx - 10) / 8, 0, 1), SKIN[1:], .25, .97)
for side in (arml, armr):
    va = .65 * cyl(side) + .35 * lit(side, 3, flat=1.1)
    paint_tones(side, va * (1 - join) + vu * join, SKIN[1:], .2, .97)
paint_tones(hands, lit(hands, 2, bias=.05), SKIN[1:])
# ხელის გასწვრივ ტანზე ჩრდილი (ტანი ხელის უკანაა)
behind = (torso | brief) & ~arms & near(arms, 1) & (ry > 26)
img[behind, :3] = (img[behind, :3] * .72).astype(np.uint8)
# 5) თავი, ყურები, თმა
paint_tones(ears, lit(ears, 1, bias=-.05), SKIN[1:])
paint_tones(head, lit(head, 4, flat=1.2, bias=.08), SKIN[1:], .3, .95)
paint_tones(hair, lit(hair, 3, flat=1.1), HAIR, .25, .95)

# შიდა ხაზები (მუქი კანის ფერი): ხელი/ტანი, ფეხებს შორის, ნიკაპის ქვეშ
def line_in(mask, c):
    img[mask, :3] = c; img[mask, 3] = 255
inner = SKIN[0]
lowrow = np.arange(H)[:, None] >= Y(26)
line_in(edge_of(arml) & torso & lowrow, inner); line_in(edge_of(armr) & torso & lowrow, inner)
for a, b, c in ((19, 22, SKIN[3]), (22, 26, SKIN[2])): # იღლიის ნაკეცი ზემოთ ქრება
    line_in((edge_of(arml) | edge_of(armr)) & torso & (ry >= a) & (ry < b), c)
line_in(edge_of(legl) & legr, inner); line_in(edge_of(legr) & legl, inner)
chin = neck & np.roll(head, 1, 0) & ~head
line_in(chin, SKIN[1])
line_in(neck & np.roll(head, 2, 0) & ~head & ~chin, SKIN[2])
line_in(edge_of(hands) & arms, SKIN[3])

# ---------- დეტალები ----------
# ლავიწები, მკერდი, მუცელი, ჭიპი
for x, y in [(30, 7), (31, 7), (32, 8), (33, 8), (34, 8)]:
    px(x, y, SKIN[2]); px(80 - x, y, SKIN[3])
# კუნთები: მკერდის ქვედა კიდე და ნათელი ზედა ნაწილი, პრესის კუბები, გვერდები, ბიცეფსი
for x in range(21, 40):
    y = 27 + round(((x - 30) / 9) ** 2 * 3)
    px(x, y, SKIN[1] if 25 <= x <= 36 else SKIN[2]); px(80 - x, y, SKIN[1] if 25 <= x <= 36 else SKIN[2])
    if 24 <= x <= 37: px(x, y + 1, SKIN[3]); px(80 - x, y + 1, SKIN[2])
for x, y in [(x, y) for y in range(14, 19) for x in range(27, 35) if abs(x - 30.5) + abs(y - 16) * 1.6 < 5]: px(x, y, SKIN[5])
for y in range(13, 27): px(40, y, SKIN[2])
for y in range(31, 54): px(40, y, SKIN[2])
for yy in (36, 43, 50):
    for x in (35, 36, 37): px(x, yy, SKIN[2]); px(80 - x, yy, SKIN[2])
    for x in (35, 36, 37): px(x, yy + 2, SKIN[5])
for y in range(33, 54): px(33, y, SKIN[3]); px(47, y, SKIN[2])
for x, y in [(23, 33), (24, 34), (24, 37), (25, 38), (25, 41), (26, 42)]: px(x, y, SKIN[2]); px(80 - x, y, SKIN[1])
for x, y in [(12, 36), (13, 37), (14, 37), (15, 36), (12, 24), (13, 23)]: px(x, y, SKIN[3]); px(80 - x, y, SKIN[2])
px(40, 55, SKIN[1]); px(40, 56, SKIN[2])
# მუხლები
for s in (1, -1):
    cx = 26.2 if s == 1 else 80 - 26.2
    for dx in (-2, -1, 0, 1):
        px(int(round(cx + dx)), 141, SKIN[2])
# თითები და ფეხის თითები
for hx in (4, 6, 8):
    for yy in (93, 94, 95):
        px(hx, yy, SKIN[2]); px(80 - hx, yy, SKIN[2])
# ფეხის დეტალები: კოჭი, ტერფის თაღი, ცალკეული თითები (ცერი შიგნით, უფრო დიდი), ფრჩხილები
def both(x, y, c, d=None):
    px(x, y, c); px(80 - x, y, d or c)
for x, y in [(22, 191), (22, 190)]: both(x, y, SKIN[5], SKIN[4])
for x, y in [(22, 193), (28, 192)]: both(x, y, SKIN[2])
for x, y in [(25, 194), (25, 195), (26, 196), (26, 197), (26, 198)]: both(x, y, SKIN[5], SKIN[4])
for x, y in [(23, 197), (22, 198), (24, 198)]: both(x, y, SKIN[3], SKIN[2])
for x in range(18, 31): both(x, 199, SKIN[3], SKIN[2])
for x in range(18, 31): both(x, 200, SKIN[5], SKIN[4])
for x, y0 in [(27, 199), (24, 200), (22, 200), (19, 200)]:
    for y in range(y0, 204): both(x, y, SKIN[1])
for x in (28, 29, 25, 23, 20): both(x, 202, (252, 226, 204), SKIN[5])
# ფეხის კუნთები: ბარძაყის ხაზი, მუხლის კვირისტავი, წვივის ძვალი
for y in range(104, 122): both(27, y, SKIN[3])
for x, y in [(30, 128), (31, 129), (31, 130), (30, 131)]: both(x, y, SKIN[3])
for x, y in [(23, 136), (23, 137), (24, 138), (28, 138), (29, 137), (29, 136)]: both(x, y, SKIN[3])
for x, y in [(25, 134), (26, 134), (25, 135), (26, 135)]: both(x, y, SKIN[5], SKIN[4])
for y in range(150, 178): both(26, y, SKIN[3])

# სახე: წარბები, თვალები, ცხვირი, პირი, ლოყები
for x, y in [(30, -28), (31, -29), (32, -29), (33, -29), (34, -29), (35, -28), (32, -28), (33, -28)]:
    px(x, y, HAIR[1]); px(80 - x, y, HAIR[1])
for ex, s_ in ((33, 1), (47, -1)):
    for dx in (-1, 0, 1): px(ex + dx, -25, HAIR[0])                      # წამწამები
    px(ex - 2 * s_, -24, HAIR[1])
    px(ex - s_, -24, EYE_W); px(ex, -24, IRIS); px(ex + s_, -24, IRIS)
    px(ex - s_, -23, EYE_W); px(ex, -23, PUPIL); px(ex + s_, -23, IRIS)
    px(ex + 2 * s_, -24, EYE_W if s_ < 0 else SKIN[3]); px(ex + 2 * s_, -23, SKIN[3])
    for dx in (-1, 0, 1): px(ex + dx, -22, SKIN[3])
px(34, -24, (255, 255, 255)); px(48, -24, (255, 255, 255))   # სინათლე თვალში
for y in range(-23, -18): px(41, y, SKIN[3])
px(41, -18, SKIN[2]); px(42, -17, SKIN[3]); px(38, -17, SKIN[3]); px(39, -17, SKIN[2]); px(41, -17, SKIN[2]); px(40, -17, SKIN[3])
px(40, -19, SKIN[5]); px(40, -20, SKIN[4]); px(40, -16, SKIN[2])
for x in range(37, 44): px(x, -13, LIP[0])
px(36, -14, SKIN[2]); px(44, -14, SKIN[2])
for x in range(38, 43): px(x, -12, LIP[1])
for x in range(38, 43): px(x, -10, SKIN[3])
for cx in (31, 32, 48, 49):
    px(cx, -17, (236, 150, 128))
# ყურის შიგნით
for s in (26.6, 80 - 26.6):
    px(int(round(s)), -23, SKIN[1]); px(int(round(s)), -21, SKIN[1])
# თმის ღერები
rng = np.random.default_rng(7)
hy, hx = np.where(hair)
for y, x in zip(hy, hx):
    if rng.random() < .16 and hair[y + 1, x]:
        img[y, x, :3] = HAIR[max(0, list(map(tuple, HAIR)).index(tuple(img[y, x, :3])) - 1)] if tuple(img[y, x, :3]) in HAIR else img[y, x, :3]

# ---------- გარე კონტური ----------
body = skin_back | arms | hands | head | ears | hair | brief
out = np.zeros_like(body)
for dy, dx in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
    out |= np.roll(np.roll(body, dy, 0), dx, 1)
out &= ~body
img[out, :3] = OUTLINE; img[out, 3] = 255
# თმის და თავის/ყურის საზღვარი
line_in(edge_of(hair) & (head | ears) & ~hair & False, OUTLINE)

os.makedirs(OUT, exist_ok=True)
Image.fromarray(img, 'RGBA').save(os.path.join(OUT, 'body.png'))

# თავის ფენა: თავი, ყურები, თმა, კისრის ზედა ნაწილი — ტანსაცმლის ზემოთ იხატება (კაპიუშონი სახეს არ ფარავს)
over = head | ears | hair | (neck & (np.arange(H)[:, None] <= Y(-3)))
over |= near(over, 1) & out
top = img.copy(); top[~over] = 0
Image.fromarray(top, 'RGBA').save(os.path.join(OUT, 'head.png'))

# თვალის დახუჭვა (ცალკე ფენა, CSS-ით ციმციმებს)
bl = np.zeros_like(img)
for ex in (33, 47):
    for dx in (-1, 0, 1):
        for y, c in ((-24, SKIN[3]), (-23, SKIN[2])):
            bl[Y(y), X(ex + dx), :3] = c; bl[Y(y), X(ex + dx), 3] = 255
Image.fromarray(bl, 'RGBA').save(os.path.join(OUT, 'blink.png'))
print('ok', W, H)
