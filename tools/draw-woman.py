# პიქსელური ქალი (ჩვენი, ორიგინალური ნახატი) — public/man/w-*.png. იგივე სტილი და ზომა, რაც კაცს აქვს (draw-man.py):
# მხრები, წელი, მუხლი და ძირი იმავე სიმაღლეზეა, სხეული კი უფრო ვიწრო; ტანსაცმელს მის ფორმაზე public/pxman.js (fitWoman) არგებს.
# აქ მხოლოდ წინა ხედია; გვერდიდან და ზურგიდან მას public/body3d.js ხატავს (იქაური ცხრილები ამ ზომებს მიჰყვება).
# გაშვება: python3 tools/draw-woman.py   (საჭიროა numpy, Pillow)
import numpy as np
from PIL import Image, ImageDraw
import os

from pixfig import *

HAIR = [(46, 24, 20), (74, 40, 30), (108, 60, 40), (142, 84, 54), (178, 114, 74)]          # წაბლისფერი
SHORTS = [(24, 30, 58), (36, 48, 92), (52, 70, 128), (72, 96, 160)]
TOP = [(150, 78, 92), (186, 106, 118), (214, 138, 146), (234, 170, 172), (246, 200, 196)]  # ვარდისფერი მაიკა
EYE_W, IRIS, IRIS2, PUPIL = (250, 248, 244), (74, 104, 70), (112, 146, 96), (22, 18, 26)
LASH = (34, 20, 22)
LIP = [(150, 52, 62), (196, 84, 90), (226, 128, 126)]
BLUSH = (242, 160, 138)

ry = np.arange(H)[:, None] - OY
rx = np.arange(W)[None, :] - OX

# ---------- ნაწილები ----------
def head_mask():
    im = canvas()
    for y in range(-40, -6):
        if y <= -23:
            t = (y + 23) / 17.0; hw = 12.4 * (1 - t * t) ** .5
        else:
            k = (y + 23) / 16.0; hw = 12.4 - 2.6 * k ** 1.5 - 6.2 * k ** 3.4      # რბილი ლოყები, პატარა ნიკაპი
        ImageDraw.Draw(im).line(P([(40 - hw + .5, y), (40 + hw - .5, y)]), fill=255)
    return arr(im)

def neck_mask():
    im = canvas()
    poly(im, [(35.4, -12), (44.6, -12), (44.6, -1), (47, 3), (33, 3), (35.4, -1)])
    return arr(im)

TORSO = [(34.6, -2), (29.4, 3.4), (25, 7.4), (22.6, 11.6), (22.6, 18), (22.8, 27), (24.6, 35), (27, 44), (26.6, 50), (23.8, 58), (21.4, 67), (20.6, 76), (30, 82)]
def torso_mask():
    im = canvas()
    poly(im, TORSO + [(40, 84)] + mirror(TORSO)[::-1])
    return arr(im)

ARM = [(21.6, 14.6, 9), (19.6, 28, 8.4), (17.8, 41, 6.8), (16, 51, 7.2), (13.8, 66, 5.8), (11.6, 80, 4.8)]
LEG = [(30.4, 74, 19), (30.2, 92, 18.2), (30.2, 104, 16.6), (30.4, 124, 13.4), (30.6, 139, 10.4), (30.4, 153, 11.8), (30.2, 172, 8.4), (30.2, 184, 6.2), (30.2, 192, 5.8)]
def side_pts(pts, side):
    return pts if side == 'l' else [(80 - x, *r) for x, *r in pts]
def arm_mask(side):
    im = canvas(); limb(im, side_pts(ARM, side))
    ell(im, 22.2 if side == 'l' else 57.8, 14.2, 4.7, 6.2)
    return arr(im)
def hand_mask(side):
    im = canvas()
    poly(im, side_pts([(9.4, 78), (13.8, 78), (14.4, 84), (13.8, 89), (12.4, 94), (10.4, 94), (9, 90), (8.6, 84)], side))
    return arr(im)
def leg_mask(side):
    im = canvas(); limb(im, side_pts(LEG, side)); return arr(im)
def foot_mask(side):
    im = canvas()
    poly(im, side_pts([(27.4, 189), (32.8, 189), (33.4, 193), (34.2, 198), (34.8, 201), (34.6, 203.2), (33.6, 204), (26.2, 204), (25, 203), (24.8, 201.4), (26, 197.5), (27, 193)], side))
    return arr(im)

# თმა: თავზე გვერდითი გასაყოფი, ორი გრძელი ტალღოვანი კულული მხრებიდან მკერდამდე ჩამოდის
PART_X = 43
def wave(y, ph): return 1.5 * np.sin((y + ph) / 4.6)
def lock_mask(side):
    m = np.zeros((H, W), bool)
    for y in range(-26, 35 if side == 'l' else 33):
        k = np.clip((y + 26) / 28, 0, 1); end = 34 if side == 'l' else 32
        cx = 14.8 + .4 * k + wave(y, 0 if side == 'l' else 4) * k          # მანძილი შუიდან
        hw = 2.7 + 1.5 * np.sin(np.pi * np.clip((y + 26) / 62, 0, 1)) + .7 * k + .5 * np.sin(y / 2.6 + 1) * k
        if y > end - 15: hw *= max(0.12, 1 - ((y - end + 15) / 15) ** 2.2)
        if y > end - 15: cx -= (y - end + 15) * .12
        s = -1 if side == 'l' else 1
        m[y + OY] |= np.abs(rx[0] - (40 + s * cx)) <= hw
    return m
def cap_mask():
    im = canvas(); ell(im, 40, -27.6, 15.6, 14.4); m = arr(im)
    for y in range(-33, -10): m[y + OY] |= (np.abs(rx[0] - 40) <= 15.8) & (np.abs(rx[0] - 40) >= 12)
    # შუბლი: გასაყოფიდან ორივე მხარეს თმა რკალად ეშვება
    for x in range(W):
        sx = x - OX; d = PART_X - sx
        if 27 <= sx <= 53:
            e = -36 + (0.34 * (d / 2.2) ** 1.6 if d > 0 else 0.42 * (-d / 2) ** 1.8)
            m[int(round(e)) + OY:, x] = False
    return m

def on(mask, y0, y1): return mask & (ry >= y0) & (ry < y1)

head = head_mask(); neck = neck_mask(); torso = torso_mask()
arml, armr, handl, handr = arm_mask('l'), arm_mask('r'), hand_mask('l'), hand_mask('r')
legl, legr, footl, footr = leg_mask('l') & (ry >= 72), leg_mask('r') & (ry >= 72), foot_mask('l'), foot_mask('r')
legl &= rx <= 39.4; legr &= rx >= 40.6
legs = legl | legr; arms = arml | armr; hands = handl | handr; feet = footl | footr
lockl, lockr, cap = lock_mask('l'), lock_mask('r'), cap_mask()
cap |= (np.abs(rx - 40) <= 15) & (np.abs(rx - 40) >= 10) & (ry >= -34) & (ry < -22) & ~head       # საფეთქელთან ნაპრალი არ რჩება
hair = cap | lockl | lockr
back = (np.abs(rx - 40) < 15) & (ry > -24) & (ry < 3) & ~head        # თმა კისრის უკან
back &= ~(neck | torso | arms) | False
face = head & ~hair

waist = 57
shorts = np.zeros((H, W), bool); im = canvas()
poly(im, [(18, waist), (62, waist), (62, 90), (40.6, 90), (40, 85), (39.4, 90), (18, 90)]); shorts = arr(im) & (torso | legs)
# მაიკა: სრტაფები, მომრგვალებული ყელი, იღლიის ამონაჭერი
im = canvas()
L = [(31.2, 0), (34.2, 0), (34.6, 6), (36.2, 9.6), (40, 11)]
A = [(31.2, 0), (29.6, 6), (27.6, 12), (24.6, 17), (21, 20), (18, waist + 1)]
poly(im, A + [(40, waist + 1)] + L[::-1]); poly(im, mirror(A) + [(40, waist + 1)] + mirror(L)[::-1])
top = arr(im) & torso & (ry < waist) & ~arms

# ---------- ფერები ----------
low = legs | feet
vl = .7 * cyl(legs) + .3 * (lit(legl, 3) * legl + lit(legr, 3) * legr)
vf = .55 * cyl(low) + .45 * lit(low, 3); k = np.clip((ry - 178) / 10, 0, 1) * np.ones((1, W))
paint(back, HAIR[0]); paint(back & (rx % 4 == 1), HAIR[1])
paint_tones(legs, vl * (1 - k) + vf * k, SKIN[1:], .15, .93)
paint_tones(feet, vf + .04, SKIN[1:], .2, .97)
vt = .6 * cyl(torso, power=.7) + .4 * lit(torso, 5, flat=1.3)
paint_tones(torso, vt, SKIN[1:], .2, .93)
paint_tones(neck, lit(neck, 2) * .92, SKIN[1:])
upper = torso | arms
vu = .55 * cyl(upper, power=.6) + .45 * lit(upper, 5, flat=1.3)
join = np.clip((22 - ry) / 12, 0, 1) * np.ones((1, W))
q = join * np.clip((np.abs(rx - 40) - 8) / 8, 0, 1)
paint_tones(torso & (ry < 22), vt * (1 - q) + vu * q, SKIN[1:], .2, .95)
for side in (arml, armr):
    va = .65 * cyl(side) + .35 * lit(side, 3, flat=1.1)
    paint_tones(side, va * (1 - join) + vu * join, SKIN[1:], .17, .94)
paint_tones(hands, lit(hands, 2, bias=.08), SKIN[1:])

# მაიკა: მკერდის ფორმა მსუბუქი ჩრდილით
gx = lambda cx, cy, sx, sy: np.exp(-(((rx - cx) / sx) ** 2 + ((ry - cy) / sy) ** 2) / 2)
bust = .16 * gx(30.4, 20, 4, 4) + .14 * gx(48.4, 20, 4, 4) - .2 * gx(33, 28.4, 5, 1.7) - .22 * gx(48, 28.4, 5, 1.7) - .1 * gx(40, 23, 1.5, 5)
folds = -.1 * gx(29, 44, 1.6, 6) - .1 * gx(50, 47, 2, 6) + .08 * gx(37, 46, 3, 7)
paint_tones(top, vt + bust + folds - .03, TOP, .3, .95)
vb = .6 * cyl(torso | legs, power=.6) + .4 * lit(shorts, 4, flat=1.2)
paint_tones(shorts, vb, SHORTS, .3, .95)

def line_in(mask, c): img[mask, :3] = c; img[mask, 3] = 255
line_in(top & (edge_of(top)) & (ry < 20), TOP[1])                                    # მაიკის კანტი
line_in(on(shorts, waist, waist + 1), SHORTS[0]); line_in(on(shorts, waist + 1, waist + 4), SHORTS[2])
line_in(on(shorts, waist + 4, waist + 5), SHORTS[1]); line_in(on(shorts, 88, 89), SHORTS[0])
behind = (torso | shorts) & ~arms & near(arms, 1) & (ry > 26)
img[behind, :3] = (img[behind, :3] * .74).astype(np.uint8)
inner = SKIN[0]
line_in((edge_of(arml) | edge_of(armr)) & torso & (ry >= 22), inner)
line_in((edge_of(arml) | edge_of(armr)) & torso & (ry >= 16) & (ry < 22), SKIN[2])
line_in((rx == 40) & (ry > 82) & (ry < 100) & (img[..., 3] > 0), inner)
line_in((rx == 40) & (ry > 74) & (ry <= 90), SHORTS[0])
chin = neck & np.roll(head, 1, 0) & ~head
line_in(chin | (neck & np.roll(head, 2, 0) & ~head), SKIN[1]); line_in(neck & np.roll(head, 4, 0) & ~head & ~np.roll(head, 2, 0), SKIN[2])
line_in(edge_of(hands) & arms, SKIN[3])

def both(x, y, c, d=None): px(x, y, c); px(80 - x, y, d or c)
for x, y in [(32, 5), (33, 5), (34, 6), (35, 6)]: both(x, y, SKIN[2] if img[Y(y), X(x), 0] > 200 and not top[Y(y), X(x)] else tuple(img[Y(y), X(x), :3]))   # ლავიწი
px(40, 5, SKIN[2]); px(40, 6, SKIN[3])
for dx in (-2, -1, 0, 1): both(30 + dx, 140, SKIN[2])
for x, y in [(29, 134), (30, 134), (29, 135), (30, 135)]: both(x, y, SKIN[5], SKIN[4])
for x, y in [(27, 137), (28, 138), (33, 137), (32, 138)]: both(x, y, SKIN[3])
for y in range(150, 174): both(31, y, SKIN[3])
for hx in (10, 12):
    for yy in (90, 91, 92, 93): both(hx, yy, SKIN[2])
for x, y in [(27, 193), (32, 192)]: both(x, y, SKIN[3], SKIN[2])
for x, y0 in [(32, 201), (30, 202), (28, 202), (26, 202)]:
    for y in range(y0, 204): both(x, y, SKIN[2])

# ---------- თავი ----------
paint_tones(head, lit(head, 4, flat=1.3, bias=.14), SKIN[1:], .3, .95)
for ex, s in ((34, 1), (46, -1)):                      # s: ცხვირისკენ
    for i, y in enumerate((-29, -30, -30, -30, -29)): px(ex + (2 - i) * s, y, HAIR[1] if i < 4 else HAIR[2])  # თხელი, აწეული წარბი
    for dx in (-2, -1, 0, 1, 2): px(ex + dx, -26, LASH)                         # ზედა წამწამები
    px(ex - 3 * s, -27, LASH); px(ex - 2 * s, -25, LASH)
    for y in (-25, -24):
        px(ex - s, y, EYE_W); px(ex + 2 * s, y, EYE_W)
    px(ex, -25, IRIS); px(ex + s, -25, IRIS); px(ex, -24, PUPIL); px(ex + s, -24, PUPIL)
    px(ex - s, -23, SKIN[3]); px(ex, -23, IRIS2); px(ex + s, -23, IRIS2); px(ex + 2 * s, -23, SKIN[3])
    px(ex, -22, SKIN[3]); px(ex + s, -22, SKIN[3]); px(ex - 2 * s, -24, SKIN[2])
    for dx in (-2, -1, 0, 1): px(ex + dx * s, -28, SKIN[4])
px(34, -25, (255, 255, 255)); px(45, -25, (255, 255, 255))
for y in (-21, -20): px(41, y, SKIN[4])
px(40, -19, SKIN[5]); px(39, -17, SKIN[2]); px(41, -17, SKIN[2]); px(40, -17, SKIN[3]); px(41, -18, SKIN[3])
# ტუჩები: ღიმილის კუთხეები ოდნავ აწეული
for x in (38, 39, 41, 42): px(x, -14, LIP[1])
px(40, -14, LIP[1]); px(37, -14, LIP[0]); px(43, -14, LIP[0]); px(36, -15, SKIN[2]); px(44, -15, SKIN[2])
for x in range(38, 43): px(x, -13, LIP[0])
for x in (39, 40, 41): px(x, -12, LIP[2])
for x in (39, 40, 41): px(x, -10, SKIN[3])
for x, y in [(30, -19), (31, -19), (32, -19), (31, -18), (48, -19), (49, -19), (50, -19), (49, -18)]: px(x, y, BLUSH if x < 40 else (228, 138, 116))

# თმა: შუქი ზემოდან მარცხნიდან, ღერები ტალღას მიჰყვება
vh = .5 * lit(hair, 4, flat=1.2) + .5 * lit(cap, 3) * cap + .5 * (lit(lockl, 2) * (lockl & ~cap) + lit(lockr, 2) * (lockr & ~cap))
vh = .45 + .55 * vh                                                                     # თმა რბილია: მუქი მხარე შავდება ნაკლებად
for s, m in ((-1, lockl), (1, lockr)):
    c = 40 + s * (14.8 + np.clip((ry + 26) / 28, 0, 1) * (.4 + wave(ry, 0 if s < 0 else 4)))
    u = rx - c
    vh = vh + np.where(m, .12 * np.cos(u * 1.5 - .6) - .1 * np.clip((u - s * -1.5) * -s / 3, 0, 1) + .07 * np.sin((ry + 3) / 4.6), 0)
ang = np.arctan2(ry + 24, rx - PART_X); rad = np.hypot(rx - PART_X, (ry + 24) * 1.0)
vh = vh + np.where(cap & ~(lockl | lockr), .07 * np.cos(rad * 1.7 + ang * 2), 0)
vh = vh + np.where(cap, .16 * np.exp(-((rad - 9.5) / 2) ** 2) * (rx < PART_X), 0)      # ბზინვარება
paint_tones(hair, vh, HAIR, .5, 1.02)
line_in(cap & (np.abs(rx - PART_X) < .6) & (ry < -36) & (ry > -42), HAIR[1])            # გასაყოფი
line_in(edge_of(hair) & head & False, HAIR[0])
rim = head & ~hair & (np.roll(hair, 1, 0) | np.roll(hair, 1, 1) | np.roll(hair, -1, 1)) & (ry < -8)
line_in(rim & (ry < -30), SKIN[2]); line_in(rim & (ry >= -30), SKIN[2])
body = torso | neck | arms | hands | legs | feet | head
line_in(edge_of(hair) & ((np.roll(body & ~hair, 1, 1)) | np.roll(body & ~hair, -1, 1) | np.roll(body & ~hair, -1, 0)) & (ry > -6), HAIR[0])

# ---------- გარე კონტური და ფენები ----------
body |= hair | back
out = np.zeros_like(body)
for dy, dx in [(1, 0), (-1, 0), (0, 1), (0, -1)]: out |= np.roll(np.roll(body, dy, 0), dx, 1)
out &= ~body
line_in(out, OUTLINE)
Image.fromarray(img, 'RGBA').save(os.path.join(OUT, 'w-body.png'))
# თავის ფენა ტანსაცმლის ზემოთ იხატება: თავი, თმა (კულულები მხრებზე), კისრის ზედა ნაწილი
over = head | hair | (back & (ry < -3)) | (neck & (ry <= -3))
over |= near(over, 1) & out
t = img.copy(); t[~over] = 0
ring = np.zeros_like(over)                                # კულულის მუქი კიდე ტანსაცმელზეც ჩანს
for dy, dx in [(1, 0), (0, 1), (0, -1)]: ring |= np.roll(np.roll(hair, dy, 0), dx, 1)
ring &= ~over & (ry > -3)
t[ring, :3] = HAIR[0]; t[ring, 3] = 255
Image.fromarray(t, 'RGBA').save(os.path.join(OUT, 'w-head.png'))
bl = np.zeros_like(img)
for ex, s in ((34, 1), (46, -1)):
    for dx in (-2, -1, 0, 1, 2):
        for y, c in ((-26, SKIN[3]), (-25, SKIN[3]), (-24, LASH if dx else LASH), (-23, SKIN[3])):
            bl[Y(y), X(ex + dx), :3] = c; bl[Y(y), X(ex + dx), 3] = 255
Image.fromarray(bl, 'RGBA').save(os.path.join(OUT, 'w-blink.png'))
print('ok', W, H)
