"""Paints the farm's ground and repacks the walking sprites for furrow.html.
   python3 tools/furrow-art/ground.py
Places must match src/furrow/rules/data.ts."""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2] / 'public/assets/runtime'
OUT = ROOT / 'furrow/v1'
OUT.mkdir(parents=True, exist_ok=True)
T, WIDE, TALL = 96, 34, 13
W, H = WIDE * T, TALL * T
rng = np.random.default_rng(7)

def load(path): return Image.open(ROOT / path)
def noise(cells, octaves=3):
    """Soft noise, about -1..1. cells: how many tiles one blob spans."""
    total = np.zeros((H // 2, W // 2), np.float32); amp = 1.0
    for _ in range(octaves):
        grid = rng.normal(size=(max(3, int(TALL / cells) + 3), max(3, int(WIDE / cells) + 3))).astype(np.float32)
        total += amp * np.asarray(Image.fromarray(grid).resize((W // 2, H // 2), Image.BICUBIC))
        cells /= 2.1; amp *= .55
    return total / 1.7
def tiled(path, size):
    tile = np.asarray(load(path).convert('RGB').resize((size, size), Image.LANCZOS), np.float32)
    tile = np.concatenate([tile, tile[:, ::-1]], 1); tile = np.concatenate([tile, tile[::-1]], 0)  # mirrored, so no seams
    return np.tile(tile, (H // size + 1, W // size + 1, 1))[:H, :W]
def up(mask): return np.asarray(Image.fromarray(mask.astype(np.float32)).resize((W, H), Image.BILINEAR))[..., None]
def smooth(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)

yy, xx = np.mgrid[0:H // 2, 0:W // 2].astype(np.float32)
gx, gy = xx * 2 / T - .5, yy * 2 / T - .5  # tile coordinates: a tile's centre is its whole number
rough, fine = noise(1.2), noise(.35)

a, b, c = (tiled(f'village/ground/v1/ground-meadow-tile-v1-{k}.png', 230) for k in 'abc')
n1, n2 = up(smooth(noise(3) * .8 + .5)), up(smooth(noise(4) * .8 + .4))
land = a * (1 - n1) + b * n1
land = land * (1 - n2 * .7) + c * n2 * .7
land = land * .62 + land.mean((0, 1)) * .38  # calmer than one tile up close, so the sprites read
land *= 1 + up(noise(5)) * .07 + up(noise(1.6)) * .035

def wash(mask, colour, edge=.0):
    """Lay a wash down, with the paint pooling a little darker at its edge."""
    global land
    m = up(smooth(mask))
    land = land * (1 - m) + colour * m
    if edge: land *= 1 - 4 * m * (1 - m) * edge

# Shade under the pines, and pale stone below the quarry.
woods = np.minimum(7.2 - gx, (gy - 4.2) * 1.4) * .6 + rough * .35
wash(np.clip(woods, 0, 1) * .75, land * np.array([.66, .78, .62], np.float32))
quarry = np.minimum(gx - 23.6, 4.1 - gy) * .7 + rough * .4
stone = tiled('environment/watercolor/v1/mountain-ground-v1.png', 620)
wash(np.clip(quarry, 0, 1) * .85, stone * .45 + np.array([172, 170, 164], np.float32) * .62, .1)

dirt = tiled('environment/watercolor/v1/dirt-ground-v1.png', 420)
dirt = dirt * .5 + dirt.mean((0, 1)) * .5
sand = dirt * .55 + np.array([214, 176, 122], np.float32) * .5
def along(points):
    best = np.full_like(gx, 99)
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((gx - x0) * dx + (gy - y0) * dy) / (dx * dx + dy * dy), 0, 1)
        best = np.minimum(best, np.hypot(gx - x0 - t * dx, gy - y0 - t * dy))
    return best
PATHS = [[(2.6, 4.2), (7, 4.05), (12, 4.15), (18, 3.95), (24, 4.1), (31.6, 4)], [(11, 3), (11, 5.6)], [(6.4, 4.2), (6.2, 7), (4, 9.6), (3, 11.6)], [(17.8, 4), (18, 7), (17.6, 10), (15.5, 11.8), (12, 12)],
         [(23, 4.2), (22.6, 6), (22, 9.3)], [(23, 5.6), (25.4, 5.9), (30.2, 5.9)], [(17.8, 9.6), (19.6, 10.2)]]
road = np.minimum.reduce([along(p) for p in PATHS])
wash((.56 + rough * .16 + fine * .08 - road) * 3.4, sand, .13)

fair = 1 - np.hypot((gx - 12) / 3.9, (gy - 11.8) / 1.5) + rough * .16
wash(np.clip(fair * 2.2, 0, 1) * .6, sand, .08)
yard = 1 - np.hypot((gx - 19.4) / 2.5, (gy - 9.7) / 1.5) + rough * .18
wash(np.clip(yard * 2.2, 0, 1) * .55, sand, .08)

bed = np.minimum(np.minimum(gx - 7.25, 15.75 - gx), np.minimum(gy - 5.3, 8.7 - gy)) + rough * .12 + fine * .07
rows = 1 + .05 * np.sin(gy * 2 * np.pi * 3 + rough)
wash((bed + .12) * 4, dirt * up(rows) * np.array([.86, .84, .88], np.float32), .2)

# The pond: sand, shallows, then deep water that pools darker toward the middle.
d = 1 - np.hypot((gx - 27.5) / 5.0, (gy - 9.2) / 2.85) + rough * .07 + fine * .025
wash((d + .10) * 7, np.array([216, 196, 146], np.float32) * (1 + up(noise(.5)) * .06), .1)
deep, ripple = up(smooth(d * 2.1)), up(noise(.8) * .5 + noise(.22) * .35)
water = np.array([132, 190, 196], np.float32) * (1 - deep) + np.array([44, 104, 138], np.float32) * deep
water = water * (1 + ripple * .1)
glint = np.clip(np.sin((gy + rough * .3) * 11) - .86, 0, 1) * 5 * smooth(noise(1.6) * 1.4)
water += up(glint) * np.array([70, 60, 48], np.float32)
wash(d * 9, water, .22)

# Small painted tufts and flowers, thinned out where people walk.
canvas = Image.fromarray(np.clip(land, 0, 255).astype(np.uint8)).convert('RGBA')
from PIL import ImageDraw
layer = Image.new('RGBA', (W, H)); pen = ImageDraw.Draw(layer)
bare = (road < .8) | (bed > -.35) | (d > -.16) | (quarry > .1) | (fair > -.05) | (yard > 0)
for _ in range(1500):
    x, y = rng.uniform(0, W), rng.uniform(T, H)
    if bare[min(int(y / 2), H // 2 - 1), min(int(x / 2), W // 2 - 1)]: continue
    if rng.random() < .8:
        shade = tuple(int(v) for v in (rng.integers(70, 125), rng.integers(118, 160), rng.integers(48, 84), 150))
        for lean in (-7, 0, 8): pen.line([(x, y), (x + lean, y - rng.uniform(10, 20))], fill=shade, width=3)
    else:
        tint = [(250, 240, 214), (246, 200, 92), (222, 140, 168), (178, 160, 220)][rng.integers(4)]
        for ox, oy in ((-4, 0), (4, 0), (0, -4), (0, 4)): pen.ellipse([x + ox - 4, y + oy - 4, x + ox + 4, y + oy + 4], fill=(*tint, 225))
        pen.ellipse([x - 3, y - 3, x + 3, y + 3], fill=(214, 150, 52, 255))
canvas.alpha_composite(layer)
canvas.convert('RGB').save(OUT / 'ground.webp', quality=80, method=6)

# Walking sheets: columns face S, SE, E, NE, N; rows are stand, four walking frames, and crouch where it exists.
CELL = 200
def sheet(name, frames, tall):
    rows, cols = len(frames), 5
    out = Image.new('RGBA', (cols * CELL, rows * CELL))
    for r, line in enumerate(frames):
        for k, im in enumerate(line):
            box = im.getchannel('A').point(lambda v: 255 if v > 16 else 0).getbbox()
            im = im.crop(box); s = tall
            im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
            out.alpha_composite(im, (max(0, k * CELL + (CELL - im.width) // 2), r * CELL + CELL - 8 - im.height))
    out.save(OUT / f'{name}.webp', quality=86, method=6)
hero = load('kin/hero/sprites/world/animal-forward-world-v1/high.png').convert('RGBA')
sheet('hero-walk', [[hero.crop((c * 256, r * 256, c * 256 + 256, r * 256 + 256)) for c in range(5)] for r in range(6)], .98)
cat = load('kin/banks/sprites/combat/broad-wash-tabby/banks-walking-high-watercolor-v6.png').convert('RGBA')
cw, ch = cat.width // 4, cat.height // 6
face = [[cat.crop((f * cw, r * ch, f * cw + cw, r * ch + ch)) for f in range(4)] for r in range(5)]
face = [[im.transpose(Image.FLIP_LEFT_RIGHT) if 0 < r < 4 else im for im in line] for r, line in enumerate(face)]
sheet('banks-walk', [[face[r][f] for r in range(5)] for f in (1, 0, 1, 2, 3)], .8)

for name, src, longest in [('hero-nap', 'kin/hero/sprites/world/storybook-woodland-poses/hero-curled-rest-v2.png', 260), ('mochi-sit', 'kin/mochi/sprites/world/storybook-woodland-poses/mochi-happy-perch-v1.png', 260)]:
    im = load(src).convert('RGBA'); im = im.crop(im.getchannel('A').getbbox()); im.thumbnail((longest, longest), Image.LANCZOS)
    im.save(OUT / f'{name}.webp', quality=88, method=6)
print({p.name: p.stat().st_size // 1024 for p in sorted(OUT.iterdir())})
