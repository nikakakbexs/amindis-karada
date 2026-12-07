# პიქსელური კაცუნა (ჩვენი, ორიგინალური ნახატი) — public/man/*.png
# სხეული დახატულია ტანსაცმლის შაბლონების (public/clothes) ზომაზე: 1 პიქსელი = sweater.png-ის 1 პიქსელი,
# ამიტომ ზედა ტანსაცმელი, შარვალი და სხვა ზუსტად ჯდება (ჩასაცმელი ყუთები: public/pxman.js, FIT).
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
    left = [(33, -2), (26, 3), (20, 7.5), (16.5, 12), (18, 24), (19, 36), (21, 48), (22, 58), (21, 66), (21, 74), (30, 80)]
    poly(im, left + [(40, 82)] + mirror(left)[::-1])
    return arr(im)

ARM = [(17.5, 16, 11.5), (14, 30, 9.5), (11, 48, 8.5), (8.6, 64, 7.5), (6.4, 81, 6.5)]
LEG = [(30, 72, 19), (28.6, 100, 17.5), (27.2, 124, 14.5), (26.2, 140, 12), (25.6, 154, 13.5), (25.2, 174, 11), (25.2, 193, 8)]

def arm_mask(side):
    im = canvas()
    pts = ARM if side == 'l' else [(80 - x, y, w) for x, y, w in ARM]
    limb(im, pts)
    sx = 17.5 if side == 'l' else 62.5
    ell(im, sx, 16.5, 6.0, 7.2)          # მხარი (დელტა)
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
    pts = [(22, 191), (28.5, 191), (29.5, 196), (31, 200), (31, 204), (28, 206), (19, 206), (17, 204), (18, 199), (21, 195)]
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
paint_tones(feet, lit(feet, 2, bias=.05), SKIN[1:])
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
for side in (arml, armr):
    paint_tones(side, .65 * cyl(side) + .35 * lit(side, 3, flat=1.1), SKIN[1:], .2, .97)
paint_tones(hands, lit(hands, 2, bias=.05), SKIN[1:])
# ხელის გასწვრივ ტანზე ჩრდილი (ტანი ხელის უკანაა)
behind = (torso | brief) & ~arms & near(arms, 1)
img[behind, :3] = (img[behind, :3] * .72).astype(np.uint8)
# 5) თავი, ყურები, თმა
paint_tones(ears, lit(ears, 1, bias=-.05), SKIN[1:])
paint_tones(head, lit(head, 4, flat=1.2, bias=.08), SKIN[1:], .3, .95)
paint_tones(hair, lit(hair, 3, flat=1.1), HAIR, .25, .95)

# შიდა ხაზები (მუქი კანის ფერი): ხელი/ტანი, ფეხებს შორის, ნიკაპის ქვეშ
def line_in(mask, c):
    img[mask, :3] = c; img[mask, 3] = 255
inner = SKIN[0]
lowrow = np.arange(H)[:, None] >= Y(18)
line_in(edge_of(arml) & torso & lowrow, inner); line_in(edge_of(armr) & torso & lowrow, inner)
line_in(edge_of(arml) & torso & ~lowrow, SKIN[2]); line_in(edge_of(armr) & torso & ~lowrow, SKIN[2])
line_in(edge_of(legl) & legr, inner); line_in(edge_of(legr) & legl, inner)
chin = neck & np.roll(head, 1, 0) & ~head
line_in(chin, SKIN[1])
line_in(neck & np.roll(head, 2, 0) & ~head & ~chin, SKIN[2])
line_in(edge_of(hands) & arms, SKIN[1])
line_in(edge_of(feet) & legs, SKIN[1])

# ---------- დეტალები ----------
# ლავიწები, მკერდი, მუცელი, ჭიპი
for x, y in [(30, 7), (31, 7), (32, 8), (33, 8), (34, 8)]:
    px(x, y, SKIN[2]); px(80 - x, y, SKIN[3])
for x in range(22, 38):
    y = 27 + round(((x - 30) / 8) ** 2 * 2)
    px(x, y, SKIN[2]); px(80 - x, y, SKIN[2])
for y in range(31, 54): px(40, y, SKIN[3])
for yy in (37, 44):
    for x in (37, 38, 42, 43): px(x, yy, SKIN[3])
px(40, 55, SKIN[1]); px(40, 56, SKIN[2])
# მუხლები
for s in (1, -1):
    cx = 26.2 if s == 1 else 80 - 26.2
    for dx in (-2, -1, 0, 1):
        px(int(round(cx + dx)), 141, SKIN[2])
    px(int(round(cx - 2)), 139, SKIN[3]); px(int(round(cx + 1)), 139, SKIN[3])
# თითები და ფეხის თითები
for hx in (4, 6, 8):
    for yy in (93, 94, 95):
        px(hx, yy, SKIN[2]); px(80 - hx, yy, SKIN[2])
for fx in (20, 22, 24, 26, 28):
    for yy in (204, 205):
        px(fx, yy, SKIN[2]); px(80 - fx, yy, SKIN[2])
for fx in (19, 20):
    px(fx, 200, SKIN[5])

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

# ================= 3D ტრიალისთვის (public/man3d.js) =================
# body-back.png / head-back.png: კაცუნა ზურგიდან, ოღონდ წინა ხედის კოორდინატებში (არა სარკისებურად):
# x სვეტი = სხეულის იგივე წერტილი, უბრალოდ უკანა ზედაპირი. ტრიალისას man3d.js თვითონ აბრუნებს.
# parts.png: სხეულის ნაწილები (R არხი): 1 თავი, 2 კისერი, 3 ტანი, 4/5 ხელი მარცხ./მარჯვ., 6/7 ფეხი, 8/9 ტერფი, 10 ყური
bk = np.zeros((H, W, 4), np.uint8)
def bpaint(mask, rgb):
    bk[mask, :3] = rgb; bk[mask, 3] = 255
def bpaint_tones(mask, v, pal, lo=.25, hi=.95):
    idx = tone(v, pal, lo, hi)
    for i, c in enumerate(pal):
        bpaint(mask & (idx == i), c)
def bpx(x, y, c):
    bk[Y(y), X(x), :3] = c; bk[Y(y), X(x), 3] = 255
rows = np.arange(H)[:, None]
# ზურგიდან შუქი სარკისებურად მოდის (მნახველისთვის ისევ მარცხნიდან)
bl_ = (.55, -.6)
bpaint_tones(legs, .7 * cyl(legs, light=.45) + .3 * (lit(legl, 3, light=bl_) * legl + lit(legr, 3, light=bl_) * legr), SKIN[1:], .2, .97)
bpaint_tones(feet, lit(feet, 2, light=bl_, bias=.05), SKIN[1:])
bpaint_tones(torso, .55 * cyl(torso, light=.45, power=.6) + .45 * lit(torso, 5, light=bl_, flat=1.3), SKIN[1:], .25, .97)
bpaint_tones(neck, lit(neck, 2, light=bl_) * .85, SKIN[1:])
bpaint_tones(brief, .6 * cyl(brief, light=.45, power=.6) + .4 * lit(brief, 4, light=bl_, flat=1.2), BRIEF, .3, .95)
bpaint_tones(band, lit(band, 2, light=bl_, flat=2), BAND, .3, .95)
for x in range(21, 60): bpx(x, 64, BRIEF[0])
for side in (arml, armr):
    bpaint_tones(side, .65 * cyl(side, light=.45) + .35 * lit(side, 3, light=bl_, flat=1.1), SKIN[1:], .2, .97)
bpaint_tones(hands, lit(hands, 2, light=bl_, bias=.05), SKIN[1:])
behind_b = (torso | brief) & ~arms & near(arms, 1)
bk[behind_b, :3] = (bk[behind_b, :3] * .72).astype(np.uint8)
bpaint_tones(ears, lit(ears, 1, light=bl_, bias=-.05), SKIN[1:])
bpaint_tones(head, lit(head, 4, light=bl_, flat=1.2, bias=.08), SKIN[1:], .3, .95)
# თმა ზურგიდან: მთელი თავი კეფამდე, ქვედა კიდე ოდნავ ტალღოვანი
hair_b = (head | hair) & (rows <= Y(-11))
for x in range(W):
    sx = x - OX
    if 31 <= sx <= 49 and (sx % 4 == 1):
        hair_b[Y(-10), x] = head[Y(-10), x]
bpaint_tones(hair_b, lit(hair_b, 4, light=bl_, flat=1.3, bias=.12), HAIR, .2, .95)
hy, hx = np.where(hair_b)
rng = np.random.default_rng(11)
for y, x in zip(hy, hx):
    c = tuple(bk[y, x, :3])
    if rng.random() < .07 and y + 1 < H and hair_b[y + 1, x] and c in HAIR:
        bk[y, x, :3] = HAIR[max(0, HAIR.index(c) - 1)]
# კეფის ფოსო, ხერხემალი, ბეჭები, მუხლის უკანა ნაოჭი, ხელის მტევნის ზურგი
for y in range(-9, -5): bpx(40, y, SKIN[2])
for y in range(8, 56): bpx(40, y, SKIN[2] if y % 6 else SKIN[1])
for s in (1, -1):
    for x, y in [(28, 18), (27, 19), (27, 20), (27, 21), (28, 22), (29, 23), (30, 24), (31, 25), (32, 25)]:
        bpx(x if s == 1 else 80 - x, y, SKIN[2])
    cx = 26.2 if s == 1 else 80 - 26.2
    for dx in (-2, -1, 0, 1):
        bpx(int(round(cx + dx)), 142, SKIN[2])
for x in range(23, 58): bpx(x, 66, BRIEF[1])          # საცვლის უკანა ნაკერი
for y in range(66, 84): bpx(40, y, BRIEF[0])
line_b = lambda m, c: (bk.__setitem__((m, slice(0, 3)), c), bk.__setitem__((m, 3), 255))
line_b(edge_of(arml) & torso & lowrow, inner); line_b(edge_of(armr) & torso & lowrow, inner)
line_b(edge_of(legl) & legr, inner); line_b(edge_of(legr) & legl, inner)
line_b(edge_of(hands) & arms, SKIN[1]); line_b(edge_of(feet) & legs, SKIN[1])
bk[out, :3] = OUTLINE; bk[out, 3] = 255
Image.fromarray(bk, 'RGBA').save(os.path.join(OUT, 'body-back.png'))
topb = bk.copy(); topb[~over] = 0
Image.fromarray(topb, 'RGBA').save(os.path.join(OUT, 'head-back.png'))

# ნაწილების რუკა (კონტურის პიქსელები უახლოეს ნაწილს ეკუთვნის)
lab = np.zeros((H, W), np.uint8)
for m, v in [(feet & footl, 8), (footr, 9), (legl & ~torso, 6), (legr & ~torso, 7), (torso | brief & ~(legl | legr), 3),
             (neck, 2), (head | ears | hair, 1), (arml | handl, 4), (armr | handr, 5)]:
    lab[m] = v
lab[ears & ~head & ~hair] = 10   # ყურები (ცალკე, რომ თავის გარშემო რგოლად არ გაიწელოს)
lab[(lab == 3) & (legl | legr) & (rows >= Y(80))] = 0
lab[(lab == 0) & legl & (rows >= Y(70))] = 6
lab[(lab == 0) & legr & (rows >= Y(70))] = 7
lab[(lab == 0) & brief] = 3
for _ in range(2):
    z = (lab == 0) & (out | brief | body)
    for dy, dx in [(0, 1), (0, -1), (1, 0), (-1, 0)]:
        nb = np.roll(np.roll(lab, dy, 0), dx, 1)
        fill = z & (lab == 0) & (nb > 0)
        lab[fill] = nb[fill]
pm = np.zeros((H, W, 4), np.uint8); pm[..., 0] = lab; pm[..., 3] = 255
Image.fromarray(pm, 'RGBA').save(os.path.join(OUT, 'parts.png'))
print('3d ok')
