# ქურთუკების პიქსელური შაბლონები (ჩვენი, ორიგინალური ნახატები) — public/clothes/<ტიპი>.png
#   parka   პარკა ბეწვიანი კაპიუშონით (თეძოს ქვემოთ, ელვა + ღილებიანი ფარდა, 4 ჯიბე)
#   hooded  დაბმული (ბუმბულის) ქურთუკი კაპიუშონით და ბეწვით (თეძომდე, განიერი „ბალიშები“, ფარდიანი ჯიბეები)
#   sherpa  ჯინსის / ტყავის ქურთუკი ბეწვის სარჩულით (ბეწვის საყელო, ბეწვი სახელოების ბოლოში)
#   bomber  ბომბერი (რეზინის საყელო, მანჟეტები და ბოლო, ჯიბე სახელოზე)
#   leather ტყავის „ბაიკერი“ (ირიბი ელვა, ფართო საყელო, ქამარი, ტყავის ბზინვა)
#   coat    პალტო (მუხლამდე, საყელო-ლაცკანები, ღილები, ჯიბის ფარდები)
# ყველა აგებულია sweater.png-ის ფორმაზე (იგივე მხრები და სახელოები), ამიტომ კაცუნაზე სვიტერის თავზე ჯდება.
# ტილოზე sweater-ის (0,0) არის (PX, PY): public/pxman.js TPL_FIT-ში x = -PX, y = -PY.
# ბეწვის პიქსელებს alpha = 254 აქვს: სერვერი მათ ფერს ცალკე იღებს ფოტოდან (template.js), ბრაუზერი კი
# ფოტოს გარეშე ბეწვის ფერს ტოვებს (garments.js).
# გაშვება: python3 tools/draw-coats.py [ტიპი ...]   (საჭიროა numpy, Pillow)
import numpy as np
from PIL import Image, ImageDraw
import colorsys, os, sys

ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'clothes')
OUTLINE = (26, 22, 37)
BASE = (219, 198, 171)
FUR_BASE = (236, 224, 204)        # ბეწვის ნეიტრალური ფერი (ფოტოს გარეშე ასე ჩანს)
CX = 40

sw = np.array(Image.open(os.path.join(ROOT, 'sweater.png')).convert('RGBA'))
SW = sw[..., 3] > 127             # 86 x 81

# სვიტერის (პატრონის მიერ დამტკიცებული) ნაკეცები და ჩრდილები: სიკაშკაშის სხვაობა ბაზისურ ფერთან.
# კონტურის და მუქი ნაკერის პიქსელები უახლოესი ქსოვილის მნიშვნელობით ივსება.
def _sw_offsets():
    a = sw.astype(float) / 255
    L = np.zeros(SW.shape)
    for y in range(86):
        for x in range(81):
            L[y, x] = colorsys.rgb_to_hls(*a[y, x, :3])[1]
    l0 = colorsys.rgb_to_hls(*[c / 255 for c in BASE])[1]
    off = np.clip(L - l0, -0.16, 0.16)
    ok = SW & (L > 0.3)
    val = np.where(ok, off, 0.0)
    have = ok.copy()
    for _ in range(12):
        nv, nh = val.copy(), have.copy()
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sv = np.roll(np.roll(val, dy, 0), dx, 1); sh = np.roll(np.roll(have, dy, 0), dx, 1)
            take = ~nh & sh
            nv[take] = sv[take]; nh |= take
        val, have = nv, nh
    return val
SW_OFF = _sw_offsets()

def seam_x(y):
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

def rnd(x, y, s=0):  # განმეორებადი „შემთხვევითი“ რიცხვი 0..1
    h = (x * 374761393 + y * 668265263 + s * 2246822519) & 0xFFFFFFFF
    h = (h ^ (h >> 13)) * 1274126177 & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFF) / 65535


def lining_of(gap, occ):
    """ღიობის ის ნაწილი, რომელიც ქურთუკის შიგნითაა (მარცხნივაც და მარჯვნივაც ქსოვილია): აქ ჩანს
    ქურთუკის შიგნითა (უკანა) მხარე. alpha 250: კაცუნაზე ჩაცმისას ეს პიქსელები ქრება (ქვეშ ჩაცმული ჩანს)."""
    lin = np.zeros_like(gap)
    for y in range(gap.shape[0]):
        xs = np.where(gap[y])[0]
        if not len(xs): continue
        l, r = occ[y, :xs.min()].any(), occ[y, xs.max() + 1:].any()
        if l and r: lin[y, xs] = True
    return lin

def paint_lining(out, lin, base=BASE):
    h0, l0, s0 = colorsys.rgb_to_hls(*[c / 255 for c in base])
    ys = np.where(lin.any(1))[0]
    if not len(ys): return
    y0, y1 = ys.min(), ys.max()
    for y, x in zip(*np.where(lin)):
        xs = np.where(lin[y])[0]
        u = (x - (xs.min() + xs.max()) / 2) / max(1, (xs.max() - xs.min()) / 2)
        t = (y - y0) / max(1, y1 - y0)
        l = l0 - 0.2 - 0.06 * abs(u) ** 2 - 0.05 * (1 - t) ** 3   # ჩრდილში: კიდეებთან და კისერთან მუქი
        r, g, b = colorsys.hls_to_rgb(h0, max(0.2, l), s0 * 0.85)
        out[y, x] = (round(r * 255), round(g * 255), round(b * 255), 250)
    for x in np.where(lin[y1])[0]: out[y1, x] = (*OUTLINE, 255)   # ქვედა კიდე
    for x in np.where(lin[y0])[0]: out[y0, x] = (*OUTLINE, 255)


class Coat:
    def __init__(self, PY, hem, PX=4):
        self.PX, self.PY, self.hem = PX, PY, hem
        self.W, self.H = 81 + 2 * PX, hem + PY + 2
        self.parts = {}            # სახელი -> [mask, z, edge]
        self.dL = np.zeros((self.H, self.W))
        self.fur = np.zeros((self.H, self.W), bool)
        self.dark = np.zeros((self.H, self.W), bool)   # კონტურის ფერის დეტალები (ელვა, ღილი...)
        self.hi = {}               # (y,x) -> ფიქსირებული სიკაშკაშის ცვლილება დეტალებზე

    # sweater კოორდინატები -> ტილო
    def c(self, x, y): return x + self.PX, y + self.PY
    def empty(self): return np.zeros((self.H, self.W), bool)

    def poly(self, pts):
        im = Image.new('L', (self.W, self.H), 0)
        ImageDraw.Draw(im).polygon([self.c(x, y) for x, y in pts], fill=255)
        return np.array(im) > 127

    def rows(self, y0, y1, half, cx=CX - 0.5):  # რიგები y0..y1, ნახევარსიგანე half(y)
        m = self.empty()
        for y in range(y0, y1 + 1):
            hw = half(y)
            for X in range(self.W):
                if abs(X - self.PX - cx) <= hw: m[y + self.PY, X] = True
        return m

    def base_body(self, hem_half=22.5, torso_d=1, sleeve_out=1, cuff=85, waist=60):
        PX, PY = self.PX, self.PY
        S = np.zeros((self.H, self.W), bool)
        S[PY:PY + 86, PX:PX + 81] = SW
        torso, sl, sr = self.empty(), self.empty(), self.empty()
        for y in range(self.H):
            for x in range(self.W):
                if not S[y, x]: continue
                ys, xs = y - PY, x - PX
                l = seam_x(ys)
                (sl if xs < l else sr if xs > 80 - l else torso)[y, x] = True
        torso = dilate(torso, torso_d)
        torso[waist + PY:] = False
        # ქვემოთ ფართოვდება (ჯერ სწრაფად): გრძელი პალტო თეძოსა და შარვალს ფარავს
        half = lambda y: 22.5 + (hem_half - 22.5) * np.sqrt(max(0, (y - waist)) / max(1, self.hem - waist))
        torso |= self.rows(waist, self.hem, half)

        def sleeve(m, d):
            m = dilate(m, 1)
            if sleeve_out:
                sh = np.zeros_like(m)
                if d < 0: sh[:, :-1] = m[:, 1:]
                else: sh[:, 1:] = m[:, :-1]
                m |= sh
            ys = np.where(m.any(1))[0]
            last = ys.max()
            for y in range(last + 1, cuff + PY + 1): m[y] = m[last]
            m[cuff + PY + 1:] = False
            return m & ~torso
        self.torso, self.sl, self.sr = torso, sleeve(sl, -1), sleeve(sr, 1)
        self.add('torso', self.torso, 1, False)
        self.add('sl', self.sl, 2, True)
        self.add('sr', self.sr, 2, True)

    def add(self, name, mask, z, edge):
        self.parts[name] = [mask, z, edge]

    def labels(self):
        lab = np.full((self.H, self.W), -1)
        zmap = np.full((self.H, self.W), -1)
        names = list(self.parts)
        for i, n in enumerate(names):
            m, z, _ = self.parts[n]
            put = m & (z >= zmap)
            lab[put] = i; zmap[put] = z
        return lab, names

    # ---------- ჩრდილები ----------
    def fabric(self, shine=0.0, folds_from=None, elbow=True):
        lab, names = self.labels()
        PX, PY = self.PX, self.PY
        for name in ('torso', 'sl', 'sr'):
            m = lab == names.index(name)
            for y in range(self.H):
                xs = np.where(m[y])[0]
                if not len(xs): continue
                ys = y - PY
                if name == 'torso':
                    # ტანის სიგანე ამ რიგში (სახელოს გარეშე)
                    c0, hw = CX - 0.5 + PX, (xs.max() - xs.min() + 1) / 2
                else:
                    c0, hw = (xs.max() + xs.min()) / 2, (xs.max() - xs.min() + 1) / 2
                for x in xs:
                    u = max(-1.0, min(1.0, (x - c0) / max(hw, 1)))
                    xs_ = x - PX
                    # სვიტერის ნაკეცები (y 5..76), ქვემოთ ბოლო რიგი გრძელდება
                    swv = None
                    if 5 <= ys and not (name == 'torso' and ys < 10 and abs(xs_ - CX) < 15):
                        yy = min(ys, 76)
                        # ფუმფულა სახელოები სვიტერისაზე განიერია: სვეტს სახელოს ცენტრის მიმართ ვკუმშავთ
                        sx_ = xs_ if name == 'torso' else round((c0 - PX) + (xs_ - (c0 - PX)) * 0.85)
                        if 0 <= sx_ < 81: swv = SW_OFF[yy, sx_] * (1 if ys <= 76 else max(0.3, 1 - (ys - 76) / 30))
                    if name == 'torso':
                        v = -0.13 * abs(u) ** 3 - 0.035 * u
                        if swv is not None: v = 0.5 * v + swv
                        if ys < 8: v += 0.03 * (1 - abs(u))
                        if folds_from is not None and ys > folds_from:
                            k = min(1, (ys - folds_from) / 18)
                            v += 0.04 * k * np.sin((x - PX - CX) / 3.3 + 0.7)
                        v += shine * 0.13 * np.exp(-((u + 0.55) / 0.13) ** 2) + shine * 0.06 * np.exp(-((u - 0.45) / 0.1) ** 2)
                    else:
                        v = -0.12 * abs(u) ** 2.5 - 0.04 * u
                        if swv is not None: v = 0.5 * v + swv
                        inner = (u > 0) if name == 'sl' else (u < 0)
                        if inner: v -= 0.03 * abs(u)
                        if name == 'sr': v -= 0.025
                        if ys < 12: v += 0.03
                        v += shine * 0.14 * np.exp(-((u + 0.3) / 0.16) ** 2)
                        # იდაყვის ნაკეცები
                        if elbow and swv is None and 46 <= ys <= 58 and (ys - 46) % 4 == 0 and -0.3 < u < 0.7 and rnd(x, y) > 0.25:
                            v -= 0.09
                        elif elbow and swv is None and 46 <= ys <= 58 and (ys - 46) % 4 == 1 and -0.3 < u < 0.7:
                            v += 0.03
                    self.dL[y, x] = v

    def set(self, x, y, v=None, dark=False, add=False):  # sweater კოორდ.
        X, Y = self.c(round(x), round(y))
        if not (0 <= X < self.W and 0 <= Y < self.H): return
        if dark: self.dark[Y, X] = True
        elif add: self.dL[Y, X] += v
        else: self.dL[Y, X] = v

    def line(self, pts, v=-0.22, dark=False, width=1):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
            for i in range(n + 1):
                t = i / n
                x, y = round(x0 + (x1 - x0) * t), round(y0 + (y1 - y0) * t)
                for k in range(width): self.set(x + k, y, v, dark)

    def button(self, x, y, r=1):
        for dx in range(-r, r + 1):
            for dy in range(-r, r + 1):
                if r > 1 and abs(dx) == r and abs(dy) == r: continue
                self.set(x + dx, y + dy, dark=True)
        if r >= 1: self.hi[self.c(x - (1 if r > 1 else 0), y - (1 if r > 1 else 0))[::-1]] = 0.12

    def furify(self, mask, seed=1, jag=True):
        """mask: ბეწვის არე (ტილოზე). ბეწვის ტექსტურა და დაკბილული კიდე."""
        m = mask.copy()
        if jag:
            edge = m & ~(dilate(~m, 1) ^ ~m)
            occ = self.empty()
            for n in self.parts.values(): occ |= n[0]
            for y in range(self.H):
                for x in range(self.W):
                    if not m[y, x]: continue
                    nb = [(y + dy, x + dx) for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0))]
                    out = [p for p in nb if 0 <= p[0] < self.H and 0 <= p[1] < self.W and not m[p] and not occ[p]]
                    if out and rnd(x, y, seed) < 0.3: m[y, x] = False                      # ჩაჭრილი
                    elif out and rnd(x, y, seed + 7) < 0.25:                              # ამოშვერილი ბეწვი
                        p = out[int(rnd(x, y, seed + 3) * len(out)) % len(out)]
                        m[p] = True
        for y in range(self.H):
            for x in range(self.W):
                if not m[y, x]: continue
                r = rnd(x // 2 + (y % 2), y // 2, seed)
                self.dL[y, x] = 0.02 + 0.13 * (r - 0.5) + (0.03 if rnd(x, y, seed + 1) > 0.7 else 0)
        self.fur |= m
        return m

    def open_front(self, ytop):
        """ელვა/ღილები გახსნილია: წინ შუაში ღიობი (გამჭვირვალე), რომ ქვეშ ჩაცმული ჩანდეს.
        ზემოთ (საყელოსთან) ფართოა, შუაში ვიწრო, ქვემოთ ოდნავ შორდება. ზურგიდან დახურულია (TEMPLATES.open)."""
        gap = self.empty()
        for y in range(ytop, self.hem + 1):
            t = (y - ytop) / max(1, self.hem - ytop)
            hw = max(2.5 + 3.0 * t, 6.5 - 0.45 * (y - ytop))
            for X in range(self.W):
                if abs(X - self.PX - (CX - 0.5)) <= hw: gap[y + self.PY, X] = True
        occ = self.empty()
        for n in self.parts.values(): occ |= n[0]
        for n in self.parts.values(): n[0] &= ~gap
        self.lining = lining_of(gap, occ & ~gap)
        self.fur &= ~gap; self.dark &= ~gap
        # შიგნითა სარჩულის ჩრდილი კიდესთან (კიდე თვითონ კონტური ხდება)
        g1 = dilate(gap, 1) & ~gap; g2 = dilate(gap, 2) & ~gap & ~g1; g3 = dilate(gap, 3) & ~gap & ~g1 & ~g2
        self.dL[g2 & ~self.fur] -= 0.16; self.dL[g3 & ~self.fur] -= 0.05
        return gap

    def render(self, path, edges_extra=None):
        lab, names = self.labels()
        H, W = self.H, self.W
        h0, l0, s0 = colorsys.rgb_to_hls(*[c / 255 for c in BASE])
        fh, fl, fs = colorsys.rgb_to_hls(*[c / 255 for c in FUR_BASE])
        out = np.zeros((H, W, 4), np.uint8)
        for y in range(H):
            for x in range(W):
                if lab[y, x] < 0: continue
                if self.fur[y, x]:
                    l = min(0.97, max(0.2, fl + self.dL[y, x])); hh, ss = fh, fs
                else:
                    l = min(0.97, max(0.2, l0 + self.dL[y, x] + self.hi.get((y, x), 0))); hh, ss = h0, s0 * (0.9 if self.dL[y, x] < -0.15 else 1)
                r, g, b = colorsys.hls_to_rgb(hh, l, ss)
                out[y, x] = (round(r * 255), round(g * 255), round(b * 255), 254 if self.fur[y, x] else 255)
        zs = {i: self.parts[n][1] for i, n in enumerate(names)}
        ed = {i: self.parts[n][2] for i, n in enumerate(names)}
        for y in range(H):
            for x in range(W):
                L = lab[y, x]
                if L < 0: continue
                nb = [lab[y + dy, x + dx] if 0 <= y + dy < H and 0 <= x + dx < W else -1 for dy, dx in ((0, -1), (0, 1), (-1, 0), (1, 0))]
                if -1 in nb or (ed[L] and any(n >= 0 and n != L and zs[n] < zs[L] for n in nb)) \
                        or (ed[L] and any(n >= 0 and n != L and zs[n] == zs[L] and n < L for n in nb)):
                    out[y, x] = (*OUTLINE, 255)
        for y, x in zip(*np.where(self.dark & (lab >= 0))):
            out[y, x] = (*OUTLINE, 255)
        for (y, x), v in self.hi.items():
            if lab[y, x] >= 0 and self.dark[y, x]:
                out[y, x] = (118, 110, 126, 255)   # ღილის / ლითონის ანარეკლი
        if getattr(self, 'lining', None) is not None: paint_lining(out, self.lining & (lab < 0))
        Image.fromarray(out).save(path)
        print(os.path.basename(path), W, H, 'PX', self.PX, 'PY', self.PY)
        return out


def mirror_pts(pts): return [(80 - x, y) for x, y in pts]


# ================= პარკა =================
def parka():
    k = Coat(PY=21, hem=116)
    k.base_body(hem_half=27.5, cuff=85)
    # კაპიუშონი (ზურგს უკან, თავის გარშემო) და ბეწვის რგოლი
    hood = k.empty()
    for y in range(-21, 6):
        t = (y + 7) / 14
        hw = 18.5 * np.sqrt(max(0, 1 - t * t)) if y < -7 else 18.5 - (y + 7) * 0.25
        for X in range(k.W):
            if abs(X - k.PX - (CX - 0.5)) <= hw: hood[y + k.PY, X] = True
    k.add('hood', hood, 0, True)
    ring_o, ring_i = k.empty(), k.empty()
    for y in range(k.H):
        for X in range(k.W):
            dx, dy = X - k.PX - (CX - 0.5), y - k.PY + 8
            if (dx / 16.5) ** 2 + (dy / 12.5) ** 2 <= 1: ring_o[y, X] = True
            if (dx / 9.5) ** 2 + (dy / 6.8) ** 2 <= 1: ring_i[y, X] = True
    inside = ring_i & hood
    k.add('hood_in', inside, 0.5, False)
    # საყელო
    collar = k.rows(-2, 4, lambda y: 9.5 if y > -2 else 8.5)
    k.add('collar', collar, 3, True)
    k.fabric(folds_from=86)
    for y, x in zip(*np.where(hood)):
        dx = (x - k.PX - CX + 0.5) / 18.5
        k.dL[y, x] = -0.06 - 0.12 * abs(dx) ** 2 - 0.03 * dx
    for y, x in zip(*np.where(inside)): k.dL[y, x] = -0.36 + 0.06 * ((y - k.PY + 16) / 10)
    fur = (ring_o & ~ring_i & hood) | (ring_o & ~ring_i & dilate(hood, 1) & ~collar)
    fur &= ~collar
    k.add('fur', fur, 0.7, False)
    k.furify(fur, seed=3)
    for y, x in zip(*np.where(collar)):
        u = (x - k.PX - CX + 0.5) / 9.5
        k.dL[y, x] = 0.02 - 0.1 * abs(u) ** 3 - 0.03 * u - (0.1 if y - k.PY == 4 else 0)
    # ელვა + ღილებიანი ფარდა
    for y in range(12, 112, 13): k.button(47, y, 0)   # ფარდის ღილები (გახსნილი)
    # მკერდის ჯიბეები ფარდით
    for m in (lambda p: p, mirror_pts):
        flap = m([(24, 22), (34, 22), (34, 26), (24, 26)])
        k.line(flap + [flap[0]], v=-0.24)
        for x in range(25, 34):
            k.set(*m([(x, 23)])[0], 0.05, add=True); k.set(*m([(x, 27)])[0], -0.1, add=True)
        k.line(m([(24, 27), (24, 33), (34, 33), (34, 27)]), v=-0.2)
        k.button(*m([(29, 25)])[0], 0)
        # ქვედა დიდი ჯიბეები
        k.line(m([(21, 76), (35, 76), (35, 81), (21, 81), (21, 76)]), v=-0.24)
        for x in range(22, 35):
            k.set(*m([(x, 77)])[0], 0.05, add=True); k.set(*m([(x, 82)])[0], -0.12, add=True)
        k.line(m([(21, 82), (21, 98), (35, 98), (35, 82)]), v=-0.2)
        k.button(*m([(28, 80)])[0], 0)
    # წელის ზონარი
    for x in range(17, 64):
        k.set(x, 58, -0.12, add=True); k.set(x, 59, 0.03, add=True)
    # მანჟეტი
    cuff_band(k, 81)
    # ბოლოს ზონარი
    for x in range(8, 74): k.set(x, 113, -0.14, add=True)
    k.open_front(-2)
    k.render(os.path.join(ROOT, 'parka.png'))


# ================= კაპიუშონიანი დაბმული ქურთუკი =================
# ზამთრის ქურთუკი თეძომდე: კაპიუშონი ბეწვით (შიგნითაც ბეწვია), განიერი ჰორიზონტალური „ბალიშები“, დიდი ფარდიანი
# ჯიბეები, მკერდზე ვერტიკალური ელვა, ღილებიანი ფარდა ელვის გასწვრივ. ბეწვი თუ არ აქვს, იგივე ადგილი ქსოვილია.
def hooded():
    k = Coat(PY=21, hem=97)
    k.base_body(hem_half=25, cuff=85)
    hood = k.empty()
    for y in range(-21, 6):
        t = (y + 7) / 14
        hw = 18.5 * np.sqrt(max(0, 1 - t * t)) if y < -7 else 18.5 - (y + 7) * 0.25
        for X in range(k.W):
            if abs(X - k.PX - (CX - 0.5)) <= hw: hood[y + k.PY, X] = True
    k.add('hood', hood, 0, True)
    ring_o, ring_i = k.empty(), k.empty()
    for y in range(k.H):
        for X in range(k.W):
            dx, dy = X - k.PX - (CX - 0.5), y - k.PY + 8
            if (dx / 16.5) ** 2 + (dy / 12.5) ** 2 <= 1: ring_o[y, X] = True
            if (dx / 9.5) ** 2 + (dy / 6.8) ** 2 <= 1: ring_i[y, X] = True
    inside = ring_i & hood
    k.add('hood_in', inside, 0.5, False)
    collar = k.rows(-2, 4, lambda y: 9.5 if y > -2 else 8.5)
    k.add('collar', collar, 3, True)
    k.fabric(elbow=False)
    # „ბალიშები“: ტანი და სახელოები განიერი რიგებით, ზედა მხარი გლუვია
    lab, names = k.labels()
    for name, seams in (('torso', [20, 33, 46, 59, 72, 85]), ('sl', [24, 37, 50, 63, 76]), ('sr', [24, 37, 50, 63, 76])):
        for y, x in zip(*np.where(lab == names.index(name))):
            ys = y - k.PY
            prev = max([s for s in seams if s <= ys], default=None)
            nxt = min([s for s in seams if s > ys], default=None)
            k.dL[y, x] *= 0.75
            if ys in seams: k.dL[y, x] -= 0.15
            elif prev is not None:
                t = (ys - prev) / ((nxt or prev + 13) - prev)
                k.dL[y, x] += 0.055 * np.exp(-((t - 0.35) / 0.22) ** 2) - 0.07 * max(0.0, t - 0.65) / 0.35
            elif nxt - ys <= 2: k.dL[y, x] -= 0.05
    for y, x in zip(*np.where(hood)):
        dx = (x - k.PX - CX + 0.5) / 18.5
        k.dL[y, x] = -0.06 - 0.12 * abs(dx) ** 2 - 0.03 * dx
    fur = ((ring_o & (hood | dilate(hood, 1))) | inside) & ~collar
    k.add('fur', fur & ~ring_i, 0.7, False)
    k.furify(fur, seed=3)
    for y, x in zip(*np.where(inside & ~collar)):   # კაპიუშონის შიგნითა ბეწვი ჩრდილშია
        k.dL[y, x] -= 0.15 - 0.08 * (y - k.PY + 15) / 12
    for y, x in zip(*np.where(collar)):
        u = (x - k.PX - CX + 0.5) / 9.5
        k.dL[y, x] = 0.02 - 0.1 * abs(u) ** 3 - 0.03 * u - (0.1 if y - k.PY == 4 else 0)
    # ღილებიანი ფარდა ელვის გასწვრივ
    k.line([(49, 8), (50, 96)], v=-0.15)
    for y in range(12, 94, 14): k.button(48, y, 0)
    # მკერდის ვერტიკალური ელვა (ერთ მხარეს)
    k.line([(56, 24), (55, 37)], dark=True)
    k.line([(57, 24), (56, 37)], v=0.05)
    # დიდი ჯიბეები ფარდით
    for m in (lambda p: p, mirror_pts):
        lo, hi = 20, 33
        for x in range(lo, hi + 1):
            for y in range(63, 86):
                k.set(*m([(x, y)])[0], 0.0 - 0.02 * ((y - 63) / 20))     # ჯიბე ზემოდან ადევს, „ბალიშის“ ნაკერი ფარავს
            k.set(*m([(x, 64)])[0], 0.05)
            k.set(*m([(x, 71)])[0], -0.13)
        k.line(m([(lo, 63), (hi, 63), (hi, 70), (lo, 70), (lo, 63)]), v=-0.28)
        k.line(m([(lo, 71), (lo, 85), (hi, 85), (hi, 71)]), v=-0.22)
        k.button(*m([(26, 68)])[0], 0)
    cuff_band(k, 81)
    for x in range(8, 74): k.set(x, 94, -0.14, add=True)
    k.open_front(-2)
    k.render(os.path.join(ROOT, 'hooded.png'))


def cuff_band(k, y0, rib=False):
    for name in ('sl', 'sr'):
        m = k.parts[name][0]
        for y in range(y0 + k.PY, k.H):
            for x in np.where(m[y])[0]:
                if y == y0 + k.PY: k.dL[y, x] = -0.22
                elif rib: k.dL[y, x] = -0.05 - (0.06 if x % 2 else 0)
                else: k.dL[y, x] += -0.03


# ================= ბეწვის სარჩულიანი (ჯინსის) ქურთუკი =================
def sherpa():
    k = Coat(PY=7, hem=86)
    k.base_body(hem_half=23, cuff=86)
    k.fabric()
    # ბეწვის საყელო: ზურგის ზოლი + ორი წვეტიანი ფრთა მკერდზე
    back = k.rows(-6, 0, lambda y: 11.5 if y > -6 else 10)
    wing = k.poly([(40, -1), (30, -3), (22, 4), (20, 9), (25, 17), (33, 12), (39, 4)])
    wing |= k.poly(mirror_pts([(40, -1), (30, -3), (22, 4), (20, 9), (25, 17), (33, 12), (39, 4)]))
    k.add('collar', back | wing, 3, True)
    k.furify(back | wing, seed=5, jag=False)
    for y, x in zip(*np.where(back & ~wing)): k.dL[y, x] -= 0.08
    # ბეწვი სახელოების ბოლოში (შიგნიდან ამოჩანს)
    furc = k.empty()
    for name in ('sl', 'sr'):
        m = k.parts[name][0]
        last = np.where(m.any(1))[0].max()
        for y in (last - 2, last - 1, last):
            furc[y] |= m[y]
        furc[last + 1] |= m[last] & (np.array([rnd(x, last, 9) for x in range(k.W)]) < 0.5)
    k.add('furc', furc, 2.5, False)
    k.furify(furc, seed=9, jag=False)
    # მანჟეტი ღილით
    for name, bx in (('sl', 6), ('sr', 74)):
        m = k.parts[name][0]
        last = np.where(m.any(1))[0].max() - 2
        for y in range(last - 4, last + 1):
            for x in np.where(m[y])[0]:
                k.dL[y, x] = (-0.22 if y == last - 4 else -0.04 + k.dL[y, x] * 0.5)
        k.button(bx - k.PX + (1 if name == 'sl' else -1), last - 2 - k.PY, 0)
    # ღილების ზოლი შუაში
    for y in (22, 36, 50, 64, 76): k.button(48, y, 1)   # ღილები მარჯვენა ფარდაზე (გახსნილი)
    # მხრის ნაკერი (კოკეტა) და ვერტიკალური ნაკერები
    for m in (lambda p: p, mirror_pts):
        k.line(m([(17, 16), (28, 19), (36, 18)]), v=-0.18)
        # მკერდის ჯიბე წვეტიანი ფარდით
        k.line(m([(24, 22), (34, 22), (34, 25), (29, 28), (24, 25), (24, 22)]), v=-0.24)
        for x in range(25, 34): k.set(*m([(x, 23)])[0], 0.05, add=True)
        for x in range(25, 34): k.set(*m([(x, 26 + (0 if abs(x - 29) > 2 else 1))])[0], -0.08, add=True)
        k.button(*m([(29, 26)])[0], 0)
        k.line(m([(24, 26), (24, 34), (34, 34), (34, 26)]), v=-0.16)
        k.line(m([(29, 35), (30, 79)]), v=-0.16)
        k.line(m([(19, 46), (24, 68)]), v=-0.2)   # გვერდითი ჯიბე
        for y in range(47, 68): k.set(*m([(20 + (y - 46) * 5 / 22 + 1, y)])[0], -0.08, add=True)
    # ქვედა ზოლი
    for x in range(10, 72):
        k.set(x, 80, -0.22); k.set(x, 81, 0.03, add=True)
    k.button(25, 83, 0); k.button(55, 83, 0)
    k.open_front(0)
    k.render(os.path.join(ROOT, 'sherpa.png'))


# ================= ბომბერი =================
def bomber():
    k = Coat(PY=6, hem=85)
    k.base_body(hem_half=24, cuff=85, torso_d=1)
    # ქვედა რეზინი ვიწროა (ქსოვილი ზემოთ ოდნავ „ბერავს“)
    band = k.rows(78, 85, lambda y: 21.5)
    t = k.parts['torso'][0]
    t[78 + k.PY:] = False
    k.add('band', band, 1.5, True)
    collar = k.rows(-2, 3, lambda y: 10.5 if y > -2 else 9.5)
    k.add('collar', collar, 3, True)
    k.fabric(elbow=True)
    for y, x in zip(*np.where(band | collar)):
        k.dL[y, x] = -0.03 - (0.07 if x % 2 else 0) - (0.05 if (y - k.PY) in (-2, 78) else 0)
    # ტანის ბოლოს „გაბერვა“ რეზინის ზემოთ
    for x in range(14, 67):
        for y, v in ((75, 0.02), (76, -0.06), (77, -0.12)): k.set(x, y, v, add=True)
    # სახელოების რეზინი (ვიწრო)
    for name in ('sl', 'sr'):
        m = k.parts[name][0]
        for y in range(78 + k.PY, 86 + k.PY):
            xs = np.where(m[y])[0]
            if not len(xs): continue
            m[y, xs.min()] = False; m[y, xs.max()] = False
    k.parts['sl'][0][78 + k.PY - 1] |= False
    cuff_band(k, 78, rib=True)
    # ელვა

    # ჯიბე სახელოზე (მარცხენა ხელი)
    k.line([(66, 18), (72, 18), (72, 28), (66, 28), (66, 18)], v=-0.24)
    k.line([(67, 19), (71, 19)], dark=True)
    for y in range(20, 28): k.set(68, y, -0.08, add=True); k.set(70, y, -0.08, add=True)
    # ირიბი ჯიბეები
    for m in (lambda p: p, mirror_pts):
        k.line(m([(22, 70), (28, 56)]), v=-0.3)
        k.line(m([(23, 70), (29, 56)]), v=-0.12)
    k.open_front(-2)
    k.render(os.path.join(ROOT, 'bomber.png'))


# ================= ტყავის ბაიკერი =================
def leather():
    k = Coat(PY=6, hem=84)
    k.base_body(hem_half=22.5, cuff=85, sleeve_out=0)
    collar = k.rows(-4, 2, lambda y: 11 if y > -4 else 10)
    k.add('collar', collar, 2.5, True)
    lapL = [(38, 0), (28, -1), (21, 6), (24, 12), (22, 16), (31, 30), (37, 22), (40, 8)]
    lapR = [(42, 2), (52, -1), (59, 6), (56, 12), (58, 16), (52, 26), (47, 20)]
    k.add('lapL', k.poly(lapL), 3, True)
    k.add('lapR', k.poly(lapR), 3, True)
    k.fabric(shine=1.0)
    for y, x in zip(*np.where(collar)): k.dL[y, x] = -0.12
    for nm in ('lapL', 'lapR'):
        for y, x in zip(*np.where(k.parts[nm][0])):
            u = (x - k.PX - CX) / 20
            k.dL[y, x] = 0.04 - 0.05 * abs(u)
    # ლაცკანის ღილები
    k.button(25, 13, 0); k.button(55, 13, 0)
    # ირიბი ელვა: მარცხენა მხრიდან წელამდე, მერე სწორად

    # ჯიბეები ელვით
    k.line([(51, 30), (58, 24)], dark=True)
    for m in (lambda p: p, mirror_pts):
        k.line(m([(22, 52), (29, 66)]), dark=True)
    # ქამარი ბალთით
    for x in range(10, 72):
        k.set(x, 77, -0.24); k.set(x, 78, 0.02, add=True); k.set(x, 80, -0.08, add=True); k.set(x, 81, -0.24)
    for y in range(76, 83):
        for x in (20, 25): k.set(x, y, dark=True)
    for x in range(20, 26): k.set(x, 76, dark=True); k.set(x, 82, dark=True)
    k.hi[k.c(21, 77)[::-1]] = 0.1
    # სახელოს ელვები
    for name, x in (('sl', 4), ('sr', 76)):
        k.line([(x, 78), (x, 85)], dark=True)
    cuff_band(k, 82)
    k.open_front(1)
    k.render(os.path.join(ROOT, 'leather.png'))


# ================= პალტო =================
def coat():
    k = Coat(PY=8, hem=138)
    k.base_body(hem_half=28.5, cuff=86, sleeve_out=0)
    collar = k.rows(-6, -1, lambda y: 11.5 if y > -6 else 10.5)
    k.add('collar', collar, 2.5, True)
    lapL = [(36, -2), (29, -4), (23, 2), (25, 7), (22, 9), (34, 36), (40, 36)]
    k.add('lapL', k.poly(lapL), 3, True)
    k.add('lapR', k.poly(mirror_pts(lapL)), 3, True)
    # V: საყელოს შიგნით გამჭვირვალე (ქვედა ტანსაცმელი ჩანს)
    vee = k.poly([(36, -2), (44, -2), (40, 35)]) & ~k.parts['lapL'][0] & ~k.parts['lapR'][0]
    k.fabric(folds_from=92)
    for y, x in zip(*np.where(collar)): k.dL[y, x] = -0.1
    for nm in ('lapL', 'lapR'):
        for y, x in zip(*np.where(k.parts[nm][0])):
            u = (x - k.PX - CX) / 20
            k.dL[y, x] = 0.03 - 0.06 * abs(u) - 0.02 * u
    # შესაკრავის კიდე და ღილები
    for y in (46, 62, 78): k.button(31, y, 1)   # ღილები (გახსნილი პალტო)
    # ჯიბის ფარდები და მკერდის ჯიბე
    for m in (lambda p: p, mirror_pts):
        k.line(m([(20, 92), (33, 92), (33, 97), (20, 97), (20, 92)]), v=-0.24)
        for x in range(21, 33):
            k.set(*m([(x, 93)])[0], 0.04, add=True); k.set(*m([(x, 98)])[0], -0.1, add=True)
    k.line([(49, 34), (57, 33)], v=-0.28)
    # მანჟეტის ნაკერი
    for name in ('sl', 'sr'):
        m = k.parts[name][0]
        for x in np.where(m[80 + k.PY])[0]: k.dL[80 + k.PY, x] = -0.18
    k.button(5, 84, 0); k.button(75, 84, 0)
    for nm in ('torso',):
        k.parts[nm][0] &= ~vee
    # უკანა საყელო V-ში (ზურგის შიგნით) არ ჩანს: V გამჭვირვალეა
    k.open_front(-2)
    k.render(os.path.join(ROOT, 'coat.png'))

# ================= მოსაცმელი =================
# მსუბუქი ელვიანი მოსაცმელი (ზიპკა / სპორტული / ფლისი): თხელი ქსოვილი, არა ბუმბულიანი. დაბალი მდგარი საყელო,
# ელვის ორი ზოლი კბილებით გახსნილ კიდეებზე, ირიბი ჯიბეები ელვით, რეზინის მანჟეტები და ბოლო, მხრის ნაკერი.
def zipup():
    k = Coat(PY=5, hem=84)
    k.base_body(hem_half=22.5, cuff=84, torso_d=0, sleeve_out=0)
    band = k.rows(79, 84, lambda y: 22)
    k.parts['torso'][0][79 + k.PY:] = False
    k.add('band', band, 1.5, True)
    # დაბალი მდგარი საყელო, ზემოთ მომრგვალებული
    collar = k.rows(-5, 2, lambda y: 9.5 if y > -4 else (8.5 if y == -4 else 7.5))
    k.add('collar', collar, 3, True)
    k.fabric(elbow=True)
    for y, x in zip(*np.where(collar)):
        yy = y - k.PY
        k.dL[y, x] = 0.04 - (0.05 if x % 2 else 0) - (0.06 if yy >= 1 else 0)
    for y, x in zip(*np.where(band)):
        k.dL[y, x] = -0.02 - (0.06 if x % 2 else 0)
    # მხრის ნაკერი (რაგლანის მსგავსი ზოლი)
    for m in (lambda p: p, mirror_pts):
        k.line(m([(15, 15), (26, 8), (31, 3)]), v=-0.17)
        # ირიბი ჯიბე პატარა ელვით
        k.line(m([(20, 72), (25, 57)]), v=-0.3)
        k.line(m([(21, 72), (26, 57)]), v=0.04, )
        k.set(*m([(25, 59)])[0], dark=True)
    # ტანის ბოლოს მსუბუქი „გაბერვა“ რეზინის ზემოთ
    for x in range(14, 67):
        for y, v in ((77, -0.04), (78, -0.1)): k.set(x, y, v, add=True)
    cuff_band(k, 79, rib=True)
    gap = k.open_front(-5)
    # ელვის ზოლები ღიობის ორივე კიდეზე: კბილები ორ პიქსელში ერთხელ, ზემოთ საყელოზეც
    for y in range(k.H):
        xs = np.where(gap[y])[0]
        if not len(xs): continue
        yy = y - k.PY
        for X, d in ((xs.min() - 2, 1), (xs.max() + 2, -1)):
            k.dL[y, X] = -0.16
            if yy % 2 == 0: k.dark[y, X] = True
            else: k.hi[(y, X)] = 0.0; k.dL[y, X] = 0.06
    # ელვის „ძაღლი“ (სახელური) მარჯვენა კიდის ბოლოში
    ys = np.where(gap.any(1))[0]
    yb = ys.max() - 3
    xr = np.where(gap[yb])[0].max() + 2
    for dy in range(0, 4):
        k.dark[yb - dy, xr] = True
    k.hi[(yb - 2, xr)] = 0.12
    k.render(os.path.join(ROOT, 'zipup.png'))


ALL = {'parka': parka, 'hooded': hooded, 'sherpa': sherpa, 'bomber': bomber, 'leather': leather, 'coat': coat, 'zipup': zipup}
for n in (sys.argv[1:] or ALL):
    ALL[n]()
