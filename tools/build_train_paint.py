"""uv run --with pillow --with numpy --with scipy python tools/build_train_paint.py
Paints the train's livery sheet, with dirt, in our own colours for the invented operator 'Estuary Line'.
public/textures/train/paint.webp (colour) and rough.webp (red = roughness, green = lit window seen from far away)."""
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import gaussian_filter as G
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'blender')); from train_layout import *
LIVERY = sys.argv[1] if len(sys.argv) > 1 else 'estuary'         # estuary (stage 6), metro (District line), crossline (Elizabeth line): general colours of the real trains, our own names
OUT = 'public/textures/train' + ('' if LIVERY == 'estuary' else '-' + LIVERY) + '/'; rng = np.random.default_rng(24); os.makedirs(OUT, exist_ok=True)
C = np.zeros((H, W, 3), np.float32); Ro = np.full((H, W), .34, np.float32); Em = np.zeros((H, W), np.float32)
h3 = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
IVORY, COAL, GREEN, LEAF, RED, YEL = map(h3, ('#dcd8cb', '#17191b', '#1d3b34', '#2a5a52', '#a8352a', '#e8a40e'))
if LIVERY == 'metro': IVORY, GREEN, LEAF, RED, YEL = map(h3, ('#d9d9d6', '#1b2f6e', '#b3201d', '#d9d9d6', '#b3201d'))
if LIVERY == 'crossline': IVORY, GREEN, LEAF, RED, YEL = map(h3, ('#dcdddc', '#3b2a72', '#c9cbcc', '#dcdddc', '#141416'))
WORDS = dict(estuary=('estuary line', (29, 59, 52), 'Charing Cross', '612 024'), metro=('river & city', (27, 47, 110), 'Wimbledon', '210 036'), crossline=('crossline', (59, 42, 114), 'Heathrow', '345 018'))[LIVERY]
def noise(sh, s, seed=None):
    n = G(rng.standard_normal(sh).astype(np.float32), s, mode='wrap'); return n / n.std()
def over(a, col, k): a[:] = a * (1 - k[..., None]) + col * k[..., None]
F = lambda n: ImageFont.load_default(n)
def rrect(sh, x0, y0, x1, y1, r):
    im = Image.new('L', (sh[1] * 2, sh[0] * 2)); ImageDraw.Draw(im).rounded_rectangle([x0 * 2, y0 * 2, x1 * 2, y1 * 2], r * 2, fill=255); return np.asarray(im.resize((sh[1], sh[0]), Image.LANCZOS)).astype(np.float32) / 255
# ---------------------------------------------------------------- sides
for row in ('mid', 'cab'):
    cab = row == 'cab'; h = 472; oy = ROW[row]; a = np.empty((h, W, 3), np.float32); a[:] = IVORY; ro = np.full((h, W), .3, np.float32); em = np.zeros((h, W), np.float32)
    zz = (np.arange(W) - 60) / PX - LEN; yy = 3.17 - (np.arange(h) - 12) / PX; Z, Y = np.meshgrid(zz, yy); P = lambda z: (z + LEN) * PX + 60; Q = lambda y: 12 + (3.17 - y) * PX
    s = lambda e0, e1, x: np.clip((x - e0) / (e1 - e0), 0, 1)
    end = 7.98 if cab else 99
    over(a, COAL, s(BAND[0] - .004, BAND[0] + .004, Y) * s(BAND[1] + .004, BAND[1] - .004, Y) * (Z < end)); ro[(Y > BAND[0]) & (Y < BAND[1]) & (Z < end)] = .16
    edge = 1.36 + (.0 if not cab else np.clip((Z - 7.2) * .16, 0, .4) * -1); over(a, GREEN, s(edge + .004, edge - .004, Y)); over(a, RED, s(edge + .02, edge + .026, Y) * s(edge + .056, edge + .05, Y)); over(a, RED, s(3.045, 3.05, Y) * s(3.085, 3.08, Y))
    for d in DOORS:                                               # leaves, seals and everything on them
        m = rrect((h, W), P(d - DOOR_W / 2), Q(DOOR_Y1), P(d + DOOR_W / 2), Q(DOOR_Y0), 6); over(a, LEAF, m); ro = ro * (1 - m) + .3 * m
        for k in (-1, 1):
            q = d + k * DOOR_W / 4; w, y0, y1 = LEAF_WIN; over(a, COAL * .8, rrect((h, W), P(q - w / 2) - 5, Q(y1) - 5, P(q + w / 2) + 5, Q(y0) + 5, 26)); over(a, h3('#c9c6bb'), rrect((h, W), P(q) - 7, Q(1.36), P(q) + 7, Q(1.26), 3)); over(a, COAL, rrect((h, W), P(q) - 3, Q(1.345), P(q) + 3, Q(1.275), 2))
            b = d + k * (DOOR_W / 2 + .1); over(a, h3('#c9c6bb'), rrect((h, W), P(b) - 11, Q(2.2), P(b) + 11, Q(2.03), 4)); over(a, h3('#e8b52c'), rrect((h, W), P(b) - 6, Q(2.15), P(b) + 6, Q(2.09), 6))
        over(a, COAL * .5, np.exp(-((Z - d) / .007) ** 2)); over(a, COAL * .5, m - rrect((h, W), P(d - DOOR_W / 2) + 3, Q(DOOR_Y1) + 3, P(d + DOOR_W / 2) - 3, Q(DOOR_Y0) - 3, 5))
    for z, w in windows(cab):                                      # what a far-off window looks like: ceiling light, seat backs, heads
        x0, x1, y1, y0 = P(z - w / 2), P(z + w / 2), Q(WIN_Y[1]), Q(WIN_Y[0]); m = rrect((h, W), x0, y1, x1, y0, 16 if w > 1 else 30); t = np.clip((Y - WIN_Y[0]) / (WIN_Y[1] - WIN_Y[0]), 0, 1)
        g = .34 + .5 * t ** 2; g *= np.where((t < .42) & (np.sin((Z - z) * 7.3) > -.2), .3, 1); im = np.stack([g * 235, g * 218, g * 188], -1)
        for _ in range(rng.integers(0, 3)):
            hx, hr = z + rng.uniform(-w / 2, w / 2) * .8, .1; k = ((Z - hx) ** 2 + (Y - 2.12) ** 2 < hr ** 2) | ((abs(Z - hx) < .2) & (Y < 2.02)); im[k] = im[k] * .22
        a[:] = a * (1 - m[..., None]) + im * m[..., None]; em = np.maximum(em, m); ro = ro * (1 - m) + .1 * m
        if w > 1: over(a, COAL, m * np.exp(-((Y - 2.43) / .012) ** 2))
        if w > 1:
            for i in range(4): over(a, COAL, rrect((h, W), P(z - .16), Q(2.95 - i * .026), P(z + .16), Q(2.937 - i * .026), 1)) if abs(z) in (.9, 6.25) else None
    if cab:
        z, w, y0, y1 = CAB_DOOR; m = rrect((h, W), P(z - w / 2), Q(y1), P(z + w / 2), Q(y0), 6); over(a, COAL * .5, m - rrect((h, W), P(z - w / 2) + 3, Q(y1) + 3, P(z + w / 2) - 3, Q(y0) - 3, 5))
        w, y0, y1 = CAB_WIN; m = rrect((h, W), P(z - w / 2), Q(y1), P(z + w / 2), Q(y0), 16); over(a, h3('#23282c'), m); ro = ro * (1 - m) + .1 * m; em = np.maximum(em, m * .12)
    for z in (-9.3, -3.6, 3.6, 9.3 if not cab else 7.9): over(a, COAL, .35 * np.exp(-((Z - z) / .006) ** 2))
    # dirt: rain streaks from the gutter, brake dust thrown up from the wheels, grime round doors and seams
    st = noise((1, W), (0, 2.2)) + .7 * noise((1, W), (0, 9)); st = np.clip(st * .5 + .1, 0, 1.6) * np.exp(-(3.1 - Y) / .55) + .35 * np.clip(noise((h, W), (60, 1.6)), 0, 2)
    low = np.clip((1.62 - Y) / .7, 0, 1) ** 1.5; wheel = sum(np.exp(-((Z - c) / 1.7) ** 2) for c in (-6.75, 6.75)); blot = np.clip(.75 + .28 * noise((h, W), 22) + .16 * noise((h, W), 5), 0, 1.5)
    dust = np.clip(low * (.42 + .4 * wheel) * blot, 0, .86); door = sum(np.exp(-((abs(Z - d) - DOOR_W / 2 - .02) / .035) ** 2) for d in DOORS) * np.clip(.5 + .35 * noise((h, W), (24, 3)), 0, 1)
    over(a, h3('#4a4238'), np.clip(st * .2, 0, .3)); over(a, h3('#3a332b'), np.clip(door * .5, 0, .7)); over(a, h3('#4c4036'), dust); over(a, h3('#6b655a'), np.full((h, W), .06)); ro = np.clip(ro + dust * .5 + st * .12 + .05 * noise((h, W), 12) * .4, .08, .9)
    C[oy:oy + h] = a; Ro[oy:oy + h] = ro; Em[oy:oy + h] = em * (1 - np.clip(dust, 0, .4))
# ---------------------------------------------------------------- roof: once white, now grey, streaked across from the ridge to the gutter
oy, h = ROW['roof'], 672; zz = (np.arange(W) - 20) / PX - LEN - .2; aa = (np.arange(h) - 336) / (PX * .96); Z, A = np.meshgrid(zz, aa); a = np.empty((h, W, 3), np.float32); a[:] = h3('#cbcac3')
run = np.clip(.55 + .5 * noise((1, W), (0, 5)) + .3 * noise((1, W), (0, 22)), 0, 1.8) * np.clip(np.abs(A) / 1.5, 0, 1) ** .8; soot = np.clip(.5 + .33 * noise((h, W), 45) + .2 * noise((h, W), 9) + .1 * noise((h, W), 2), 0, 1.5); lane = np.exp(-(A / .5) ** 2)
over(a, h3('#4b4842'), np.clip(run * .16, 0, .3)); over(a, h3('#5a5750'), np.clip(soot * .15, 0, .25)); over(a, h3('#3f3d39'), np.clip(lane * .18 * soot, 0, .35))
for z in np.arange(-9.36, 9.6, 2.34): over(a, h3('#2e2c29'), np.clip(np.exp(-((Z - z - .05) / .05) ** 2) * (.28 + .15 * noise((h, W), (14, 3))), 0, .5)); over(a, h3('#7a4a2c'), np.clip(np.exp(-((Z - z) / .02) ** 2) * (.1 + .25 * noise((h, W), 6)), 0, .5))
over(a, h3('#26272a'), np.clip((np.abs(A) - 1.58) / .03, 0, 1) * .8)
wet = np.clip(noise((h, W), (18, 60)) * .5 + .3 * noise((h, W), 6), -1, 1); C[oy:oy + h] = a * (1 - .07 * np.clip(wet, 0, 1)[..., None] * .7); Ro[oy:oy + h] = np.clip((.52 - .08 * wet + .05 * soot), .3, .85)
# ---------------------------------------------------------------- front end and plain swatches
x0, y0, k = FRONT; w = 950; h = H - y0; a = np.empty((h, w, 3), np.float32); a[:] = YEL; X = np.arange(w) / k - 1.42; Y = 3.45 - np.arange(h) / k; X, Y = np.meshgrid(X, Y); ro = np.full((h, w), .3, np.float32)
fy = lambda y: (3.45 - y) * k; fx = lambda x: (x + 1.42) * k
m = rrect((h, w), fx(-1.165), fy(3.10), fx(1.165), fy(1.655), 44)
if LIVERY == 'crossline':   # a white face round one dark shape that holds the windscreen and the lamps, with a thin orange line over the top
    a[:] = IVORY; half = 1.115 - .095 * np.clip(Y - 1.3, 0, 2); sd = np.hypot(np.maximum(np.abs(X) - (half - .24), 0), np.maximum(np.abs(Y - 2.24) - (.96 - .24), 0)) - .24; m = np.clip(.5 - sd * k, 0, 1).astype(np.float32); over(a, h3('#c8622c'), np.clip(.5 - (np.abs(sd - .022) - .011) * k, 0, 1) * np.clip((Y - 2.55) * 6, 0, 1))
over(a, COAL, m); ro = ro * (1 - m) + .18 * m
bug = (noise((h, w), .9) > 3.1).astype(np.float32); over(a, h3('#4a3a20'), G(bug, .7) * 1.6 * .5); gr = np.clip(.4 + .4 * noise((h, w), (30, 6)) + .3 * noise((h, w), 14), 0, 1.5) * np.clip((2.3 - Y) / 1.4, .12, 1); gr = gr * (1 - .8 * m); over(a, h3('#5a4524'), np.clip(gr * .2, 0, .4)); over(a, h3('#3b3226'), np.clip((1.1 - Y) / .6, 0, .3)); ro = np.clip(ro + gr * .3, .1, .9)
C[y0:y0 + h, x0:x0 + w] = a; Ro[y0:y0 + h, x0:x0 + w] = ro
for n, col in dict(white=IVORY, yellow=YEL, dark=h3('#1c1d1f'), door=LEAF).items():
    x, y = SW[n]; d = np.clip(.3 + .3 * noise((560, 560), 24) + .25 * noise((560, 560), (30, 3)), 0, 1); a = np.empty((560, 560, 3), np.float32); a[:] = col; over(a, h3('#4c4036'), d * .16); C[y:y + 560, x:x + 560] = a; Ro[y:y + 560, x:x + 560] = .3 + d * .3
def label(r, text, size, fg, bg=None, em=0, bold=0):
    x, y, w, h = r; im = Image.new('RGB', (w, h), bg or tuple(IVORY.astype(int))); ImageDraw.Draw(im).text((w / 2, h / 2), text, font=F(size), fill=fg, anchor='mm', stroke_width=bold, stroke_fill=fg); C[y:y + h, x:x + w] = np.asarray(im); Ro[y:y + h, x:x + w] = .32; Em[y:y + h, x:x + w] = em
label(NAME, WORDS[0], 118, WORDS[1], bold=3); label(NUM, '', 88, (228, 226, 216), tuple(COAL.astype(int)))
for i_, ch in enumerate(WORDS[3]): label((NUM[0] + i_ * 60, NUM[1], 60, NUM[3]), ch, 88, (228, 226, 216), tuple(COAL.astype(int)), bold=3)      # one digit every 60 pixels: the game swaps the last three so trains differ
label(DEST, WORDS[2], 84, (255, 150, 30), (10, 8, 6), 1, 1); x, y, w, h = DEST; g = np.ones((h, w)); g[::5] = .25; g[:, ::5] = .25; C[y:y + h, x:x + w] *= g[..., None]
x, y, w, h = SIGN; im = Image.new('RGB', (w, h), (236, 190, 30)); d = ImageDraw.Draw(im); d.polygon([(75, 14), (136, 118), (14, 118)], outline=(15, 15, 15), width=9); d.polygon([(80, 44), (62, 84), (76, 84), (68, 108), (92, 74), (78, 74)], fill=(15, 15, 15)); d.text((75, 150), 'DANGER', font=F(30), fill=(15, 15, 15), anchor='mm', stroke_width=1); C[y:y + h, x:x + w] = np.asarray(im)
C = C * (1 + .012 * rng.standard_normal((H, W, 1)))
Image.fromarray(np.clip(C, 0, 255).astype(np.uint8)).save(OUT + 'paint.webp', quality=84, method=6)
Image.fromarray(np.stack([np.clip(Ro, 0, 1), np.clip(Em, 0, 1), np.zeros_like(Ro)], -1).__mul__(255).astype(np.uint8)).resize((W // 2, H // 2), Image.LANCZOS).save(OUT + 'rough.webp', quality=80, method=6)
print({f: round(os.path.getsize(OUT + f) / 1e6, 2) for f in os.listdir(OUT)})
