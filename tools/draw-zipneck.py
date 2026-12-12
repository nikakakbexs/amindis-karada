# გრძელმკლავიანი ელვიანი ყელიანი მაისურის (half-zip / zip mock neck) პიქსელური შაბლონი — public/clothes/zipneck.png
# ჩვენი, ორიგინალური ნახატი, sweater.png-ის ფორმაზე: მდგომი (არა გადაკეცილი) მაღალი ყელი, შუაში ელვა ყელის
# თავიდან მკერდამდე, ზედა ბოლოში ელვის „ენა“. ყელი სვიტერის ტილოს ზემოთ PY პიქსელითაა (TPL_FIT.zipneck y = -PY).
# გაშვება: python3 tools/draw-zipneck.py   (საჭიროა numpy, Pillow)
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

# 2) მდგომი ყელი: x 30..50 (კაცუნას კისერი 33..47), ზემოდან y -PY, მხრებთან ფართოვდება
CX = 40
TOP, BOT, ZIP_END = -PY, 8, 24           # ყელის ზედა კიდე, მხრის ნაკერი, ელვის ბოლო მკერდზე
def half(y):  # მომრგვალებული ყელი: ზედა კუთხეები მრგვალი, ძირთან რბილად ფართოვდება მხრებისკენ
    t = y - TOP
    if t == 0: return 7.5
    if t == 1: return 9.0
    if t == 2: return 9.7
    return 10.2 + 0.3 * max(0, y - 4) ** 2         # ძირთან რბილი მოხრა მხრებისკენ
for y in range(TOP, BOT + 1):
    hw = half(y)
    for x in range(W):
        d = x - CX
        if abs(d) > hw + 0.01: continue
        edge = abs(d) > hw - 1
        u = d / hw
        l = 0.80 - 0.10 * u * u - 0.03 * max(0, u)
        if y == TOP + 1: l += 0.04                   # ყელის ზედა მომრგვალებული კიდე
        if y >= 6: l -= 0.02 * (y - 5)               # ყელის ძირი
        if y <= TOP + 2: l += 0.03 * (1 - u * u)     # ზედა კიდის მრგვალი ანარეკლი
        put(x, y, OUTLINE + (255,) if edge and y < 6 else shade(l))
# ყელის ნაკერი მხრებზე
for x in range(W):
    d = abs(x - CX)
    if 10 <= d <= 14 and out[8 + PY, x, 3]:
        put(x, 6 + min(2, (d - 10) // 2), shade(0.58))   # ყელის ძირის ნაკერი, მხრისკენ ოდნავ დაბლა

# 3) ელვა: შუა სვეტი (კბილები), ორივე მხარეს ვიწრო ზოლი (ლენტი), ბოლოში პატარა ჩრდილი; ტანზე ნაკეცი ელვის გასწვრივ
for y in range(TOP + 1, ZIP_END + 1):
    put(CX, y, OUTLINE + (255,) if y % 2 else shade(0.45))   # კბილები (მუქი, ფერი არ ეცვლება)
    for s in (-1, 1):
        put(CX + s, y, shade(0.62 if (y + (s > 0)) % 2 else 0.50))
        if y > BOT: put(CX + 2 * s, y, shade(light(CX + 2 * s, y) - 0.06))   # ნაკერი ლენტის გასწვრივ
put(CX, ZIP_END + 1, shade(0.50))
for s in (-1, 0, 1):
    put(CX + s, ZIP_END + 2, shade(light(CX + s, ZIP_END + 2) - 0.07))
# ელვის „ენა“ (ლითონი): ზედა ბოლოში, ქვემოთ ჩამოკიდებული
for y in range(TOP + 1, TOP + 3):
    put(CX, y, OUTLINE + (255,))
for y in range(TOP + 3, TOP + 8):
    for x in (CX - 1, CX, CX + 1):
        put(x, y, OUTLINE + (255,))
for y in range(TOP + 4, TOP + 7):
    put(CX, y, (176, 172, 180, 255))                 # ნათელი ლითონის ანარეკლი
put(CX, TOP + 4, (214, 210, 218, 255))

# გარე კონტური: ყველა გაუმჭვირვალე პიქსელი, რომელსაც გამჭვირვალე მეზობელი აქვს
a = out[..., 3] > 0
pad = np.pad(a, 1)
nb = pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:]
out[a & ~nb] = OUTLINE + (255,)

Image.fromarray(out).save(os.path.join(ROOT, 'zipneck.png'))
print('saved', W, H)
