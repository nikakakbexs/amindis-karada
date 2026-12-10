# გრძელმკლავიანი ყელიანი მაისურის (ბადლონის) პიქსელური შაბლონი — public/clothes/turtleneck.png
# ჩვენი, ორიგინალური ნახატი, აგებული sweater.png-ის ფორმაზე (იგივე მხრები, სახელოები, ბოლო), ოღონდ
# მრგვალი საყელოს ნაცვლად მაღალი, ორად გადაკეცილი რეზინის ყელი. ყელი სვიტერის ტილოს ზემოთ PY პიქსელითაა,
# ამიტომ კაცუნაზე TPL_FIT.turtleneck = { y: -PY } (public/pxman.js). სტილი: public/clothes/STYLE.md
# გაშვება: python3 tools/draw-turtleneck.py   (საჭიროა numpy, Pillow)
import numpy as np
from PIL import Image
import colorsys, os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'clothes')
PY = 8                   # sweater.png-ის (0,0) ამ ტილოზე
OUTLINE = (26, 22, 37)
BASE = (219, 198, 171)
BH, BL, BS = colorsys.rgb_to_hls(*[c / 255 for c in BASE])

def shade(l):
    r, g, b = colorsys.hls_to_rgb(BH, max(0.2, min(0.95, l)), BS)
    return (round(r * 255), round(g * 255), round(b * 255), 255)

sw = np.array(Image.open(os.path.join(ROOT, 'sweater.png')).convert('RGBA'))
H, W = sw.shape[0] + PY, sw.shape[1]
out = np.zeros((H, W, 4), np.uint8)
out[PY:] = sw

def put(x, y, c):  # sweater-ის კოორდინატებში
    out[y + PY, x] = c

def light(x, y):
    p = out[y + PY, x]
    return colorsys.rgb_to_hls(*(p[:3] / 255))[1]

# 1) სვიტერის მრგვალი საყელო ქრება: ქსოვილით ვავსებთ (მეზობელი ტანის ტონი, ოდნავ ჩრდილით ყელის ქვეშ)
for y in range(0, 12):
    for x in range(27, 54):
        if y <= 2 and sw[y, x, 3] < 128:
            continue
        put(x, y, shade(0.78 - 0.025 * max(0, 6 - abs(x - 40)) / 6 - 0.02 * (x > 40)))

# 2) ყელი: x 30..50 (კაცუნას კისერი 33..47), ზემოდან y -PY, მხრებთან ოდნავ ფართოვდება
CX = 40
TOP, FOLD, BOT = -PY, -3, 8              # ზედა კიდე, გადაკეცვის კიდე, მხრის ნაკერი
def half(y):  # ნახევარსიგანე
    if y >= 6: return 11.5 + (y - 6) * 1.2
    return 11.5 if y >= FOLD else 9.5   # ზედა (შიდა) ფენა ვიწროა, გადაკეცილი ფენა ფართო
for y in range(TOP, BOT + 1):
    hw = half(y)
    for x in range(W):
        d = x - CX
        if abs(d) > hw + 0.01: continue
        edge = abs(d) > hw - 1
        u = d / hw                                   # -1..1 ცილინდრი
        l = 0.80 - 0.10 * u * u - 0.03 * max(0, u)   # შუა ნათელი, გვერდები მუქი, სინათლე მარცხნიდან
        if x % 2 == 0: l -= 0.025                    # ვერტიკალური რეზინი
        if y < FOLD:                                 # ზედა (შიდა) ფენა: უფრო მუქი, გადაკეცილის უკან
            l -= 0.05
        elif y <= FOLD + 1:                          # გადაკეცვის მომრგვალებული კიდე: ნათელი
            l += 0.06 if y == FOLD else 0.03
        elif y == 5:                                 # გადაკეცილის ქვედა კიდე
            l -= 0.04
        if y == 6: l = 0.56                                                   # ჩრდილი გადაკეცილი ფენის ქვეშ
        if y >= 7: l -= 0.04 * (y - 6)               # ყელის ძირი, მხრებთან
        put(x, y, OUTLINE + (255,) if edge and y < 6 else shade(l))
# ზედა კიდე: კონტური + ღიობის მუქი შიგნითა მხარე
for x in range(CX - 9, CX + 10):
    put(x, TOP, OUTLINE + (255,))
for x in range(CX - 6, CX + 7):
    put(x, TOP + 1, shade(0.42 + 0.02 * abs(x - CX) / 6))
# გადაკეცვის კიდე: შიდა ფენის ჩრდილი ზუსტად კიდის ზემოთ, გვერდებზე კონტური
for x in range(CX - 9, CX + 10):
    put(x, FOLD - 1, shade(0.50) if abs(x - CX) < 9 else OUTLINE + (255,))
for x in range(CX - 11, CX + 12):
    if abs(x - CX) >= 10: put(x, FOLD, OUTLINE + (255,))
# ყელის ნაკერი მხრებზე (რბილი, არა კონტური)
for x in range(W):
    d = abs(x - CX)
    if 9 <= d <= 13 and out[8 + PY, x, 3]:
        put(x, 8 if d <= 11 else 7, shade(0.50))

# გარე კონტური: ყველა გაუმჭვირვალე პიქსელი, რომელსაც გამჭვირვალე მეზობელი აქვს
a = out[..., 3] > 0
pad = np.pad(a, 1)
nb = pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:]
out[a & ~nb] = OUTLINE + (255,)

Image.fromarray(out).save(os.path.join(ROOT, 'turtleneck.png'))
print('saved', W, H)
