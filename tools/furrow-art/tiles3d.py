"""Packs the approved watercolour ground tiles as seamless textures for furrow3d.html.
   python3 tools/furrow-art/tiles3d.py"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2] / 'public/assets/runtime'
OUT = ROOT / 'furrow3d/v1'
OUT.mkdir(parents=True, exist_ok=True)

def mirrored(im, half):
    """Four mirrored copies, so the edges always meet."""
    im = im.convert('RGB').resize((half, half), Image.LANCZOS)
    out = Image.new('RGB', (half * 2, half * 2))
    for x in (0, 1):
        for y in (0, 1):
            part = im.transpose(Image.FLIP_LEFT_RIGHT) if x else im
            out.paste(part.transpose(Image.FLIP_TOP_BOTTOM) if y else part, (x * half, y * half))
    return out

meadow = [Image.open(ROOT / f'village/ground/v1/ground-meadow-tile-v1-{k}.png').convert('RGB') for k in 'abc']
mirrored(Image.blend(meadow[0], meadow[1], .5), 256).save(OUT / 'meadow.webp', quality=82, method=6)
mirrored(Image.open(ROOT / 'environment/watercolor/v1/dirt-ground-v1.png'), 256).save(OUT / 'dirt.webp', quality=82, method=6)
mirrored(Image.open(ROOT / 'environment/watercolor/v1/mountain-ground-v1.png'), 256).save(OUT / 'stone.webp', quality=82, method=6)
print({p.name: p.stat().st_size // 1024 for p in sorted(OUT.iterdir())})
