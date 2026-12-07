# თბილი ქურთუკის (ბუმბულის / პუხოვიკის) პიქსელური შაბლონი — public/clothes/jacket.png
# ჩვენი, ორიგინალური ნახატი. ფორმა აგებულია sweater.png-ის ზომაზე (იგივე მხრები და სახელოები, ოდნავ
# ფუმფულა და გრძელი), ამიტომ კაცუნაზე სვიტერის თავზე ზუსტად ჯდება. სტილი: public/clothes/STYLE.md
# გაშვება: python3 tools/draw-jacket.py   (საჭიროა numpy, Pillow)
import numpy as np
from PIL import Image
import colorsys, os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'clothes')
PX, PY = 4, 10           # sweater.png-ის (0,0) ქურთუკის ტილოზე (public/pxman.js TPL_FIT.jacket)
W, H = 81 + 2 * PX, 93 + PY
CX = 40                  # შუა ხაზი (sweater-ის კოორდინატებში)
OUTLINE = (26, 22, 37)
BASE = (219, 198, 171)

sw = np.array(Image.open(os.path.join(ROOT, 'sweater.png')).convert('RGBA'))
S = np.zeros((H, W), bool)
S[PY:PY + 86, PX:PX + 81] = sw[..., 3] > 127

def sx(x): return x + PX      # sweater x -> ტილო
def sy(y): return y + PY

# ---------- ფორმა ----------
# ტანი / სახელო: მხრის ნაკერი (25,3) -> იღლია (19,28), შემდეგ სწორად ქვემოთ (x 19 და 61)
def seam_x(y):  # მარცხენა ნაკერის x (sweater კოორდ.)
    if y >= 28: return 19
    t = max(0.0, (y - 3) / 25)
    return 25 - 6 * t ** 0.7

def dilate(m, k=1):
    o = m.copy()
    for _ in range(k):
        n = o.copy()
        n[1:] |= o[:-1]; n[:-1] |= o[1:]; n[:, 1:] |= o[:, :-1]; n[:, :-1] |= o[:, 1:]
        o = n
    return o

torso = np.zeros((H, W), bool)
sleeveL = np.zeros((H, W), bool)
sleeveR = np.zeros((H, W), bool)
for y in range(H):
    for x in range(W):
        if not S[y, x]: continue
        ys, xs = y - PY, x - PX
        l = seam_x(ys)
        if xs < l: sleeveL[y, x] = True
        elif xs > 80 - l: sleeveR[y, x] = True
        else: torso[y, x] = True

# ტანი: 1 პიქსელით ფართო, ქვემოთ თეძომდე (sweater y 92), სწორი ბოლო
torso = dilate(torso, 1)
for y in range(sy(60), sy(93)):
    hw = 22.5
    for x in range(W):
        if abs(x - sx(CX) + 0.5) <= hw: torso[y, x] = True
# სახელოები: ფუმფულა (გარე მხარეს +2, შიგნით +1), მანჟეტი y 85-მდე
def puff_sleeve(m, outward):
    d = dilate(m, 1)
    sh = np.zeros_like(d)
    if outward < 0: sh[:, :-1] = d[:, 1:]
    else: sh[:, 1:] = d[:, :-1]
    d |= sh
    # ბოლო რიგი ერთით ქვემოთ
    ys = np.where(d.any(1))[0]
    last = ys.max()
    d[last + 1] = d[last]
    return d
sleeveL = puff_sleeve(sleeveL, -1)
sleeveR = puff_sleeve(sleeveR, +1)
sleeveL &= ~torso; sleeveR &= ~torso

# საყელო (მდგომი, ელვაშესაკრავით ბოლომდე შეკრული)
collar = np.zeros((H, W), bool)
collar_in = np.zeros((H, W), bool)   # საყელოს შიგნითა (ზურგის) მხარე, ზემოდან ჩანს
for y in range(-6, 4):
    hw = 10.5 if y > -6 else 9.5
    for x in range(W):
        if abs(x - sx(CX) + 0.5) <= hw: collar[sy(y), x] = True
for y in range(-9, -5):
    hw = 8.5 if y > -9 else 7.5
    for x in range(W):
        if abs(x - sx(CX) + 0.5) <= hw: collar_in[sy(y), x] = True
torso &= ~collar; sleeveL &= ~collar; sleeveR &= ~collar
collar_in &= ~collar

# ფუმფულა კიდე: ნაკერის რიგებში გარე კიდე 1 პიქსელით შედის (ტალღოვანი სილუეტი)
T_SEAMS = [6, 15, 24, 33, 42, 51, 60, 69, 78]      # ტანის ნაკერები (sweater y)
S_SEAMS = [14, 22, 30, 38, 46, 54, 62, 70, 78]     # სახელოს ნაკერები
def notch(m, seams):
    for s in seams:
        y = sy(s)
        xs = np.where(m[y])[0]
        if len(xs) < 6: continue
        # ყოველი მონაკვეთის ორივე კიდე
        runs, st = [], xs[0]
        for a, b in zip(xs, xs[1:]):
            if b != a + 1: runs.append((st, a)); st = b
        runs.append((st, xs[-1]))
        for a, b in runs:
            if b - a < 5: continue
            for x in (a, b):  # მხოლოდ გარე კიდე (ტანის მეზობლად ხვრელი არ რჩება)
                if not (torso[y, max(0, x - 1)] or torso[y, min(W - 1, x + 1)]): m[y, x] = False
notch(sleeveL, S_SEAMS); notch(sleeveR, S_SEAMS)
# ტანის გვერდები მხოლოდ იქ, სადაც სახელოს არ ეხება
for s in T_SEAMS:
    y = sy(s)
    for side in (-1, 1):
        xs = np.where(torso[y])[0]
        if not len(xs): continue
        x = xs[0] if side < 0 else xs[-1]
        nb = x - 1 if side < 0 else x + 1
        if 0 <= nb < W and not (sleeveL[y, nb] or sleeveR[y, nb]): torso[y, x] = False

ALL = torso | sleeveL | sleeveR | collar | collar_in

# ---------- ჩრდილები (სიკაშკაშის ცვლილება ბაზისურ ფერთან) ----------
dL = np.zeros((H, W))
def baffle(t):
    # ბუმბულის ერთი „ბალიში“: ზედა ნაწილი ამობურცული და განათებული, ქვედა ჩრდილში
    bump = np.exp(-((t - 0.38) / 0.24) ** 2) * 0.07
    return bump - 0.10 * max(0.0, t - 0.6) / 0.4 - 0.04 * max(0.0, 0.15 - t) / 0.15

def seg(seams, y, top, bot):
    pts = [top] + seams + [bot]
    for a, b in zip(pts, pts[1:]):
        if a <= y < b: return a, b
    return pts[-2], pts[-1]

HEM0 = 89   # ქვედა რეზინის ზოლი 89..92
CUFF = 4    # მანჟეტის რიგები
cols_rows = {}
for y in range(H):
    ys = y - PY
    for x in range(W):
        if not ALL[y, x]: continue
        xs = x - PX
        v = 0.0
        if torso[y, x]:
            row = np.where(torso[y])[0]
            hw = (row.max() - row.min() + 1) / 2
            u = (xs - CX + 0.5) / max(hw, 1)
            if ys in T_SEAMS: v = -0.19
            elif ys >= HEM0: v = -0.05 - (0.05 if (xs % 2) else 0)   # რეზინი
            elif ys == HEM0 - 1: v = -0.21
            else:
                a, b = seg(T_SEAMS, ys, -1, HEM0 - 1)
                v = baffle((ys - a) / (b - a))
            v += -0.13 * abs(u) ** 3 - 0.035 * u        # გვერდები მუქი, სინათლე მარცხნიდან-ზემოდან
            if ys < 6: v += 0.03 * (1 - abs(u))         # მხრები ზემოდან განათებული
        elif sleeveL[y, x] or sleeveR[y, x]:
            m = sleeveL if sleeveL[y, x] else sleeveR
            row = np.where(m[y])[0]
            c = (row.max() + row.min()) / 2; hw = (row.max() - row.min() + 1) / 2
            u = (x - c) / max(hw, 1)
            last = np.where(m.any(1))[0].max()
            if y > last - CUFF: v = -0.06 - (0.06 if (x % 2) else 0)   # ქსოვილის მანჟეტი, ზოლებით
            elif y == last - CUFF: v = -0.22
            elif ys in S_SEAMS: v = -0.19
            else:
                a, b = seg(S_SEAMS, ys, 2, (last - PY) - CUFF)
                v = baffle((ys - a) / (b - a))
            # ცილინდრი: მარცხენა-ზედა სინათლე; შიდა მხარე (ტანთან) უფრო მუქი
            v += -0.12 * abs(u) ** 2.5 - 0.04 * u
            inner = (u > 0) if m is sleeveL else (u < 0)
            if inner: v -= 0.03 * abs(u)
            if m is sleeveR: v -= 0.025
        elif collar[y, x]:
            u = (xs - CX + 0.5) / 10.5
            v = 0.02 - 0.10 * abs(u) ** 3 - 0.03 * u
            if ys == 3: v -= 0.10      # საყელოს ქვედა ჩრდილი
            if ys == -6: v += 0.04     # ზედა კიდე განათებული
        elif collar_in[y, x]:
            v = -0.30                   # შიგნითა მხარე (ჩრდილში)
        dL[y, x] = v

# ელვაშესაკრავის ზოლი: შუაში, ზედა საყელოდან ბოლომდე
zip_x = sx(CX)

# ჯიბეები: ირიბი ჩაჭრილი ჯიბე ორივე მხარეს (sweater y 60..70)
pocket = []
for i in range(10):
    xl, yl = 23 + i * 0.7, 70 - i
    pocket.append((round(xl), yl))
for xs, ys in pocket:
    for mx in (xs, 80 - xs):
        x, y = sx(mx), sy(ys)
        if torso[y, x] and ys not in T_SEAMS:
            dL[y, x] = -0.32
            yy = y + 1
            if torso[yy, x]: dL[yy, x] = min(dL[yy, x], -0.15)

# ---------- ელვა გახსნილია: წინ შუაში ღიობი (გამჭვირვალე), ქვეშ ჩაცმული ჩანს ----------
# (იგივე ფორმა, რაც tools/draw-coats.py open_front-ში; ზურგიდან დახურულია: TEMPLATES.jacket.open)
gap = np.zeros((H, W), bool)
for y in range(-6, 93):
    t = (y + 6) / 98
    hw = max(2.5 + 3.0 * t, 6.5 - 0.45 * (y + 6))
    for x in range(W):
        if abs(x - sx(CX) + 0.5) <= hw: gap[sy(y), x] = True
lining = np.zeros((H, W), bool)
for y in range(H):
    xs = np.where(gap[y])[0]
    if len(xs) and ALL[y, :xs.min()].any() and ALL[y, xs.max() + 1:].any(): lining[y, xs] = True
for m in (torso, sleeveL, sleeveR, collar, collar_in): m &= ~gap
ALL &= ~gap
g1 = dilate(gap, 1) & ~gap; g2 = dilate(gap, 2) & ~gap & ~g1; g3 = dilate(gap, 3) & ~gap & ~g1 & ~g2
dL[g2] -= 0.16; dL[g3] -= 0.05

# ---------- ფერები ----------
h0, l0, s0 = colorsys.rgb_to_hls(*[c / 255 for c in BASE])
out = np.zeros((H, W, 4), np.uint8)
for y in range(H):
    for x in range(W):
        if not ALL[y, x]: continue
        l = min(0.97, max(0.2, l0 + dL[y, x]))
        s = s0 * (0.9 if dL[y, x] < -0.15 else 1)
        r, g, b = colorsys.hls_to_rgb(h0, l, s)
        out[y, x] = (round(r * 255), round(g * 255), round(b * 255), 255)

# კონტური: გარე კიდე, სახელოს/ტანის ნაკერი, საყელოს ქვედა კიდე, ელვაშესაკრავი
lab = np.zeros((H, W), np.uint8)
lab[torso] = 1; lab[sleeveL] = 2; lab[sleeveR] = 3; lab[collar] = 4; lab[collar_in] = 5
def o(y, x):
    out[y, x] = (*OUTLINE, 255)
for y in range(H):
    for x in range(W):
        if not lab[y, x]: continue
        nb = [lab[y + dy, x + dx] if 0 <= y + dy < H and 0 <= x + dx < W else 0 for dy, dx in ((0, -1), (0, 1), (-1, 0), (1, 0))]
        if 0 in nb: o(y, x); continue
        # ნაკერი ორ ნაწილს შორის: ერთ მხარეს (სახელო / საყელო ხატავს)
        if lab[y, x] in (2, 3) and 1 in nb: o(y, x)
        if lab[y, x] == 4 and (1 in nb or 2 in nb or 3 in nb) and nb[3] != 4: o(y, x)
        if lab[y, x] == 5 and 4 in nb[3:]: pass

# ღიობში ქურთუკის შიგნითა (უკანა) მხარე, alpha 250: კაცუნაზე ჩაცმისას ქრება (tools/draw-coats.py paint_lining)
ys_ = np.where(lining.any(1))[0]
for y, x in zip(*np.where(lining)):
    xs_ = np.where(lining[y])[0]
    u = (x - (xs_.min() + xs_.max()) / 2) / max(1, (xs_.max() - xs_.min()) / 2)
    t = (y - ys_.min()) / max(1, ys_.max() - ys_.min())
    l = l0 - 0.2 - 0.06 * abs(u) ** 2 - 0.05 * (1 - t) ** 3
    r, g, b = colorsys.hls_to_rgb(h0, max(0.2, l), s0 * 0.85)
    out[y, x] = (round(r * 255), round(g * 255), round(b * 255), 250)
for yy in (ys_.min(), ys_.max()):
    for x in np.where(lining[yy])[0]: o(yy, x)

# გამოუყენებელი კიდეების მოჭრა
ys, xs = np.where(out[..., 3] > 0)
print('bbox', xs.min(), ys.min(), xs.max(), ys.max(), 'size', W, H)
Image.fromarray(out).save(os.path.join(ROOT, 'jacket.png'))
Image.fromarray(out).resize((W * 6, H * 6), Image.NEAREST).save('/tmp/jacket_big.png')
